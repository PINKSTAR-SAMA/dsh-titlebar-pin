/**
 * Host half of DSH Always on Top.
 *
 * Registers one owner-only POST route under the existing authenticated
 * Connection gateway. The route can only inspect or change the topmost state
 * of the visible DSH main window owned by this desktop-host's parent process.
 */
import { execFile } from 'node:child_process'
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'always-on-top'
export const inject = ['connection']

const ROUTE = '/api/always-on-top'
// Keep the executable in the normal-integrity user AppData directory. On
// Windows, an executable that inherits a Low integrity label starts at Low
// integrity, and such a process may not move DSH's window. The helper is
// compiled there on demand from the plugin's audited C# source.
const HELPER_PATH = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'DSHAlwaysOnTop', 'always-on-top-helper.exe')
const HELPER_TIMEOUT_MS = 5000
const MAX_HELPER_OUTPUT_BYTES = 64 * 1024
const PLUGIN_ROOT = fileURLToPath(new URL('..', import.meta.url))
const INSTALL_SCRIPT = path.join(PLUGIN_ROOT, 'scripts', 'install-helper.ps1')
const HELPER_SOURCE = path.join(PLUGIN_ROOT, 'src', 'native', 'AlwaysOnTopHelper.cs')
const INSTALLED_HELPER_SOURCE = path.join(path.dirname(HELPER_PATH), 'AlwaysOnTopHelper.cs')
const POWERSHELL = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
const INSTALL_TIMEOUT_MS = 30000
const SNAP_ZONES = new Set([
  'top-left', 'top-right', 'bottom-left', 'bottom-right',
  'left', 'right', 'top', 'bottom',
])
// This file is copied into two packages. The -c package keeps this value;
// the -s package changes it to 'edge' so unpinning anchors at the last zone.
const RESTORE_MODE = 'center'

let provisioning
// Geometry captured on the first state read after the plugin loads. This is the
// window's startup/default placement for this DSH process.
let defaultBounds = null
// Set only after a successful eight-way snap. Cleared when the window is no
// longer at that snapped placement or after restoring the default placement.
let snappedBounds = null
let snappedZone = null

/**
 * Preserve the first-seen geometry for the lifetime of this DSH main process,
 * including plugin reloads. The file is keyed by the main process id and also
 * records the window handle, so a later DSH process never reuses stale values.
 */
function defaultBoundsPath() {
  return path.join(path.dirname(HELPER_PATH), 'default-window-' + String(targetPid()) + '.json')
}

/**
 * A compiled helper from an older plugin version may not understand newer
 * actions. The installed C# source is our provenance stamp: the installer only
 * replaces it after a successful build, so a mismatch reliably means rebuild.
 */
function helperIsCurrent() {
  try {
    if (!existsSync(HELPER_PATH)) return false
    return readFileSync(HELPER_SOURCE, 'utf8') === readFileSync(INSTALLED_HELPER_SOURCE, 'utf8')
  } catch {
    return false
  }
}

/**
 * Prepare the native helper in normal-integrity AppData. The first use on a
 * fresh install runs the bundled, dependency-free .NET Framework compiler via
 * Windows PowerShell. No administrator rights or network access are needed.
 */
function ensureHelper() {
  if (helperIsCurrent()) return Promise.resolve({ ok: true })
  if (process.platform !== 'win32') {
    return Promise.resolve({ ok: false, code: 'UNSUPPORTED_PLATFORM', message: 'This plugin requires the Windows desktop version of DSH.' })
  }
  if (provisioning) return provisioning
  provisioning = new Promise((resolve) => {
    if (!existsSync(INSTALL_SCRIPT)) {
      resolve({ ok: false, code: 'HELPER_INSTALLER_MISSING', message: 'The bundled native helper installer is missing. Reinstall the plugin and retry.' })
      return
    }
    execFile(POWERSHELL, [
      '-NoLogo',
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      INSTALL_SCRIPT,
    ], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: INSTALL_TIMEOUT_MS,
      maxBuffer: MAX_HELPER_OUTPUT_BYTES,
    }, (error, stdout, stderr) => {
      if (!error && helperIsCurrent()) {
        resolve({ ok: true })
        return
      }
      const detail = String(stderr || stdout || '').trim().slice(0, 1200)
      const reason = error && error.killed
        ? 'Preparing the native window helper timed out.'
        : detail || (error ? error.message : 'The native window helper was not produced.')
      resolve({ ok: false, code: 'HELPER_INSTALL_FAILED', message: reason })
    })
  }).then((result) => {
    if (!result.ok) provisioning = undefined // Let a later click retry a transient failure.
    return result
  })
  return provisioning
}

