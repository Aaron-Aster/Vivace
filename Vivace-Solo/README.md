# Vivace Solo · 全屏模式

给 DSH 窗口加一个简单的系统全屏开关：按 **F11** 或 **Ctrl+Shift+F** 进入/退出全屏；全屏时右上角顶栏会多出一个小退出按钮（和 DSH 原有的顶栏图标排在同一行），也可以点它退出。中文显示名直接写能力「全屏模式」；英文名 Solo 取音乐里的“独奏”。

- 依赖底座：`Vivace Tutti 0.2.x`（npm 包 `dsh-vivace-tutti`，`peerDependencies` 为 `dsh-vivace-tutti ^0.2.0`；**必须先安装并启用 `Vivace-Tutti`**）
- 版本：`0.1.2`（0.1.2 仅把中文显示名改为「全屏模式」，功能不变；0.1.1 把底座依赖范围跟随到 `dsh-vivace-tutti ^0.2.0`；0.1.0 从旧的 `dsh-fullscreen` 收编而来，改接底座、补全显示信息和退出按钮，并修正退出按钮对齐顶栏、全屏保留「应用 / 编辑」菜单）
- 类型：界面（纯客户端功能，宿主端只占一行以显示在插件页）
- 入口：快捷键 F11 / Ctrl+Shift+F；全屏时右上角退出按钮
- 数据：不保存任何文件

## 它做什么、不做什么

- **做**：让整个 DSH 窗口进入操作系统级全屏（标题栏、窗口边框收起），再按一次恢复；全屏时提供一个明显的退出按钮，按 Esc 也能退出。
- **不做**：它不是“专注模式”，**不会隐藏 DSH 的侧栏、顶栏或对话内容**；也不修改会话、文件或工作区。全屏与否只影响窗口显示。

## 怎么开

1. 先在 DSH 插件页安装并启用 `Vivace-Tutti` 底座。
2. 再安装（或重新启用）本插件 `Vivace-Solo`，不需要填配置。
3. 如果插件页里还留着旧的 `dsh-fullscreen`，请把它禁用或移除——两个都开着会让 F11 被触发两次，等于没切。本机已经用 `Vivace-Solo` 替换旧插件。
4. 随便在哪个会话里按 **F11** 或 **Ctrl+Shift+F**，窗口就会进入全屏；再按一次恢复。

## 怎么试（验收清单）

- 按 **F11**：DSH 窗口进入全屏，标题栏和系统窗口边框消失；左上角 **应用 / 编辑** 两个菜单仍然可用，右上角顶栏多出一个四角方框 `⛶` 退出按钮，和旁边的会话列表 / 更多 / 右侧栏图标对齐，鼠标移上去会变清楚。
- 再按 **F11** 或 **Ctrl+Shift+F**：退出全屏，按钮自动消失，窗口恢复原样。
- 全屏时点右上角的 `⛶` 按钮：退回窗口模式。
- 全屏时按 **Esc**：浏览器自身退出全屏，按钮也跟着消失。
- 全屏状态下切换会话、打开面板：功能照常，退出全屏后布局不变。
- 把底座 `Vivace-Tutti` 停用并刷新页面：本插件的按钮和快捷键都安静消失；恢复底座后再次可用（与 Prelude / Coda 的底座降级行为一致）。

## 怎么关、怎么卸

- 在插件页关掉 **Vivace Solo**：快捷键监听和全屏按钮立即移除，窗口保持当前状态。
- 卸载：在插件页移除本插件即可；它没有自己的数据目录。

## 给维护者

- 接入规范见 `../Vivace-Tutti/CALLING-RULES.md`。客户端 `inject = ['vivace']`，`apply` 里通过 `ctx.get('vivace')` 取底座服务；不直接碰 DSH 的 `slots` / `connection` / `locale` 等官方服务。
- 用到底座的三项能力：`vivace.ui.registerSlot('overlay', ...)` 注册全屏退出按钮、`vivace.ui.registerStyle(CSS)` 注册样式、`vivace.locale.active()` 读取中英文提示；快捷键和 `fullscreenchange` 监听通过 `ctx.effect` 注册并清理。
- 全屏切换使用浏览器标准 Fullscreen API：`document.documentElement.requestFullscreen()` / `document.exitFullscreen()`；Electron 下等价于窗口系统全屏，不依赖主进程权限。
- 自检：在本目录运行 `node --check index.js && node --check client.js`、`node tests/client.test.mjs`；再到 `..\Vivace-Tutti` 运行 `node tests/rules.test.mjs`（已把本插件列入静态检查名单）。
- 旧插件 `dsh-fullscreen` 的源码仍在 `E:\deepseek\DSH插件\dsh-fullscreen` 作为历史留存，不再随 desktop 配置档启用。
