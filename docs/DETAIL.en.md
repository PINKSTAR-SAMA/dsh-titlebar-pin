# Always on top

Adds a pin button at the top-right of DSH, with the same effect as pinning a WeChat conversation: when enabled, the DSH window stays in front of ordinary windows, even while you work in another application.

## Use

1. Find the pin button at the top-right of the DSH window, immediately to the left of the minimize, maximize, and close buttons.
2. Click the pin to enable it. The pin is filled white. Click again to turn it off and return to the outlined pin with no fill.
3. Only the pin icon is shown; it does not take space from the sidebar or conversation. Hover over it for the current state or an error message.

The state is read from the actual Windows window style rather than from a separate cache. Try covering DSH with another window to confirm it stays in front, then click the pin to turn it off and check that normal window stacking returns.

## Behavior

- Controls only the main window of this DSH desktop app. Other windows are not changed.
- The pin disables briefly while the state is loading or changing. If an operation fails, it returns to the real window state and shows the error in the hover tooltip.
- The pin sits alongside the native window controls. It hides together with them when the window enters full screen.
- Topmost state lasts for the current run. After DSH is closed and reopened, the window starts unpinned; click the pin again.
- Uses Windows `SetWindowPos` with `HWND_TOPMOST` / `HWND_NOTOPMOST` and does not modify any installed DSH files.

## Limitations and troubleshooting

- Windows desktop only. When the DSH web interface is opened separately in a browser, the browser tab does not show this button.
- Other topmost windows, secure system surfaces, and exclusive full-screen apps may still appear above DSH.
- Window control is performed by the helper at `%LOCALAPPDATA%\DSHAlwaysOnTop\always-on-top-helper.exe`. On first use, the Host automatically runs the bundled `scripts\install-helper.ps1` to build it with the .NET Framework compiler included in Windows; no administrator rights are required. If automatic setup fails, run that script from the plugin directory in a normal PowerShell window and click the pin again. If the helper cannot start or Windows denies the window change, the pin stays off and the hover tooltip explains the failure.
- Each running DSH desktop instance controls its own window state.

## Privacy and network

Everything runs locally. The button calls the helper through DSH's local Host connection. There is no internet access, no data collection, and no credential storage.
