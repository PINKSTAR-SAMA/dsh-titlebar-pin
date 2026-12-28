# Always on top

Adds a pin button at the top-right of DSH, with the same effect as pinning a WeChat conversation: when enabled, the DSH window stays in front of ordinary windows, even while you work in another application. Click to toggle always-on-top, or hold and drag to snap the window into a corner or half of the screen.

## Use

1. Find the pin button at the top-right of the DSH window, immediately to the left of the minimize, maximize, and close buttons.
2. **Click** the pin to enable it without moving or resizing the window. The pin is filled white. Click again to turn it off and return to the outlined pin with no fill.
3. **Hold the pin for about 0.2 seconds, then drag** to open a white frosted-glass selector anchored at the pin. An ordinary short click does not open it. Its eight white arms represent top left, top right, bottom left, bottom right (quarter-screen corners), left half, right half, top half, and bottom half.
4. Keep holding and move the pointer into the sector for the target area. The selected arm becomes longer and thicker, and the label at the bottom names the area. Release there to move the window into that area and keep it on top.
5. Move to the selector center (the central pin highlights and the label says to release to cancel), drag back near the pin before releasing, or press `Esc` to cancel. This pins nothing and changes neither position nor size; an existing pin also stays unchanged. Pressing and releasing without dragging behaves like a normal click and does not snap.
6. Clicking the pin again turns always-on-top off. If the window is in one of the eight snapped areas, it returns to the default startup size and is centered in the current monitor's work area. An ordinary pin at the original placement turns off without moving the window.
7. Only the pin icon is shown; it does not take space from the sidebar or conversation. Hover over it for the current state, gesture hint, or an error message.

The state is read from the actual Windows window style rather than from a separate cache. Try covering DSH with another window to confirm it stays in front, then click the pin to turn it off and check that normal window stacking returns.

## Behavior

- Controls only the main window of this DSH desktop app. Other windows are not changed.
- Snap areas use the work area of the monitor containing DSH and avoid the taskbar. Corners are quarter-screen rectangles; edges are half-screen rectangles. A minimized or maximized window is restored before it is snapped.
- The Host records the window's size on the first state read after the plugin loads and treats it as this DSH process's default startup size. Unpinning a snapped window centers a window of that size in the current monitor's work area. The default size is kept per DSH process, so reloading the plugin does not lose it.
- DSH enforces a minimum window size. If a quarter or half-screen area is smaller than that minimum, the window stays anchored to the chosen corner or edge and remains inside the monitor work area, so the visible width or height may exceed an exact quarter or half.
- The pin disables briefly while the state is loading or changing. If an operation fails, it returns to the real window state and shows the error in the hover tooltip.
- The pin sits alongside the native window controls. It hides together with them when the window enters full screen.
- Topmost state lasts for the current run. After DSH is closed and reopened, the window starts unpinned; click the pin again.
- The selector stays anchored to the pin position, but moves down automatically when needed so it fits on screen near the top edge. Direction sectors are measured from the visible selector center.
- Uses Windows `SetWindowPos` for `HWND_TOPMOST` / `HWND_NOTOPMOST`, moving, and resizing; it does not modify any installed DSH files.

## Limitations and troubleshooting

- Windows desktop only. When the DSH web interface is opened separately in a browser, the browser tab does not show this button.
- Other topmost windows, secure system surfaces, and exclusive full-screen apps may still appear above DSH.
- Window control is performed by the helper at `%LOCALAPPDATA%\DSHAlwaysOnTop\always-on-top-helper.exe`. On first use, the Host automatically runs the bundled `scripts\install-helper.ps1` to build it with the .NET Framework compiler included in Windows; no administrator rights are required. If automatic setup fails, run that script from the plugin directory in a normal PowerShell window and click the pin again. If the helper cannot start or Windows denies the window change, the pin stays off and the hover tooltip explains the failure.
- Each running DSH desktop instance controls its own window state.

## Privacy and network

Everything runs locally. The button calls the helper through DSH's local Host connection. There is no internet access, no data collection, and no credential storage.