/** Run the Win32 helper. Its JSON result is authoritative even on a non-zero exit. */
function runHelper(args) {
  return new Promise((resolve) => {
    execFile(HELPER_PATH, args, {
      encoding: 'utf8',
      windowsHide: true,
      timeout: HELPER_TIMEOUT_MS,
      maxBuffer: MAX_HELPER_OUTPUT_BYTES,
    }, (error, stdout, stderr) => {
      let data
      try {
        data = JSON.parse(String(stdout).trim())
      } catch {
        data = undefined
      }
      if (data !== null && typeof data === 'object' && !Array.isArray(data)) {
        resolve(data)
        return
      }
      const missing = error && error.code === 'ENOENT'
      const detail = missing
        ? 'The native window helper is not available. Click the pin again to retry setup.'
        : String(stderr || '').trim() || (error ? error.message : 'The native helper returned no result.')
      resolve({ ok: false, code: missing ? 'HELPER_NOT_INSTALLED' : 'HELPER_UNAVAILABLE', message: detail })
    })
  })
}

/** Serialize native window changes so rapid double-clicks cannot reorder requests. */
let operationQueue = Promise.resolve()
function enqueue(operation) {
  const result = operationQueue.then(operation, operation)
  operationQueue = result.then(() => undefined, () => undefined)
  return result
}

/** The DSH Electron main process owns the window and is the parent of desktop-host. */
function targetPid() {
  const pid = process.ppid
  if (!Number.isInteger(pid) || pid <= 0) throw new Error('The DSH main window process is unavailable.')
  return pid
}

function publicState(result) {
  if (result.ok === true) {
    return {
      supported: true,
      pinned: result.pinned === true,
      title: typeof result.window?.title === 'string' ? result.window.title : '',
    }
  }
  return {
    supported: true,
    pinned: false,
    error: {
      code: typeof result.code === 'string' ? result.code : 'HELPER_FAILED',
      message: typeof result.message === 'string' ? result.message : 'The window operation failed.',
    },
  }
}

function boundsOf(window) {
  if (!window || !Number.isFinite(window.left) || !Number.isFinite(window.top) ||
      !Number.isFinite(window.width) || !Number.isFinite(window.height)) return null
  return { left: window.left, top: window.top, width: window.width, height: window.height }
}

function sameBounds(a, b) {
  if (!a || !b) return false
  return Math.abs(a.left - b.left) <= 2 && Math.abs(a.top - b.top) <= 2 &&
    Math.abs(a.width - b.width) <= 2 && Math.abs(a.height - b.height) <= 2
}

function resetArgument(bounds, anchor) {
  return [bounds.width, bounds.height, anchor].join(',')
}

function rememberDefaultBounds(result) {
  if (defaultBounds || result?.ok !== true || !result.window) return
  const pid = targetPid()
  const hwnd = String(result.window.hwnd ?? '')
  try {
    const stored = JSON.parse(readFileSync(defaultBoundsPath(), 'utf8'))
    const storedBounds = boundsOf(stored?.bounds)
    if (String(stored?.pid) === String(pid) && String(stored?.hwnd) === hwnd && storedBounds) {
      defaultBounds = storedBounds
      return
    }
  } catch {}
  const current = boundsOf(result.window)
  if (!current) return
  defaultBounds = current
  try {
    writeFileSync(defaultBoundsPath(), JSON.stringify({ pid, hwnd, bounds: current }), 'utf8')
  } catch {}
}

process.once('exit', () => {
  try { unlinkSync(defaultBoundsPath()) } catch {}
})

async function readHelperState() {
  const helper = await ensureHelper()
  if (!helper.ok) return helper
  return runHelper(['state', '--pid', String(targetPid())])
}

async function ensureDefaultBounds() {
  if (defaultBounds) return { ok: true }
  const result = await readHelperState()
  rememberDefaultBounds(result)
  return result
}

async function readState() {
  const result = await readHelperState()
  rememberDefaultBounds(result)
  return publicState(result)
}

