# DSH 标题栏图钉（dsh-titlebar-pin）

在 DSH Desktop 的 Windows 标题栏里，紧挨着**最小化 / 最大化 / 关闭**按钮的左侧加一个图钉。它的作用和微信聊天窗口的“置顶”一样：点亮后 DSH 始终显示在普通窗口前面，再点一下取消。

![深色标题栏：图钉紧挨原生窗口按钮](assets/titlebar-pin.png)

## 特点

- **原生标题栏布局**：图钉与最小化、最大化、关闭按钮并排，不是悬浮在内容区上的大按钮。
- **只有图钉图标**：不显示文字，不占用侧边栏或对话区域；悬停有提示，读屏有状态标签。
- **状态一眼可见**：置顶时图钉填充为白色，取消置顶时恢复无填充的描边样式。
- **真实置顶状态**：通过 Windows `SetWindowPos` 设置 `HWND_TOPMOST`，修改后再读取窗口样式确认；失败会回滚显示并说明原因。
- **只控制 DSH 自己**：只操作本 DSH 实例的主窗口，不修改 DSH 安装包，不改变其它应用。
- **离线、无需管理员权限**：原生辅助程序由 Windows 自带的 .NET Framework C# 编译器从附带的开放源代码在本机生成。

## 安装

### 从插件市场安装（收录后）

收录后，可在 DSH Desktop 打开 **插件市场**，搜索本插件并安装。当前收录进度见本仓库的 Pull requests。

### 直接从 GitHub 安装 / 本地试用

克隆或下载本仓库，然后在 DSH 的 **插件 / Plugins** 页面选择添加插件并选中仓库目录。刷新 DSH 或重新启用插件后，右上角窗口按钮旁就会出现图钉。

首次使用时会自动准备原生辅助程序，不需要另开终端。若自动准备失败，可以在普通 PowerShell 窗口运行一次：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-helper.ps1
```

脚本不需要管理员权限，只写入当前用户的 `%LOCALAPPDATA%\DSHAlwaysOnTop`。准备完成后再次点击图钉即可。

环境要求：Windows 10/11 x64，DSH Desktop 0.3.0-rc.5 已验证；需要系统自带的 Windows PowerShell 和 .NET Framework 4.x。DSH 网页版在别的浏览器中打开时不会出现图钉。

## 使用

1. 将鼠标移到 DSH 右上角，最小化按钮左边就是图钉。
2. 点击一次开启置顶，图钉变成白色实心；用别的普通窗口遮挡 DSH 来验证它仍在最前。
3. 再点击一次取消置顶，图钉恢复描边，窗口回到普通层叠顺序。
4. 进入全屏时图钉与原生窗口按钮一起隐藏；置顶状态不跨 DSH 重启保留。

## 安装后会发生什么

| 部分 | 作用 |
| --- | --- |
| `client/client.js` | 标题栏图钉、多语言文案和可访问性状态 |
| `lib/index.js` | DSH Host 插件：提供同源认证的 `POST /api/always-on-top`，只接受读取状态和设置置顶两个动作 |
| `src/native/AlwaysOnTopHelper.cs` | 零第三方依赖的 Win32 辅助程序源码：找到当前 DSH 主窗口，读写其 `WS_EX_TOPMOST` |
| `scripts/install-helper.ps1` | 首次使用时在 `%LOCALAPPDATA%\DSHAlwaysOnTop` 编译辅助程序的脚本 |
| `cordis.patch.yml` | 把 Host 与客户端注册进 DSH 的 bundle patch |

辅助程序只在本机通过 JSON 标准输入输出与 Host 通信，不联网。完整行为、隐私说明和排查方式见 [中文详情](docs/DETAIL.md) / [English details](docs/DETAIL.en.md)。

## 已知限制

- Windows 桌面的 DSH 才有标题栏按钮；全屏时图钉与原生按钮一起隐藏。
- 置顶状态不会跨 DSH 进程重启保存。
- 其它置顶窗口、系统安全界面和独占全屏程序仍可能盖住 DSH。
- 辅助程序缺失、无法运行或系统拒绝修改窗口时，图钉显示错误并不假装成功；悬停可看原因。

## 开发与验证

插件运行代码是原生 ESM / 浏览器 JavaScript 和单个 C# 文件，没有第三方运行依赖。

```powershell
# 校验 JSON、bundle 引用的文件与图标
& $env:DSH_NODE_EXECUTABLE scripts\validate-assets.cjs
```

```powershell
# 重新编译并安装到当前用户（修改 C# 后）
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-helper.ps1

# 可选：直接自检 Win32 辅助程序（<pid> 换成拥有 DSH 主窗口的进程 PID）
$helper = Join-Path $env:LOCALAPPDATA 'DSHAlwaysOnTop\always-on-top-helper.exe'
& $helper state --pid <pid>
& $helper set --pid <pid> on
& $helper set --pid <pid> off
```

## 许可证

[MIT](LICENSE)
