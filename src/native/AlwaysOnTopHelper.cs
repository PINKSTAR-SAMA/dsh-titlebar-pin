using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

namespace DshAlwaysOnTop
{
    /// <summary>
    /// Dependency-free Win32 bridge for pinning the Electron main window of a specific
    /// process. The executable is installed in the current user's LocalAppData by the
    /// plugin's installer. A normal-integrity executable launched from there can change
    /// the z-order of the DSH window without elevation, even though the desktop-host
    /// that invokes it runs at low integrity.
    /// </summary>
    internal static class Program
    {
        private const int GWL_STYLE = -16;
        private const int GWL_EXSTYLE = -20;
        private const long WS_CHILD = 0x40000000L;
        private const long WS_EX_TOPMOST = 0x00000008L;
        private const long WS_EX_TOOLWINDOW = 0x00000080L;
        private const uint GW_OWNER = 4;
        private const uint GA_ROOT = 2;
        private const int SWP_NOSIZE = 0x0001;
        private const int SWP_NOMOVE = 0x0002;
        private const int SWP_NOACTIVATE = 0x0010;
        private const int SWP_NOOWNERZORDER = 0x0200;
        private const int SW_RESTORE = 9;
        private const uint MONITOR_DEFAULTTONEAREST = 2;
        private const uint SPI_GETWORKAREA = 0x0030;
        private static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);
        private static readonly IntPtr HWND_NOTOPMOST = new IntPtr(-2);

        [StructLayout(LayoutKind.Sequential)]
        private struct RECT { public int Left, Top, Right, Bottom; }

        [StructLayout(LayoutKind.Sequential)]
        private struct MONITORINFO
        {
            public int Size;
            public RECT Monitor;
            public RECT Work;
            public uint Flags;
        }