async function setState(pinned) {
  // Unpinning from a snapped placement restores the startup default size.
  // The -c package centers it; the -s package keeps it on the last boundary.
  // Unpinning from an ordinary pin leaves the window exactly where it is.
  if (!pinned && snappedBounds) {
    const current = await readHelperState()
    if (current.ok === true && current.window && sameBounds(boundsOf(current.window), snappedBounds)) {
      if (defaultBounds) {
        const anchor = RESTORE_MODE === 'edge' ? (snappedZone || 'center') : 'center'
        const restored = await runHelper(['restore', '--pid', String(targetPid()), resetArgument(defaultBounds, anchor)])
        if (restored.ok === true) {
          snappedBounds = null
          snappedZone = null
          return publicState(restored)
        }
        const currentState = await readState()
        return { ...currentState, error: {
          code: typeof restored.code === 'string' ? restored.code : 'HELPER_FAILED',
          message: typeof restored.message === 'string' ? restored.message : 'The default window placement could not be restored.',
        } }
      }
    } else if (current.ok === true) {
      // The user moved the snapped window manually; treat this as an ordinary
      // unpin and do not force its old startup geometry back.
      snappedBounds = null
      snappedZone = null
    }
  }
  const helper = await ensureHelper()
  if (!helper.ok) {
    return {
      supported: true,
      pinned: false,
      error: { code: helper.code, message: helper.message },
    }
  }
  const result = await runHelper(['set', '--pid', String(targetPid()), pinned ? 'on' : 'off'])
  if (result.ok === true) return publicState(result)
  // Report what the window actually looks like after a failed mutation.
  const current = await readState()
  return { ...current, error: {
    code: typeof result.code === 'string' ? result.code : 'HELPER_FAILED',
    message: typeof result.message === 'string' ? result.message : 'The window operation failed.',
  } }
}

async function snapState(zone) {
  if (!SNAP_ZONES.has(zone)) {
    return {
      supported: true,
      pinned: false,
      error: { code: 'INVALID_ZONE', message: 'Unknown window position.' },
    }
  }
  const baseline = await ensureDefaultBounds()
  if (!baseline.ok) {
    return {
      supported: true,
      pinned: false,
      error: { code: baseline.code, message: baseline.message },
    }
  }
  const result = await runHelper(['snap', '--pid', String(targetPid()), zone])
  if (result.ok === true) {
    snappedBounds = boundsOf(result.window)
    snappedZone = zone
    return publicState(result)
  }
  // A partially applied request still reports the real current state.
  const current = await readState()
  return { ...current, error: {
    code: typeof result.code === 'string' ? result.code : 'HELPER_FAILED',
    message: typeof result.message === 'string' ? result.message : 'The window could not be moved.',
  } }
}

function response(rpcId, result) {
  return Response.json({ type: 'server-response', rpcId, result })
}

function failure(rpcId, code, message) {
  return response(rpcId, { ok: false, error: { code, message, details: {} } })
}

function success(rpcId, value) {
  return response(rpcId, { ok: true, value })
}

async function handle(request) {
  let envelope
  try {
    envelope = await request.json()
  } catch {
    return Response.json({ error: 'Expected a JSON request body.' }, { status: 400 })
  }
  if (envelope === null || typeof envelope !== 'object' || Array.isArray(envelope)) {
    return Response.json({ error: 'Expected a JSON request envelope.' }, { status: 400 })
  }
  const rpcId = typeof envelope.rpcId === 'string' ? envelope.rpcId : 'invalid-request'
  if (envelope.type !== 'client-request' || typeof envelope.rpcId !== 'string' || envelope.method !== 'always-on-top') {
    return failure(rpcId, 'always-on-top/bad-request', 'Invalid request envelope.')
  }
  const payload = envelope.payload
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    return failure(rpcId, 'always-on-top/bad-request', 'The request payload must be an object.')
  }

  if (payload.action === 'status') {
    return success(rpcId, await enqueue(readState))
  }
  if (payload.action === 'set' && typeof payload.pinned === 'boolean') {
    const pinned = payload.pinned
    return success(rpcId, await enqueue(() => setState(pinned)))
  }
  if (payload.action === 'snap' && typeof payload.zone === 'string') {
    const zone = payload.zone
    return success(rpcId, await enqueue(() => snapState(zone)))
  }
  return failure(rpcId, 'always-on-top/bad-request', 'Expected action "status", "set" with a boolean pinned value, or "snap" with a zone.')
}

export function apply(ctx) {
  // Each activation starts a new placement session. The startup geometry is
  // then reloaded from the per-process record (or captured on first contact).
  defaultBounds = null
  snappedBounds = null
  snappedZone = null
  ctx.connection.fetch.register({
    path: ROUTE,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        return await handle(request)
      } catch (error) {
        return failure('invalid-request', 'always-on-top/internal', error instanceof Error ? error.message : String(error))
      }
    },
  })
}
