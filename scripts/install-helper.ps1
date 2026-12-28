# Build and install the Win32 window helper for the current user.
#
# Run this once from a normal PowerShell window. The helper must live outside the
# DSH workspace: executables under a Low-integrity workspace inherit that label
# and Windows then refuses to let them change another process's window.
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $csc)) {
  throw "The .NET Framework 4.x C# compiler was not found at $csc."
}
if (-not $env:LOCALAPPDATA) {
  throw 'LOCALAPPDATA is not available. This helper supports Windows desktop only.'
}

$source = Join-Path $root 'src\native\AlwaysOnTopHelper.cs'
$installDir = Join-Path $env:LOCALAPPDATA 'DSHAlwaysOnTop'
$installedSource = Join-Path $installDir 'AlwaysOnTopHelper.cs'
$nextSource = Join-Path $installDir 'AlwaysOnTopHelper.next.cs'
$output = Join-Path $installDir 'always-on-top-helper.exe'
$next = Join-Path $installDir 'always-on-top-helper.next.exe'

New-Item -ItemType Directory -Force -Path $installDir | Out-Null
Copy-Item -LiteralPath $source -Destination $nextSource -Force
Remove-Item -LiteralPath $next -Force -ErrorAction SilentlyContinue

try {
  & $csc /nologo /optimize+ /platform:x64 /target:exe "/out:$next" $nextSource
  if ($LASTEXITCODE -ne 0) {
    throw "The C# compiler failed with exit code $LASTEXITCODE."
  }
  if (-not (Test-Path -LiteralPath $next)) {
    throw 'The compiler reported success but produced no executable.'
  }
  # Publish the source stamp only after the new executable compiled. A failed
  # build leaves the previous helper and its source intact for a later retry.
  Move-Item -LiteralPath $next -Destination $output -Force
  Move-Item -LiteralPath $nextSource -Destination $installedSource -Force
}
finally {
  Remove-Item -LiteralPath $nextSource -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $next -Force -ErrorAction SilentlyContinue
}

Write-Host "Installed the always-on-top helper to $output"
Write-Host 'Return to DSH and click the pin button again.'
