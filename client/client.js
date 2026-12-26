window.__ModuleLoader__.load({
  id: 'dsh-titlebar-pin',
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
  transition: background-color 120ms ease, color 120ms ease, opacity 120ms ease;
}
.dsh-aot-action:disabled { cursor: default; opacity: 0.55; }
.dsh-aot-action[data-busy='true'] { opacity: 0.65; }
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
@media (prefers-reduced-motion: reduce) {
  .dsh-aot-action { transition: none; }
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

    return {
      inject: ['slots', 'locale', 'connection'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en, ja, de, fr, es, pt, ru }), 'always-on-top: dictionaries')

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
          const inFlight = React.useRef(false)
          const mounted = React.useRef(true)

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

          const state = pinned ? 'on' : 'off'
          const aria = error
            ? tr('aria.error', { message: error })
            : tr(pinned ? 'aria.on' : 'aria.off')
          let title
          if (error) title = tr('title.error', { message: error })
          else if (busy) title = tr('title.busy')
          else if (!loaded) title = tr('title.loading')
          else title = tr('title.' + state)

          return h(React.Fragment, null,
            h('style', null, CSS),
            h('div', { className: 'dsh-aot-layer' },
              h('button', {
                type: 'button',
                className: 'dsh-aot-action',
                role: 'switch',
                'aria-checked': pinned,
                'aria-label': aria,
                'aria-busy': busy || !loaded,
                'data-pinned': String(pinned),
                'data-busy': String(busy),
                'data-error': String(error !== null),
                title,
                disabled: busy || !loaded,
                onClick: toggle,
              },
                h(PinIcon, { size: 17 }),
              ),
            ),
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
