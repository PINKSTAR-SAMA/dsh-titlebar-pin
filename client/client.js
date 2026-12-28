window.__ModuleLoader__.load({
  id: 'dsh-always-on-top-c',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'alwaysOnTop'
    const RPC_CHANNEL = '/api'
    const RPC_ENDPOINT = 'always-on-top'

    // The global overlay layer lets the pin sit in the Windows caption row.
    const zh = {
      label: '保持置顶',
      'aria.on': '保持窗口置顶，当前已开启',
      'aria.off': '保持窗口置顶，当前已关闭',
      'aria.error': '保持窗口置顶，操作失败：{message}',
      'title.on': '窗口已置顶，会一直显示在其他窗口前方。点击取消。',
      'title.off': '让 DSH 窗口始终显示在其他窗口前方。点击开启。',
      'title.loading': '正在读取窗口置顶状态…',
      'title.busy': '正在切换窗口置顶状态…',
      'title.error': '置顶操作失败：{message}。点击重试。',
    }
    const en = {
      label: 'Always on top',
      'aria.on': 'Keep window on top, on',
      'aria.off': 'Keep window on top, off',
      'aria.error': 'Keep window on top, operation failed: {message}',
      'title.on': 'This window is kept above other windows. Click to turn off.',
      'title.off': 'Keep the DSH window above other windows. Click to turn on.',
      'title.loading': 'Reading the always-on-top state…',
      'title.busy': 'Updating the always-on-top state…',
      'title.error': 'Could not update always-on-top: {message}. Click to retry.',
    }
    const ja = {
      label: '常に最前面',
      'aria.on': 'ウィンドウを常に最前面に表示、オン',
      'aria.off': 'ウィンドウを常に最前面に表示、オフ',
      'aria.error': '最前面の切り替えに失敗しました：{message}',
      'title.on': 'このウィンドウは常に他のウィンドウより前に表示されます。クリックで解除します。',
      'title.off': 'DSH を他のウィンドウより前に表示したままにします。クリックでオンにします。',
      'title.loading': '最前面の状態を読み込んでいます…',
      'title.busy': '最前面の状態を変更しています…',
      'title.error': '最前面の切り替えに失敗しました：{message}。クリックで再試行します。',
    }
    const de = {
      label: 'Immer im Vordergrund',
      'aria.on': 'Fenster im Vordergrund halten, ein',
      'aria.off': 'Fenster im Vordergrund halten, aus',
      'aria.error': 'Vordergrundmodus konnte nicht geändert werden: {message}',
      'title.on': 'Dieses Fenster bleibt vor anderen Fenstern. Zum Ausschalten klicken.',
      'title.off': 'Das DSH-Fenster vor anderen Fenstern halten. Zum Einschalten klicken.',
      'title.loading': 'Vordergrundstatus wird gelesen…',
      'title.busy': 'Vordergrundstatus wird geändert…',
      'title.error': 'Vordergrundmodus konnte nicht geändert werden: {message}. Zum Wiederholen klicken.',
    }
    const fr = {
      label: 'Toujours au premier plan',
      'aria.on': 'Garder la fenêtre au premier plan, activé',
      'aria.off': 'Garder la fenêtre au premier plan, désactivé',
      'aria.error': 'Impossible de modifier le premier plan : {message}',
      'title.on': 'Cette fenêtre reste devant les autres fenêtres. Cliquez pour désactiver.',
      'title.off': 'Garder la fenêtre DSH devant les autres fenêtres. Cliquez pour activer.',
      'title.loading': 'Lecture de l’état au premier plan…',
      'title.busy': 'Mise à jour de l’état au premier plan…',
      'title.error': 'Impossible de modifier le premier plan : {message}. Cliquez pour réessayer.',
    }
    const es = {
      label: 'Siempre visible',
      'aria.on': 'Mantener la ventana siempre visible, activado',
      'aria.off': 'Mantener la ventana siempre visible, desactivado',
      'aria.error': 'No se pudo cambiar el modo siempre visible: {message}',
      'title.on': 'Esta ventana permanece delante de las demás. Haga clic para desactivarlo.',
      'title.off': 'Mantener la ventana de DSH delante de las demás. Haga clic para activarlo.',
      'title.loading': 'Leyendo el estado de siempre visible…',
      'title.busy': 'Actualizando el estado de siempre visible…',
      'title.error': 'No se pudo cambiar el modo siempre visible: {message}. Haga clic para reintentar.',
    }
    const pt = {
      label: 'Sempre à frente',
      'aria.on': 'Manter janela sempre à frente, ativado',
      'aria.off': 'Manter janela sempre à frente, desativado',
      'aria.error': 'Não foi possível alterar o modo sempre à frente: {message}',
      'title.on': 'Esta janela fica à frente das demais. Clique para desativar.',
      'title.off': 'Manter a janela do DSH à frente das demais. Clique para ativar.',
      'title.loading': 'Lendo o estado de sempre à frente…',
      'title.busy': 'Atualizando o estado de sempre à frente…',
      'title.error': 'Não foi possível alterar o modo sempre à frente: {message}. Clique para tentar novamente.',
    }
    const ru = {
      label: 'Поверх окон',
      'aria.on': 'Показывать окно поверх других, включено',
      'aria.off': 'Показывать окно поверх других, выключено',
      'aria.error': 'Не удалось изменить режим поверх окон: {message}',
      'title.on': 'Окно остаётся поверх других окон. Нажмите, чтобы выключить.',
      'title.off': 'Показывать окно DSH поверх других окон. Нажмите, чтобы включить.',
      'title.loading': 'Чтение состояния «поверх окон»…',
      'title.busy': 'Изменение режима «поверх окон»…',
      'title.error': 'Не удалось изменить режим поверх окон: {message}. Нажмите, чтобы повторить.',
    }

    const EXTRA_LOCALE_TEXT = {
      zh: {
        'gesture.hint': '按住并拖动可选择屏幕位置。',
        'menu.hint': '拖向一个方向',
        'menu.cancel': '松开取消，不改变窗口',
        'zone.top-left': '左上角',
        'zone.top-right': '右上角',
        'zone.bottom-left': '左下角',
        'zone.bottom-right': '右下角',
        'zone.left': '左半屏',
        'zone.right': '右半屏',
        'zone.top': '上半屏',
        'zone.bottom': '下半屏',
      },
      en: {
        'gesture.hint': 'Hold and drag to choose a screen position.',
        'menu.hint': 'Drag toward a zone',
        'menu.cancel': 'Release to cancel without changes',
        'zone.top-left': 'Top left',
        'zone.top-right': 'Top right',
        'zone.bottom-left': 'Bottom left',
        'zone.bottom-right': 'Bottom right',
        'zone.left': 'Left half',
        'zone.right': 'Right half',
        'zone.top': 'Top half',
        'zone.bottom': 'Bottom half',
      },
      ja: {
        'gesture.hint': '長押ししてドラッグすると画面の位置を選べます。',
        'menu.hint': '方向へドラッグ',
        'menu.cancel': '離すとキャンセルします',
        'zone.top-left': '左上',
        'zone.top-right': '右上',
        'zone.bottom-left': '左下',
        'zone.bottom-right': '右下',
        'zone.left': '左半分',
        'zone.right': '右半分',
        'zone.top': '上半分',
        'zone.bottom': '下半分',
      },
      de: {
        'gesture.hint': 'Gedrückt halten und ziehen, um eine Bildschirmposition zu wählen.',
        'menu.hint': 'Zu einem Bereich ziehen',
        'menu.cancel': 'Loslassen bricht ab, ohne etwas zu ändern',
        'zone.top-left': 'Oben links',
        'zone.top-right': 'Oben rechts',
        'zone.bottom-left': 'Unten links',
        'zone.bottom-right': 'Unten rechts',
        'zone.left': 'Linke Hälfte',
        'zone.right': 'Rechte Hälfte',
        'zone.top': 'Obere Hälfte',
        'zone.bottom': 'Untere Hälfte',
      },
      fr: {
        'gesture.hint': 'Maintenez et faites glisser pour choisir une position à l’écran.',
        'menu.hint': 'Faites glisser vers une zone',
        'menu.cancel': 'Relâchez pour annuler sans rien changer',
        'zone.top-left': 'En haut à gauche',
        'zone.top-right': 'En haut à droite',
        'zone.bottom-left': 'En bas à gauche',
        'zone.bottom-right': 'En bas à droite',
        'zone.left': 'Moitié gauche',
        'zone.right': 'Moitié droite',
        'zone.top': 'Moitié supérieure',
        'zone.bottom': 'Moitié inférieure',
      },
      es: {
        'gesture.hint': 'Mantén presionado y arrastra para elegir una posición en la pantalla.',
        'menu.hint': 'Arrastra hacia una zona',
        'menu.cancel': 'Suelta para cancelar sin cambios',
        'zone.top-left': 'Arriba a la izquierda',
        'zone.top-right': 'Arriba a la derecha',
        'zone.bottom-left': 'Abajo a la izquierda',
        'zone.bottom-right': 'Abajo a la derecha',
        'zone.left': 'Mitad izquierda',
        'zone.right': 'Mitad derecha',
        'zone.top': 'Mitad superior',
        'zone.bottom': 'Mitad inferior',
      },
      pt: {
        'gesture.hint': 'Mantenha pressionado e arraste para escolher uma posição na tela.',
        'menu.hint': 'Arraste para uma zona',
        'menu.cancel': 'Solte para cancelar sem alterações',
        'zone.top-left': 'Superior esquerdo',
        'zone.top-right': 'Superior direito',
        'zone.bottom-left': 'Inferior esquerdo',
        'zone.bottom-right': 'Inferior direito',
        'zone.left': 'Metade esquerda',
        'zone.right': 'Metade direita',
        'zone.top': 'Metade superior',
        'zone.bottom': 'Metade inferior',
      },
      ru: {
        'gesture.hint': 'Удерживайте и перетащите, чтобы выбрать положение на экране.',
        'menu.hint': 'Потяните к области',
        'menu.cancel': 'Отпустите, чтобы отменить без изменений',
        'zone.top-left': 'Сверху слева',
        'zone.top-right': 'Сверху справа',
        'zone.bottom-left': 'Снизу слева',
        'zone.bottom-right': 'Снизу справа',
        'zone.left': 'Левая половина',
        'zone.right': 'Правая половина',
        'zone.top': 'Верхняя половина',
        'zone.bottom': 'Нижняя половина',
      },
    }
    const LOCALES = { zh, en, ja, de, fr, es, pt, ru }
    for (const [language, text] of Object.entries(EXTRA_LOCALE_TEXT)) {
      Object.assign(LOCALES[language], text)
    }

    const CSS = `
.dsh-aot-layer {
  position: fixed;
  top: 0;
  right: 137px;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 46px;
  height: var(--dsh-windows-titlebar-height, 40px);
  pointer-events: auto;
  -webkit-app-region: no-drag;
}
.dsh-aot-layer[data-open='true'] { z-index: 2147483000; }
html:not([data-windows-titlebar]) .dsh-aot-layer,
html[data-fullscreen] .dsh-aot-layer { display: none; }
.dsh-aot-action {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  touch-action: none;
  user-select: none;
  transition: background-color 120ms ease, color 120ms ease, opacity 120ms ease;
}
.dsh-aot-action:disabled { cursor: default; opacity: 0.55; }
.dsh-aot-action[data-busy='true'] { opacity: 0.65; }
.dsh-aot-action[data-open='true'] { background: color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent); }
@media (hover: hover) {
  .dsh-aot-action:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
}
.dsh-aot-action:active:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 16%, transparent);
}
.dsh-aot-action:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: -2px;
}
.dsh-aot-icon { flex: none; display: block; }
.dsh-aot-action[data-pinned='true'] { color: #ffffff; }
.dsh-aot-action[data-pinned='true'] .dsh-aot-icon { fill: currentColor; fill-opacity: 1; }
.dsh-aot-action[data-error='true'] { color: var(--dsw-alias-state-error-primary); }

.dsh-aot-menu {
  position: fixed;
  pointer-events: none;
  user-select: none;
  text-align: center;
  transform: translate(-50%, -50%);
  animation: dsh-aot-menu-in 130ms cubic-bezier(0.2, 0.8, 0.2, 1);
  -webkit-app-region: no-drag;
}
.dsh-aot-glass {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 30px;
  background:
    radial-gradient(circle at 32% 18%, rgba(255, 255, 255, 0.26), transparent 50%),
    linear-gradient(145deg, rgba(64, 69, 78, 0.68), rgba(24, 27, 33, 0.58));
  box-shadow:
    0 20px 50px rgba(0, 0, 0, 0.30),
    0 2px 8px rgba(0, 0, 0, 0.16),
    inset 0 1px 0 rgba(255, 255, 255, 0.24),
    inset 0 -1px 0 rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(24px) saturate(150%);
  -webkit-backdrop-filter: blur(24px) saturate(150%);
}
.dsh-aot-glass::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(120deg, rgba(255, 255, 255, 0.08), transparent 38%, rgba(255, 255, 255, 0.04));
  pointer-events: none;
}
.dsh-aot-core {
  position: absolute;
  left: 50%;
  top: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 38px;
  height: 38px;
  border: 1px solid rgba(255, 255, 255, 0.20);
  border-radius: 50%;
  color: rgba(255, 255, 255, 0.92);
  background: rgba(255, 255, 255, 0.10);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
  transform: translate(-50%, -50%);
  transition: background-color 110ms ease, border-color 110ms ease, box-shadow 110ms ease;
}
.dsh-aot-core[data-cancel='true'] {
  border-color: rgba(255, 255, 255, 0.62);
  background: rgba(255, 255, 255, 0.20);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.24),
    0 0 16px rgba(255, 255, 255, 0.18);
}
.dsh-aot-arm {
  position: absolute;
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.56);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.18);
  transition:
    width 110ms ease,
    height 110ms ease,
    background-color 110ms ease,
    box-shadow 110ms ease,
    opacity 110ms ease;
}
.dsh-aot-arm[data-selected='true'] {
  height: 7px;
  background: #ffffff;
  box-shadow: 0 0 14px rgba(255, 255, 255, 0.65), 0 1px 3px rgba(0, 0, 0, 0.22);
}
.dsh-aot-menu-label {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 14px;
  color: rgba(255, 255, 255, 0.66);
  font: 500 12px/18px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  letter-spacing: 0.04em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
  transition: color 110ms ease, opacity 110ms ease;
}
.dsh-aot-menu-label[data-selected='true'] {
  color: #ffffff;
  font-weight: 600;
  opacity: 1;
}
.dsh-aot-menu-label[data-cancel='true'] {
  color: #ffffff;
  opacity: 1;
}
@keyframes dsh-aot-menu-in {
  from { opacity: 0; transform: translate(-50%, -50%) scale(0.92); }
  to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .dsh-aot-action, .dsh-aot-core, .dsh-aot-arm, .dsh-aot-menu-label { transition: none; }
  .dsh-aot-menu { animation: none; }
}
`

    function PinIcon({ size }) {
      return h('svg', {
        className: 'dsh-aot-icon',
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
      },
        h('path', { d: 'M12 17v5' }),
        h('path', { d: 'M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z' }),
      )
    }

    const MENU_WIDTH = 288
    const MENU_HEIGHT = 280
    const MENU_EDGE = 12
    const ARM_RADIUS_X = 96
    const ARM_RADIUS_Y = 88
    const GESTURE_DISTANCE = 18
    const CENTER_DEADZONE = 24
    const MENU_DELAY_MS = 200
    const SNAP_OPTIONS = [
      { zone: 'top-left', angle: -135 },
      { zone: 'top', angle: -90 },
      { zone: 'top-right', angle: -45 },
      { zone: 'right', angle: 0 },
      { zone: 'bottom-right', angle: 45 },
      { zone: 'bottom', angle: 90 },
      { zone: 'bottom-left', angle: 135 },
      { zone: 'left', angle: 180 },
    ]
    const SECTOR_ZONES = [
      'right', 'bottom-right', 'bottom', 'bottom-left',
      'left', 'top-left', 'top', 'top-right',
    ]

    function clampMenuCenter(anchorX, anchorY) {
      const halfWidth = Math.min(MENU_WIDTH / 2, Math.max(0, window.innerWidth / 2 - MENU_EDGE))
      const halfHeight = Math.min(MENU_HEIGHT / 2, Math.max(0, window.innerHeight / 2 - MENU_EDGE))
      return {
        x: Math.min(Math.max(anchorX, MENU_EDGE + halfWidth), window.innerWidth - MENU_EDGE - halfWidth),
        y: Math.min(Math.max(anchorY, MENU_EDGE + halfHeight), window.innerHeight - MENU_EDGE - halfHeight),
      }
    }

    function sectorFromVector(dx, dy) {
      if (Math.hypot(dx, dy) < CENTER_DEADZONE) return null
      const index = Math.round(Math.atan2(dy, dx) / (Math.PI / 4))
      return SECTOR_ZONES[((index % 8) + 8) % 8]
    }

    function armStyle(option, selected) {
      const radians = option.angle * Math.PI / 180
      return {
        left: (MENU_WIDTH / 2 + Math.cos(radians) * ARM_RADIUS_X) + 'px',
        top: (MENU_HEIGHT / 2 + Math.sin(radians) * ARM_RADIUS_Y) + 'px',
        width: (selected ? 36 : 26) + 'px',
        transform: 'translate(-50%, -50%) rotate(' + option.angle + 'deg)',
      }
    }

    const CLOSED_MENU = { open: false, x: 0, y: 0, engaged: false, selected: null }

    return {
      inject: ['slots', 'locale', 'connection'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, LOCALES), 'always-on-top: dictionaries')

        async function callHost(payload) {
          const result = await ctx.connection.rpc.call(RPC_CHANNEL, RPC_ENDPOINT, payload)
          if (!result || result.ok !== true) {
            throw new Error(result && result.error && result.error.message ? result.error.message : 'DSH host rejected the window request.')
          }
          const value = result.value
          if (!value || typeof value !== 'object' || typeof value.pinned !== 'boolean') {
            throw new Error('DSH host returned an invalid window state.')
          }
          return value
        }

        function AlwaysOnTopAction(props) {
          const tr = typeof props.t === 'function'
            ? props.t
            : key => zh[key] || key
          const [pinned, setPinned] = React.useState(false)
          const [loaded, setLoaded] = React.useState(false)
          const [busy, setBusy] = React.useState(false)
          const [error, setError] = React.useState(null)
          const [menu, setMenu] = React.useState(CLOSED_MENU)
          const inFlight = React.useRef(false)
          const mounted = React.useRef(true)
          const gesture = React.useRef(null)
          const suppressClick = React.useRef(false)
          const suppressTimer = React.useRef(null)

          React.useEffect(() => {
            mounted.current = true
            let cancelled = false

            const refresh = async () => {
              if (inFlight.current) return
              try {
                const value = await callHost({ action: 'status' })
                if (cancelled || !mounted.current) return
                setPinned(value.pinned)
                setError(value.error && value.error.message ? value.error.message : null)
              } catch (cause) {
                if (cancelled || !mounted.current) return
                setError(cause instanceof Error ? cause.message : String(cause))
              } finally {
                if (!cancelled && mounted.current) setLoaded(true)
              }
            }

            const onFocusOrVisible = () => {
              if (document.visibilityState === 'visible') refresh()
            }
            refresh()
            window.addEventListener('focus', onFocusOrVisible)
            document.addEventListener('visibilitychange', onFocusOrVisible)
            return () => {
              cancelled = true
              mounted.current = false
              window.removeEventListener('focus', onFocusOrVisible)
              document.removeEventListener('visibilitychange', onFocusOrVisible)
            }
          }, [])

          const toggle = async () => {
            if (inFlight.current || !loaded) return
            const next = !pinned
            inFlight.current = true
            setBusy(true)
            setError(null)
            setPinned(next)
            try {
              const value = await callHost({ action: 'set', pinned: next })
              if (!mounted.current) return
              setPinned(value.pinned)
              if (value.error) setError(value.error.message || 'The window operation failed.')
            } catch (cause) {
              if (!mounted.current) return
              setPinned(!next)
              setError(cause instanceof Error ? cause.message : String(cause))
            } finally {
              inFlight.current = false
              if (mounted.current) setBusy(false)
            }
          }

          const snapTo = async (zone) => {
            if (inFlight.current || !loaded) return
            inFlight.current = true
            setBusy(true)
            setError(null)
            try {
              const value = await callHost({ action: 'snap', zone })
              if (!mounted.current) return
              setPinned(value.pinned)
              if (value.error) setError(value.error.message || 'The window could not be moved.')
            } catch (cause) {
              if (!mounted.current) return
              setError(cause instanceof Error ? cause.message : String(cause))
            } finally {
              inFlight.current = false
              if (mounted.current) setBusy(false)
            }
          }

          const closeMenu = () => {
            const active = gesture.current
            if (active && active.timer !== null) {
              clearTimeout(active.timer)
              active.timer = null
            }
            gesture.current = null
            setMenu(current => current.open ? CLOSED_MENU : current)
          }

          const suppressNextClick = () => {
            suppressClick.current = true
            if (suppressTimer.current !== null) clearTimeout(suppressTimer.current)
            suppressTimer.current = setTimeout(() => {
              suppressClick.current = false
              suppressTimer.current = null
            }, 500)
          }

          React.useEffect(() => () => {
            if (suppressTimer.current !== null) clearTimeout(suppressTimer.current)
            const active = gesture.current
            if (active && active.timer !== null) clearTimeout(active.timer)
            gesture.current = null
          }, [])

          React.useEffect(() => {
            if (!menu.open) return undefined
            const onKeyDown = (event) => {
              if (event.key !== 'Escape') return
              const active = gesture.current
              if (active) {
                active.cancelled = true
                active.selected = null
                if (active.timer !== null) {
                  clearTimeout(active.timer)
                  active.timer = null
                }
              }
              setMenu(current => current.open ? { ...CLOSED_MENU } : current)
              suppressNextClick()
            }
            document.addEventListener('keydown', onKeyDown, true)
            return () => document.removeEventListener('keydown', onKeyDown, true)
          }, [menu.open])

          const onPointerDown = (event) => {
            if (event.button !== 0 || busy || !loaded || gesture.current) return
            const rect = event.currentTarget.getBoundingClientRect()
            const center = clampMenuCenter(rect.left + rect.width / 2, rect.top + rect.height / 2)
            const active = {
              pointerId: event.pointerId,
              originX: event.clientX,
              originY: event.clientY,
              centerX: center.x,
              centerY: center.y,
              lastX: event.clientX,
              lastY: event.clientY,
              moved: 0,
              ready: false,
              engaged: false,
              selected: null,
              cancelled: false,
              timer: null,
            }
            active.timer = window.setTimeout(() => {
              active.timer = null
              if (gesture.current !== active || active.cancelled) return
              active.ready = true
              active.engaged = active.moved >= GESTURE_DISTANCE
              active.selected = active.engaged
                ? sectorFromVector(active.lastX - active.centerX, active.lastY - active.centerY)
                : null
              setMenu({
                open: true,
                x: active.centerX,
                y: active.centerY,
                engaged: active.engaged,
                selected: active.selected,
              })
            }, MENU_DELAY_MS)
            gesture.current = active
            try { event.currentTarget.setPointerCapture(event.pointerId) } catch {}
          }

          const onPointerMove = (event) => {
            const active = gesture.current
            if (!active || active.pointerId !== event.pointerId || active.cancelled) return
            active.lastX = event.clientX
            active.lastY = event.clientY
            active.moved = Math.hypot(event.clientX - active.originX, event.clientY - active.originY)
            if (!active.ready) return
            if (active.moved >= GESTURE_DISTANCE) active.engaged = true
            const selected = active.engaged && active.moved >= GESTURE_DISTANCE
              ? sectorFromVector(event.clientX - active.centerX, event.clientY - active.centerY)
              : null
            active.selected = selected
            setMenu(current => {
              if (!current.open) return current
              if (current.engaged === active.engaged && current.selected === selected) return current
              return { ...current, engaged: active.engaged, selected }
            })
          }

          const onPointerUp = (event) => {
            const active = gesture.current
            if (!active || active.pointerId !== event.pointerId) return
            if (active.timer !== null) {
              clearTimeout(active.timer)
              active.timer = null
            }
            const ready = active.ready
            const engaged = active.engaged
            const selected = active.selected
            const cancelled = active.cancelled
            const moved = active.moved
            gesture.current = null
            try { event.currentTarget.releasePointerCapture(event.pointerId) } catch {}
            setMenu(CLOSED_MENU)
            if (cancelled) {
              suppressNextClick()
              return
            }
            if (engaged) {
              suppressNextClick()
              if (selected) snapTo(selected)
              return
            }
            // Moving far before the hold delay elapses is neither a click nor a
            // completed selection; cancel it without changing the window.
            if (!ready && moved >= GESTURE_DISTANCE) suppressNextClick()
            // A press-and-release without dragging follows the ordinary click path.
          }

          const onPointerCancel = (event) => {
            const active = gesture.current
            if (!active || active.pointerId !== event.pointerId) return
            closeMenu()
            suppressNextClick()
          }

          const onLostPointerCapture = (event) => {
            const active = gesture.current
            if (!active || active.pointerId !== event.pointerId) return
            closeMenu()
            suppressNextClick()
          }

          const onClick = (event) => {
            if (suppressClick.current && event.detail > 0) {
              suppressClick.current = false
              if (suppressTimer.current !== null) {
                clearTimeout(suppressTimer.current)
                suppressTimer.current = null
              }
              event.preventDefault()
              return
            }
            toggle()
          }

          const state = pinned ? 'on' : 'off'
          const ariaBase = error
            ? tr('aria.error', { message: error })
            : tr(pinned ? 'aria.on' : 'aria.off')
          const aria = ariaBase + ' ' + tr('gesture.hint')
          let title
          if (error) title = tr('title.error', { message: error })
          else if (busy) title = tr('title.busy')
          else if (!loaded) title = tr('title.loading')
          else title = tr('title.' + state) + ' ' + tr('gesture.hint')

          const cancelling = menu.engaged && menu.selected === null
          const menuElement = menu.open
            ? h('div', {
                className: 'dsh-aot-menu',
                style: {
                  left: menu.x + 'px',
                  top: menu.y + 'px',
                  width: MENU_WIDTH + 'px',
                  height: MENU_HEIGHT + 'px',
                },
                'aria-hidden': 'true',
              },
              h('div', { className: 'dsh-aot-glass' }),
              h('div', {
                className: 'dsh-aot-core',
                'data-cancel': String(cancelling),
              }, h(PinIcon, { size: 16 })),
              SNAP_OPTIONS.map(option => h('span', {
                key: option.zone,
                className: 'dsh-aot-arm',
                'data-selected': String(menu.selected === option.zone),
                style: armStyle(option, menu.selected === option.zone),
              })),
              h('div', {
                className: 'dsh-aot-menu-label',
                'data-selected': String(menu.selected !== null),
                'data-cancel': String(cancelling),
              }, menu.selected ? tr('zone.' + menu.selected) : cancelling ? tr('menu.cancel') : tr('menu.hint')),
            )
            : null

          return h(React.Fragment, null,
            h('style', null, CSS),
            h('div', { className: 'dsh-aot-layer', 'data-open': String(menu.open) },
              h('button', {
                type: 'button',
                className: 'dsh-aot-action',
                role: 'switch',
                'aria-checked': pinned,
                'aria-label': aria,
                'aria-busy': busy || !loaded,
                'aria-haspopup': 'true',
                'aria-expanded': menu.open,
                'data-pinned': String(pinned),
                'data-busy': String(busy),
                'data-error': String(error !== null),
                'data-open': String(menu.open),
                title,
                disabled: busy || !loaded,
                onPointerDown,
                onPointerMove,
                onPointerUp,
                onPointerCancel,
                onLostPointerCapture,
                onClick,
                onContextMenu: event => event.preventDefault(),
              },
                h(PinIcon, { size: 17 }),
              ),
            ),
            menuElement,
          )
        }

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'always-on-top',
          order: 10,
          locale: NS,
        }, AlwaysOnTopAction))
      },
    }
  },
})