        [DllImport("user32.dll")]
        private static extern bool EnumWindows(EnumWindowsProc callback, IntPtr lParam);
        private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll")]
        private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);

        [DllImport("user32.dll")]
        private static extern bool IsWindowVisible(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool IsWindow(IntPtr hWnd);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern int GetClassName(IntPtr hWnd, StringBuilder text, int count);

        [DllImport("user32.dll")]
        private static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);

        [DllImport("user32.dll")]
        private static extern IntPtr GetWindow(IntPtr hWnd, uint command);

        [DllImport("user32.dll")]
        private static extern IntPtr GetAncestor(IntPtr hWnd, uint flags);

        [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")]
        private static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int index);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool SetWindowPos(IntPtr hWnd, IntPtr insertAfter, int x, int y, int cx, int cy, int flags);

        [DllImport("user32.dll")]
        private static extern bool IsZoomed(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool IsIconic(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool ShowWindow(IntPtr hWnd, int command);

        [DllImport("user32.dll")]
        private static extern IntPtr MonitorFromWindow(IntPtr hWnd, uint flags);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        private static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFO info);

        [DllImport("user32.dll")]
        private static extern bool SystemParametersInfo(uint action, uint param, out RECT value, uint winIni);

        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        [DllImport("user32.dll")]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr value);

        private const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
        private const uint TOKEN_QUERY = 0x0008;
        private const int TokenIntegrityLevel = 25;

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr OpenProcess(uint access, bool inheritHandle, uint processId);

        [DllImport("kernel32.dll")]
        private static extern IntPtr GetCurrentProcess();

        [DllImport("kernel32.dll")]
        private static extern bool CloseHandle(IntPtr handle);

        [DllImport("advapi32.dll", SetLastError = true)]
        private static extern bool OpenProcessToken(IntPtr process, uint access, out IntPtr token);

        [DllImport("advapi32.dll", SetLastError = true)]
        private static extern bool GetTokenInformation(IntPtr token, int infoClass, IntPtr info, int length, out int needed);

        [DllImport("advapi32.dll")]
        private static extern IntPtr GetSidSubAuthority(IntPtr sid, uint subAuthority);

        [DllImport("advapi32.dll")]
        private static extern IntPtr GetSidSubAuthorityCount(IntPtr sid);

        private static string IntegrityOfHandle(IntPtr process)
        {
            if (process == IntPtr.Zero) return "unknown";
            IntPtr token = IntPtr.Zero;
            IntPtr buffer = IntPtr.Zero;
            try
            {
                if (!OpenProcessToken(process, TOKEN_QUERY, out token)) return "unknown";
                int needed;
                GetTokenInformation(token, TokenIntegrityLevel, IntPtr.Zero, 0, out needed);
                if (needed <= 0) return "unknown";
                buffer = Marshal.AllocHGlobal(needed);
                if (!GetTokenInformation(token, TokenIntegrityLevel, buffer, needed, out needed)) return "unknown";
                IntPtr sid = Marshal.ReadIntPtr(buffer);
                byte count = Marshal.ReadByte(GetSidSubAuthorityCount(sid));
                if (count == 0) return "unknown";
                uint rid = unchecked((uint)Marshal.ReadInt32(GetSidSubAuthority(sid, (uint)(count - 1))));
                switch (rid)
                {
                    case 0x0000: return "untrusted";
                    case 0x1000: return "low";
                    case 0x2000: return "medium";
                    case 0x2100: return "medium-plus";
                    case 0x3000: return "high";
                    case 0x4000: return "system";
                    case 0x5000: return "protected";
                    default: return "0x" + rid.ToString("x4", CultureInfo.InvariantCulture);
                }
            }
            finally
            {
                if (buffer != IntPtr.Zero) Marshal.FreeHGlobal(buffer);
                if (token != IntPtr.Zero) CloseHandle(token);
            }
        }

        private static string IntegrityOf(uint pid)
        {
            IntPtr process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
            if (process == IntPtr.Zero) return "unknown";
            try { return IntegrityOfHandle(process); }
            finally { CloseHandle(process); }
        }

        private static string CallerIntegrity()
        {
            return IntegrityOfHandle(GetCurrentProcess());
        }

        private sealed class WindowInfo
        {
            public IntPtr Handle;
            public uint Pid;
            public string Title;
            public string ClassName;
            public int Left, Top, Width, Height;
            public bool TopMost;
            public bool ToolWindow;
            public bool Owned;
            public bool Eligible;
            public long Area { get { return (long)Width * Height; } }
        }

        private static List<WindowInfo> WindowsOf(uint pid)
        {
            List<WindowInfo> found = new List<WindowInfo>();
            EnumWindows(delegate(IntPtr hWnd, IntPtr state)
            {
                uint ownerPid;
                GetWindowThreadProcessId(hWnd, out ownerPid);
                if ((pid != 0 && ownerPid != pid) || !IsWindowVisible(hWnd)) return true;
                if (GetAncestor(hWnd, GA_ROOT) != hWnd) return true;

                long style = GetWindowLongPtr(hWnd, GWL_STYLE).ToInt64();
                if ((style & WS_CHILD) != 0) return true;
                RECT rect;
                if (!GetWindowRect(hWnd, out rect)) return true;
                int width = rect.Right - rect.Left;
                int height = rect.Bottom - rect.Top;
                if (width <= 0 || height <= 0) return true;

                StringBuilder title = new StringBuilder(1024);
                GetWindowText(hWnd, title, title.Capacity);
                StringBuilder cls = new StringBuilder(256);
                GetClassName(hWnd, cls, cls.Capacity);
                long exStyle = GetWindowLongPtr(hWnd, GWL_EXSTYLE).ToInt64();
                WindowInfo info = new WindowInfo();
                info.Handle = hWnd;
                info.Pid = ownerPid;
                info.Title = title.ToString();
                info.ClassName = cls.ToString();
                info.Left = rect.Left;
                info.Top = rect.Top;
                info.Width = width;
                info.Height = height;
                info.TopMost = (exStyle & WS_EX_TOPMOST) != 0;
                info.ToolWindow = (exStyle & WS_EX_TOOLWINDOW) != 0;
                info.Owned = GetWindow(hWnd, GW_OWNER) != IntPtr.Zero;
                // The DSH workbench is a large, unowned, titled top-level BrowserWindow.
                // Ignore small tray/menu helpers and owned transient windows.
                info.Eligible = !info.ToolWindow && !info.Owned && info.Title.Length > 0 && width >= 480 && height >= 360;
                found.Add(info);
                return true;
            }, IntPtr.Zero);
            found.Sort(delegate(WindowInfo a, WindowInfo b) { return b.Area.CompareTo(a.Area); });
            return found;
        }

        private static WindowInfo Pick(List<WindowInfo> windows)
        {
            foreach (WindowInfo info in windows)
            {
                if (info.Eligible) return info;
            }
            return null;
        }

        private static string Escape(string value)
        {
            if (value == null) return string.Empty;
            StringBuilder b = new StringBuilder(value.Length + 8);
            foreach (char c in value)
            {
                switch (c)
                {
                    case '\\': b.Append("\\\\"); break;
                    case '"': b.Append("\\\""); break;
                    case '\r': b.Append("\\r"); break;
                    case '\n': b.Append("\\n"); break;
                    case '\t': b.Append("\\t"); break;
                    default:
                        if (c < 32) b.AppendFormat("\\u{0:x4}", (int)c);
                        else b.Append(c);
                        break;
                }
            }
            return b.ToString();
        }

        private static string WindowJson(WindowInfo w)
        {
            return string.Format(CultureInfo.InvariantCulture,
                "{{\"pid\":{0},\"hwnd\":\"{1}\",\"title\":\"{2}\",\"className\":\"{3}\",\"left\":{4},\"top\":{5},\"width\":{6},\"height\":{7},\"topmost\":{8},\"eligible\":{9}}}",
                w.Pid, w.Handle.ToInt64(), Escape(w.Title), Escape(w.ClassName), w.Left, w.Top, w.Width, w.Height,
                w.TopMost ? "true" : "false", w.Eligible ? "true" : "false");
        }

        private static string FailureJson(string code, string message)
        {
            return "{\"ok\":false,\"code\":\"" + Escape(code) + "\",\"message\":\"" + Escape(message) +
                "\",\"callerIntegrity\":\"" + CallerIntegrity() + "\"}";
        }

        private static RECT WorkArea(IntPtr hWnd)
        {
            IntPtr monitor = MonitorFromWindow(hWnd, MONITOR_DEFAULTTONEAREST);
            if (monitor != IntPtr.Zero)
            {
                MONITORINFO info = new MONITORINFO();
                info.Size = Marshal.SizeOf(typeof(MONITORINFO));
                if (GetMonitorInfo(monitor, ref info)) return info.Work;
            }
            RECT fallback;
            if (SystemParametersInfo(SPI_GETWORKAREA, 0, out fallback, 0)) return fallback;
            throw new InvalidOperationException("The monitor work area is unavailable.");
        }

        /// <summary>
        /// Map an eight-way snap zone to an exact rectangle inside the monitor's work area.
        /// Corners are quarter-screen rectangles; edges are half-screen rectangles.
        /// </summary>
        private static bool ZoneBounds(string zone, RECT work, out RECT target)
        {
            int width = work.Right - work.Left;
            int height = work.Bottom - work.Top;
            int halfWidth = width / 2;
            int halfHeight = height / 2;
            int midX = work.Left + halfWidth;
            int midY = work.Top + halfHeight;
            target = new RECT();

            switch (zone)
            {
                case "top-left":
                    target.Left = work.Left; target.Top = work.Top; target.Right = midX; target.Bottom = midY; return true;
                case "top-right":
                    target.Left = midX; target.Top = work.Top; target.Right = work.Right; target.Bottom = midY; return true;
                case "bottom-left":
                    target.Left = work.Left; target.Top = midY; target.Right = midX; target.Bottom = work.Bottom; return true;
                case "bottom-right":
                    target.Left = midX; target.Top = midY; target.Right = work.Right; target.Bottom = work.Bottom; return true;
                case "left":
                    target.Left = work.Left; target.Top = work.Top; target.Right = midX; target.Bottom = work.Bottom; return true;
                case "right":
                    target.Left = midX; target.Top = work.Top; target.Right = work.Right; target.Bottom = work.Bottom; return true;
                case "top":
                    target.Left = work.Left; target.Top = work.Top; target.Right = work.Right; target.Bottom = midY; return true;
                case "bottom":
                    target.Left = work.Left; target.Top = midY; target.Right = work.Right; target.Bottom = work.Bottom; return true;
                default:
                    return false;
            }
        }

        /// <summary>
        /// DSH enforces a minimum window size. When the requested half-screen size
        /// is smaller than that minimum, keep the requested outer edge anchored
        /// and nudge the window inward far enough to remain inside the work area.
        /// </summary>
        private static void AnchoredPosition(string zone, RECT target, RECT work, int width, int height,
            out int x, out int y)
        {
            switch (zone)
            {
                case "top-left":
                    x = target.Left; y = target.Top; break;
                case "top-right":
                    x = target.Right - width; y = target.Top; break;
                case "bottom-left":
                    x = target.Left; y = target.Bottom - height; break;
                case "bottom-right":
                    x = target.Right - width; y = target.Bottom - height; break;
                case "left":
                    x = target.Left; y = work.Top; break;
                case "right":
                    x = target.Right - width; y = work.Top; break;
                case "top":
                    x = work.Left + (work.Right - work.Left - width) / 2; y = target.Top; break;
                default:
                    x = work.Left + (work.Right - work.Left - width) / 2; y = target.Bottom - height; break;
            }
            int maxX = work.Right - width;
            int maxY = work.Bottom - height;
            if (x < work.Left) x = work.Left;
            if (y < work.Top) y = work.Top;
            if (x > maxX) x = Math.Max(work.Left, maxX);
            if (y > maxY) y = Math.Max(work.Top, maxY);
        }

        private static bool AnchoredToZone(string zone, RECT target, RECT work, WindowInfo current, int tolerance)
        {
            int left = current.Left, top = current.Top;
            int right = current.Left + current.Width, bottom = current.Top + current.Height;
            int targetWidth = target.Right - target.Left;
            int targetHeight = target.Bottom - target.Top;
            bool atLeastTarget = current.Width >= targetWidth - tolerance && current.Height >= targetHeight - tolerance;
            switch (zone)
            {
                case "top-left":
                    return atLeastTarget && Math.Abs(left - target.Left) <= tolerance && Math.Abs(top - target.Top) <= tolerance;
                case "top-right":
                    return atLeastTarget && Math.Abs(right - target.Right) <= tolerance && Math.Abs(top - target.Top) <= tolerance;
                case "bottom-left":
                    return atLeastTarget && Math.Abs(left - target.Left) <= tolerance && Math.Abs(bottom - target.Bottom) <= tolerance;
                case "bottom-right":
                    return atLeastTarget && Math.Abs(right - target.Right) <= tolerance && Math.Abs(bottom - target.Bottom) <= tolerance;
                case "left":
                    return current.Height >= targetHeight - tolerance && Math.Abs(left - target.Left) <= tolerance && Math.Abs(top - work.Top) <= tolerance;
                case "right":
                    return current.Height >= targetHeight - tolerance && Math.Abs(right - target.Right) <= tolerance && Math.Abs(top - work.Top) <= tolerance;
                case "top":
                    return current.Width >= targetWidth - tolerance && current.Height >= targetHeight - tolerance && Math.Abs(top - target.Top) <= tolerance;
                default:
                    return current.Width >= targetWidth - tolerance && current.Height >= targetHeight - tolerance && Math.Abs(bottom - target.Bottom) <= tolerance;
            }
        }

        /// <summary>
        /// Place a default-sized window either at the work-area center or on a
        /// selected boundary. Side anchors center the other axis; corners stay
        /// in their respective corner.
        /// </summary>
        private static bool ResetPosition(string anchor, RECT work, int width, int height, out int x, out int y)
        {
            int workWidth = work.Right - work.Left;
            int workHeight = work.Bottom - work.Top;
            int centerX = work.Left + (workWidth - width) / 2;
            int centerY = work.Top + (workHeight - height) / 2;
            switch (anchor)
            {
                case "center":
                    x = centerX; y = centerY; break;
                case "top-left":
                    x = work.Left; y = work.Top; break;
                case "top-right":
                    x = work.Right - width; y = work.Top; break;
                case "bottom-left":
                    x = work.Left; y = work.Bottom - height; break;
                case "bottom-right":
                    x = work.Right - width; y = work.Bottom - height; break;
                case "left":
                    x = work.Left; y = centerY; break;
                case "right":
                    x = work.Right - width; y = centerY; break;
                case "top":
                    x = centerX; y = work.Top; break;
                case "bottom":
                    x = centerX; y = work.Bottom - height; break;
                default:
                    x = 0; y = 0; return false;
            }
            int maxX = work.Right - width;
            int maxY = work.Bottom - height;
            if (x < work.Left) x = work.Left;
            if (y < work.Top) y = work.Top;
            if (x > maxX) x = Math.Max(work.Left, maxX);
            if (y > maxY) y = Math.Max(work.Top, maxY);
            return true;
        }

        /// <summary>Inspect or change the visible top-level DSH window for one PID.</summary>
        private static string Execute(string action, uint pid, string request)
        {
            List<WindowInfo> windows = WindowsOf(pid);

            if (action == "list")
            {
                StringBuilder list = new StringBuilder();
                for (int i = 0; i < windows.Count; i++)
                {
                    if (i > 0) list.Append(",");
                    list.Append(WindowJson(windows[i]));
                }
                return "{\"ok\":true,\"pid\":" + pid.ToString(CultureInfo.InvariantCulture) + ",\"windows\":[" + list + "]}";
            }

            WindowInfo picked = Pick(windows);
            if (action == "state")
            {
                if (picked == null)
                    return FailureJson("WINDOW_NOT_FOUND", "no visible DSH main window belongs to this process");
                return "{\"ok\":true,\"pinned\":" + (picked.TopMost ? "true" : "false") + ",\"window\":" + WindowJson(picked) + "}";
            }

            if (action == "set")
            {
                if (request != "on" && request != "off")
                    return FailureJson("INVALID_ARGUMENT", "set requires on or off after the pid");
                if (picked == null)
                    return FailureJson("WINDOW_NOT_FOUND", "no visible DSH main window belongs to this process");
                bool requested = request == "on";
                IntPtr after = requested ? HWND_TOPMOST : HWND_NOTOPMOST;
                bool changed = SetWindowPos(picked.Handle, after, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER);
                int error = Marshal.GetLastWin32Error();
                if (!changed || !IsWindow(picked.Handle))
                    return FailureJson("SET_WINDOW_POS_FAILED", "SetWindowPos failed with Win32 error " + error.ToString(CultureInfo.InvariantCulture) + " (caller " + CallerIntegrity() + ", DSH window " + IntegrityOf(picked.Pid) + ")");
                List<WindowInfo> afterWindows = WindowsOf(pid);
                WindowInfo current = null;
                foreach (WindowInfo w in afterWindows)
                {
                    if (w.Handle == picked.Handle) { current = w; break; }
                }
                if (current == null)
                    return FailureJson("WINDOW_NOT_FOUND", "the DSH window disappeared while updating its state");
                if (current.TopMost != requested)
                    return FailureJson("STATE_NOT_APPLIED", "Windows did not apply the requested topmost state");
                return "{\"ok\":true,\"pinned\":" + (current.TopMost ? "true" : "false") + ",\"window\":" + WindowJson(current) + "}";
            }

            if (action == "restore")
            {
                if (picked == null)
                    return FailureJson("WINDOW_NOT_FOUND", "no visible DSH main window belongs to this process");
                string[] parts = request.Split(new char[] { ',' }, StringSplitOptions.None);
                int width, height;
                if (parts.Length != 3 ||
                    !int.TryParse(parts[0], NumberStyles.Integer, CultureInfo.InvariantCulture, out width) ||
                    !int.TryParse(parts[1], NumberStyles.Integer, CultureInfo.InvariantCulture, out height) ||
                    width <= 0 || height <= 0)
                    return FailureJson("INVALID_BOUNDS", "restore requires width,height,anchor with positive width and height");
                string anchor = parts[2];
                RECT work = WorkArea(picked.Handle);
                int workWidth = work.Right - work.Left;
                int workHeight = work.Bottom - work.Top;
                if (width > workWidth) width = workWidth;
                if (height > workHeight) height = workHeight;
                int left, top;
                if (!ResetPosition(anchor, work, width, height, out left, out top))
                    return FailureJson("INVALID_ANCHOR", "unknown restore anchor: " + anchor);

                if (IsZoomed(picked.Handle) || IsIconic(picked.Handle))
                    ShowWindow(picked.Handle, SW_RESTORE);
                bool changed = SetWindowPos(picked.Handle, HWND_NOTOPMOST, left, top, width, height,
                    SWP_NOACTIVATE | SWP_NOOWNERZORDER);
                int error = Marshal.GetLastWin32Error();
                if (!changed || !IsWindow(picked.Handle))
                    return FailureJson("SET_WINDOW_POS_FAILED", "SetWindowPos failed while restoring the default window bounds (Win32 error " + error.ToString(CultureInfo.InvariantCulture) + ")");
                System.Threading.Thread.Sleep(40);
                WindowInfo current = null;
                foreach (WindowInfo w in WindowsOf(pid))
                {
                    if (w.Handle == picked.Handle) { current = w; break; }
                }
                if (current == null)
                    return FailureJson("WINDOW_NOT_FOUND", "the DSH window disappeared while restoring it");
                if (current.TopMost)
                    return FailureJson("STATE_NOT_APPLIED", "Windows did not release the topmost state");
                int tolerance = 2;
                if (Math.Abs(current.Left - left) > tolerance || Math.Abs(current.Top - top) > tolerance ||
                    Math.Abs(current.Width - width) > tolerance || Math.Abs(current.Height - height) > tolerance)
                    return FailureJson("WINDOW_POSITION_MISMATCH", "Windows did not apply the default window bounds");
                return "{\"ok\":true,\"pinned\":false,\"anchor\":\"" + Escape(anchor) + "\",\"window\":" + WindowJson(current) + "}";
            }

            if (action == "snap")
            {
                if (picked == null)
                    return FailureJson("WINDOW_NOT_FOUND", "no visible DSH main window belongs to this process");
                RECT work = WorkArea(picked.Handle);
                RECT target;
                if (!ZoneBounds(request, work, out target))
                    return FailureJson("INVALID_ZONE", "unknown snap zone: " + request);

                // SetWindowPos cannot reposition a maximized or minimized window reliably.
                // Restore first so the requested bounds and topmost style are both applied.
                if (IsZoomed(picked.Handle) || IsIconic(picked.Handle))
                {
                    ShowWindow(picked.Handle, SW_RESTORE);
                }
                bool changed = SetWindowPos(picked.Handle, HWND_TOPMOST, target.Left, target.Top,
                    target.Right - target.Left, target.Bottom - target.Top,
                    SWP_NOACTIVATE | SWP_NOOWNERZORDER);
                int error = Marshal.GetLastWin32Error();
                if (!changed || !IsWindow(picked.Handle))
                    return FailureJson("SET_WINDOW_POS_FAILED", "SetWindowPos failed with Win32 error " + error.ToString(CultureInfo.InvariantCulture) + " (caller " + CallerIntegrity() + ", DSH window " + IntegrityOf(picked.Pid) + ")");

                // Let DWM finish the move before checking the resulting rectangle and style.
                System.Threading.Thread.Sleep(40);
                WindowInfo current = null;
                foreach (WindowInfo w in WindowsOf(pid))
                {
                    if (w.Handle == picked.Handle) { current = w; break; }
                }
                if (current == null)
                    return FailureJson("WINDOW_NOT_FOUND", "the DSH window disappeared while moving it");
                if (!current.TopMost)
                    return FailureJson("STATE_NOT_APPLIED", "Windows did not keep the requested window above other windows");
                int tolerance = 2;
                bool clamped = !AnchoredToZone(request, target, work, current, tolerance);
                if (clamped)
                {
                    // The window manager enforced a minimum width or height. Keep
                    // the requested corner/edge anchored instead of reporting the
                    // unavoidable size difference as a failed move.
                    int x, y;
                    AnchoredPosition(request, target, work, current.Width, current.Height, out x, out y);
                    bool adjusted = SetWindowPos(picked.Handle, HWND_TOPMOST, x, y, current.Width, current.Height,
                        SWP_NOACTIVATE | SWP_NOOWNERZORDER);
                    error = Marshal.GetLastWin32Error();
                    if (!adjusted || !IsWindow(picked.Handle))
                        return FailureJson("SET_WINDOW_POS_FAILED", "SetWindowPos failed while anchoring the resized window (Win32 error " + error.ToString(CultureInfo.InvariantCulture) + ")");
                    System.Threading.Thread.Sleep(40);
                    current = null;
                    foreach (WindowInfo w in WindowsOf(pid))
                    {
                        if (w.Handle == picked.Handle) { current = w; break; }
                    }
                    if (current == null)
                        return FailureJson("WINDOW_NOT_FOUND", "the DSH window disappeared while anchoring it");
                    if (!current.TopMost)
                        return FailureJson("STATE_NOT_APPLIED", "Windows did not keep the requested window above other windows");
                }
                if (!AnchoredToZone(request, target, work, current, tolerance))
                    return FailureJson("WINDOW_POSITION_MISMATCH", "Windows did not apply the requested window position");
                bool sizeClamped = current.Width > (target.Right - target.Left) + tolerance || current.Height > (target.Bottom - target.Top) + tolerance;
                return "{\"ok\":true,\"pinned\":true,\"clamped\":" + (sizeClamped ? "true" : "false") + ",\"window\":" + WindowJson(current) + "}";
            }

            return FailureJson("INVALID_ACTION", "expected state, set, restore, snap, or list");
        }

        private static void EnableDpiAwareness()
        {
            try
            {
                if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return;
            }
            catch (EntryPointNotFoundException) { }
            catch (DllNotFoundException) { }
            try { SetProcessDPIAware(); }
            catch (EntryPointNotFoundException) { }
        }

        private static int Main(string[] args)
        {
            try
            {
                // Window rectangles and mouse positions used by DSH are physical pixels.
                // Per-monitor DPI awareness keeps snapping aligned on scaled displays.
                EnableDpiAwareness();
                if (args.Length < 3 || args[1] != "--pid")
                {
                    Console.WriteLine(FailureJson("INVALID_ARGUMENT", "usage: state|set|restore|snap|list --pid <pid> [on|off|width,height,anchor|<zone>]"));
                    return 2;
                }
                uint pid;
                if (!uint.TryParse(args[2], NumberStyles.None, CultureInfo.InvariantCulture, out pid))
                {
                    Console.WriteLine(FailureJson("INVALID_PID", "pid must be a non-negative integer"));
                    return 2;
                }
                if (pid == 0 && args[0] != "list")
                {
                    Console.WriteLine(FailureJson("INVALID_PID", "pid 0 is only valid for list"));
                    return 2;
                }
                string action = args[0];
                string value = args.Length >= 4 ? args[3] : "";

                if (action == "set")
                {
                    if (value != "on" && value != "off")
                    {
                        Console.WriteLine(FailureJson("INVALID_ARGUMENT", "set requires on or off after the pid"));
                        return 2;
                    }
                    string result = Execute(action, pid, value);
                    Console.WriteLine(result);
                    return result.IndexOf("\"ok\":true", StringComparison.Ordinal) >= 0 ? 0 : 2;
                }

                if (action == "state")
                {
                    string result = Execute(action, pid, value);
                    Console.WriteLine(result);
                    return result.IndexOf("\"ok\":true", StringComparison.Ordinal) >= 0 ? 0 : 2;
                }
                if (action == "snap")
                {
                    string result = Execute(action, pid, value);
                    Console.WriteLine(result);
                    return result.IndexOf("\"ok\":true", StringComparison.Ordinal) >= 0 ? 0 : 2;
                }
                if (action == "restore")
                {
                    string result = Execute(action, pid, value);
                    Console.WriteLine(result);
                    return result.IndexOf("\"ok\":true", StringComparison.Ordinal) >= 0 ? 0 : 2;
                }
                if (action == "list")
                {
                    Console.WriteLine(Execute(action, pid, value));
                    return 0;
                }

                Console.WriteLine(FailureJson("INVALID_ACTION", "expected state, set, restore, snap, or list"));
                return 2;
            }
            catch (Exception error)
            {
                Console.WriteLine(FailureJson("HELPER_EXCEPTION", error.Message));
                return 2;
            }
        }
    }
}
