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
        private static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);
        private static readonly IntPtr HWND_NOTOPMOST = new IntPtr(-2);

        [StructLayout(LayoutKind.Sequential)]
        private struct RECT { public int Left, Top, Right, Bottom; }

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

            return FailureJson("INVALID_ACTION", "expected state, set, or list");
        }

        private static int Main(string[] args)
        {
            try
            {
                if (args.Length < 3 || args[1] != "--pid")
                {
                    Console.WriteLine(FailureJson("INVALID_ARGUMENT", "usage: state|set|list --pid <pid> [on|off]"));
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
                if (action == "list")
                {
                    Console.WriteLine(Execute(action, pid, value));
                    return 0;
                }

                Console.WriteLine(FailureJson("INVALID_ACTION", "expected state, set, or list"));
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
