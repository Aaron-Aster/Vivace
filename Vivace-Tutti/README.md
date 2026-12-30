# Vivace Tutti · 插件底座

Vivace 功能插件共用的底层兼容底座：把 DSH 官方的宿主接口和界面接口转接成一套稳定的 `vivace` API，功能插件只调用底座，不再各自直接接触 DSH。

- 适用 DSH：`0.4.0-rc.2`（`engines.dsh` 为 `^0.4.0-rc.1`，已实测 `0.4.0-rc.1` 与 `0.4.0-rc.2`；**只有底座声明 DSH 版本**，DSH 升级后先复测并修底座）
- 底座 API：`v1`（当前底座版本 `0.2.1`）
- 类型：后台 + 客户端底座（本身不新增可见面板按钮）
- 数据：底座负责**会话数据包**的目录与清理（默认 `DSH_HOME\vivace-session-data\sessions\<会话ID>\`；可在 `DSH_HOME\vivace-tutti\config.json` 用 `{ "sessionDataRoot": "绝对路径" }` 自定义数据根）。Prelude 的每个会话卡片存进对应会话包的 `plugins\vivace-prelude\state.json`（旧的 `vivace-prelude\state.json` 只剩全局偏好并会无损迁移）；Coda 的回收站/待删除仍在 `DSH_HOME\vivace-coda\`，彻底删除时同时清掉对应会话包。会话、工作区等仍以 DSH 官方数据为唯一数据源
- 必须先装它，再装功能插件：`Vivace-Prelude`、`Vivace-Coda`

## 它解决什么问题

以前每个 Vivace 插件都直接跟 DSH 官方接口打交道。DSH 一升级，几个插件各自坏一遍、各自修一遍。现在把“跟官方打交道”的活集中到底座：

- **宿主端**：统一注册 RPC 路由与系统提示段，统一读实时会话和持久化会话信息，统一调用压缩、操作工作区、监听生命周期事件，统一给插件数据目录和日志出口。
- **客户端**：统一注册界面插槽、样式、会话右键菜单动作，统一 RPC、语言、当前选中会话和会话列表刷新。
- **降级**：官方某个能力不在时，底座在能力清单里报“不可用”，相关调用给出统一错误或无害空操作；功能插件安静隐藏/停用对应入口，不弹窗、不崩 DSH。

它**不是**万能框架：只包 Prelude 和 Coda 真实用到的能力；DSH 如果改了接口形状，改底座一处；如果改了语义（比如压缩时机、工作区模型），底座要明确决定怎么翻译，翻译不了的仍需要功能插件配合降级。

## 怎么装、怎么开

1. 在 DSH 的插件页选择「添加插件 / Add plugin」，先选 `E:\Vivace\Vivace-Tutti` 文件夹安装并启用。
2. 再安装（或重新启用）`Vivace-Prelude`、`Vivace-Coda`、`Vivace-Solo`。它们依赖底座的 `0.2.x`。
3. 底座装好后不会在输入框或侧栏多出按钮；真正的入口仍是 Prelude 的 **注入** 按钮和 Coda 的 **删除会话…** / **设置 → 会话回收站**。

> 换电脑：先拷整个 `Vivace` 文件夹；按「Tutti → 功能插件」顺序安装。底座没装时，功能插件会停在等待底座的安静状态。

## 会话数据包（0.2.0 新增）

- **默认结构**：`<数据根>\sessions\<根会话ID>\` 下有 `manifest.json`、各插件的 `plugins\<插件名>\`、`tmp\`、`cache\`；`subagent` / `side` 子会话的数据包嵌在父会话的 `children\<子会话ID>\` 下。普通分叉（fork / rewind）作为独立顶层会话包，不进入父会话删除树。
- **自定义数据根**：在 `DSH_HOME\vivace-tutti\config.json` 写 `{ "sessionDataRoot": "D:\\VivaceData" }`（相对路径按 `DSH_HOME` 解析），重载底座后生效；默认是 `DSH_HOME\vivace-session-data`。
- **删除归属**：`sessions.tree(rootId)` 按 DSH 官方规则返回根会话 + `subagent`/`side` 后代，并单独列出普通分叉。Coda 删除时按这棵树整体搬进回收站/恢复；**彻底删除**时调用 `files.runCleanup(members)`、删除回收站日志并移除根会话数据包。工作区文件永远不会被底座或 Coda 删除。
- **未做/边界**：共享附件仓库（截图、上传附件）仍由 DSH 官方管理、不在会话包里，第一版不物理删除；小鲸鱼和费用计量器暂未接入清理钩子；Coda 的会话数据包在回收站期间保留在原数据根，彻底删除时才移除（日志本身仍会进回收站）。

## 怎么试（验收清单）

1. 打开 DSH 插件页：能看到 **Vivace Tutti · 插件底座**，标题、简介、图标正常，启用状态为已启用；`Vivace Prelude · 轻量注入面板` 和 `Vivace Coda · 会话回收站` 也都在。
2. 刷新页面（F5）后，输入框旁仍有 **注入**，点开 Prelude 窗口，卡片、预览、保留轮数都正常；侧栏会话右键菜单底部仍有红色 **删除会话…**，设置里仍有 **会话回收站**。
3. **底座停用试验**（建议做一次）：在插件页把 Vivace Tutti 关掉，再刷新页面。预期是 Prelude 的「注入」和 Coda 的菜单/设置入口安静消失，DSH 其余功能正常、不弹错误框、不转圈卡死；重新启用底座并刷新后，两个入口恢复，原有数据还在。
4. 若某次 DSH 更新后入口不再出现，先看插件页底座是否报版本不兼容；改底座适配后再复测功能插件，别先改功能插件里的官方调用。

## 怎么关、怎么卸

- **临时停用**：在插件页关掉底座即可；依赖它的功能插件会一起停用各自的入口，数据文件不动。
- **只停某一个功能插件**：直接关 Prelude 或 Coda，不影响另一个，也不影响底座。
- **卸载**：先卸功能插件，最后卸底座；底座没有自己的业务数据目录需要清理。功能插件各自的数据目录（`vivace-prelude`、`vivace-coda`）不会随卸载自动删除，确实不要了再手动删。

## 给以后写插件的人

**开工前必读 [`CALLING-RULES.md`](./CALLING-RULES.md)**：里面写了 `package.json` 模板、宿主/客户端 API v1 速查、允许与禁止的写法、自检清单。简单说：

- 功能插件 `inject = ['vivace']`，`apply` 开头 `const vivace = ctx.get('vivace'); if (!vivace) return`。
- 功能插件不写 `engines.dsh`，不直接调用 `ctx.connection` / `ctx.sessions` / `ctx.slots` 等官方接口，不 import `@deepseek-ai/*`。
- 业务注册都包在 `ctx.effect(...)` 里并返回清理函数。

## 给维护者

- `index.js`：宿主底座，提供 `vivace` 服务（路由、系统提示段、会话快照/消息详情、持久化会话位置、压缩、工作区、生命周期事件、日志、数据根目录）；0.2.0 新增 `sessions.meta/tree`、`paths.sessionDataRoot` 以及 `files.root/sessionDir/pluginDir/tmpDir/cacheDir/rootBundleDir/removeSessionBundle/onCleanup/runCleanup`。
- `client.js`：浏览器底座，提供 `vivace` 服务（界面插槽映射、样式、RPC、语言、当前选中会话、会话列表刷新、会话右键菜单动作）；另外补回桌面端全屏时被官方 preload 隐藏的「应用 / 编辑」标题栏菜单，保证全屏下仍可打开这两个菜单。0.2.1 新增会话列表看门狗：如果侧栏第一轮 `session.list` 拉取失败或卡住（公共列表状态停在 `pending`），约 5 秒时自动重新拉取一次；再过约 7 秒仍未 ready，就在 2 分钟限频保护下自动重载一次窗口（等同替你按 Ctrl+R），列表就绪后自动解除。
- `lib/core.js`：不依赖 DSH/Node 的纯函数（信封校验、消息详情、压缩结果归一化与错误分类等）。
- `locale/zh.json`、`locale/en.json`、`icon.svg`：插件页显示信息与图标（三连音符/共享符杠，代表多个声部共用一套节拍）。
- 自检（在 `E:\Vivace\Vivace-Tutti` 下，用 DSH 自带 Node 或系统 Node）：
  - `node --check index.js && node --check lib/core.js && node --check client.js`
  - `node tests/core.test.mjs`：底座纯函数 + 假宿主适配测试（9 项）
  - `node tests/files.test.mjs`：会话数据根配置、会话树（子代理/旁支/分叉）、嵌套数据包、清理钩子与安全路径测试（1 项）
  - `node tests/client.test.mjs`：假客户端底座 + Prelude/Coda 客户端接线测试（8 项，含会话列表卡住重试与限频重载）
  - `node tests/rules.test.mjs`：静态扫描三个功能插件（Prelude / Coda / Solo），确认不再直接碰 DSH、manifest 依赖正确
  - 功能插件回归：`Vivace-Prelude\tests\core.test.mjs`（23 项）、`Vivace-Prelude\tests\host.test.mjs`（3 项，含旧单文件状态迁移到会话包）与 `Vivace-Coda\tests\core.test.mjs`（20 项）、`Vivace-Coda\tests\host.test.mjs`（13 项，含子代理/旁支级联删除、分叉保留、整树恢复与彻底删除清理会话包）；`Vivace-Solo\tests\client.test.mjs`（3 项）。
- 版本规则：`API_VERSION = 1`。DSH 接口改名、字段形状变化、版本范围更新都在底座里修，不升 `API_VERSION`；只有底座对外 API 真的断代才升主版本并同步改 `CALLING-RULES.md`。
- DSH 升级后：先更新这里的 `engines.dsh`（在 `package.json` 和本 README 的适用版本），跑底座测试和各功能插件实机验证，再继续开发新插件。

## 本机实测记录

> 2026-12-28：底座 `0.1.0` 已安装并激活于 desktop 配置档，DSH `0.4.0-rc.1`；离线自检：底座宿主/纯函数 9 项、客户端接线 6 项、静态接入规则 3 项，Prelude core 23 项 + host 2 项，Coda core 20 项 + host 12 项全部通过。
>
> 实时主机与客户端验证（通过 DSH 的实时插槽/插件状态查询，无需点击界面）：临时改动 Prelude 工具栏序号 40→41、Coda 设置页序号 900→901 后，实时页面立即跟着变化，改回后也恢复，证明当前页面运行的确实是迁移到 `vivace` 服务的新版宿主与客户端代码。停用底座时：插件管理器返回 `vivace-prelude` / `vivace-coda` 均为 `pending (waiting for service: vivace)`且 DSH 无报错；实时页面里 Prelude 的“注入”按钮、Coda 的设置页、Coda 的回收站图标和两个浮层同时消失，其他插件（含费用计量器）保持不变；重新启用后三者全部自动恢复，本会话的 Prelude 注入段也恢复。
>
> 真人点击验收（2026-12-28，Aaron 让出电脑后执行）：在新建的两轮测试会话里，Prelude 面板正常打开并显示「将压缩较早的 5 条消息，保留最近 1 轮（2 条）」；点「压缩历史」出现已安排提示，发送第三条消息后真实完成压缩，面板显示“已压缩：较早的 5 条消息已替换为摘要（摘要约 1471 字）”，会话日志确认 `compaction/start → compaction/summary → user/message replace 9..17 → compaction/end`，「查看当前预览」显示摘要与保留的最新一轮。Coda 的会话右键菜单底部出现红色「删除会话…」，确认框正常；对测试会话删除时提示“会话仍在使用：已先归档并挂起删除”，设置页出现待删除条目并点「取消挂起」成功恢复，挂起列表清空。实测中发现并修复 Prelude 首次打开面板时预览沿用默认 2 轮、要等 3 秒轮询才更新的问题（现在等状态恢复保存的轮数后再请求首次预览）。
>
> 仍未在界面上点到实际执行的：Coda 对“冷会话”整目录搬进回收站后的恢复/彻底删除/清空（需要等测试会话在重启 DSH 后变成冷会话）；这部分目前由 `Vivace-Coda/tests/host.test.mjs` 用真实底座 + 假宿主覆盖。

> 2026-12-29（DSH `0.4.0-rc.2`）：升级后复测 Vivace 三插件 `active`、实时客户端槽位正常、离线测试全部通过（底座 core 9 / client 6 / rules 3，Prelude core 23 / host 2，Coda core 20 / host 12，Solo client 3）；底座 `engines.dsh` 的 `^0.4.0-rc.1` 范围覆盖 rc.2，无需改代码。另新增 `Vivace-Solo` 收编旧 `dsh-fullscreen`，实时客户端的 `shell.overlay` 已出现 `vivace-solo`（order 95），旧 `dsh-fullscreen` 已从 desktop 配置档移除；费用计量器只需把 `0.4.0-rc.2` 加入版本声明后重新组装即恢复 `active`，界面与账本刷新正常。

> 2026-12-29（Solo 反馈修正）：全屏时退出按钮从原生标题栏空带移到 DSH 顶栏图标行，和会话列表 / 更多 / 右侧栏图标同高对齐；底座补回桌面端全屏时被 `html[data-fullscreen]` 隐藏的「应用 / 编辑」标题栏菜单。实时全屏已确认两个菜单重新出现、退出按钮与顶栏对齐；底座客户端测试新增检查该全屏 CSS 规则。

> 2026-12-29（会话数据包第一版）：Tutti `0.2.0` / Prelude `0.4.0` / Coda `0.3.0` / Solo `0.1.1` 已重新组装启用。实机验证：旧 Prelude 单文件中的 8 个会话状态全部迁入 `<DSH_HOME>\vivace-session-data\sessions\<会话ID>\plugins\vivace-prelude\state.json`，逐会话卡片与旧备份一致，旧 `state.json` 只保留全局偏好（`keepTurns=1`）；新建测试会话的卡片写入它自己的数据包并带 `manifest.json`；Coda 设置页仍显示原有 1 条回收站记录，5 条旧待删除记录未动；热会话删除→归档挂起→取消挂起正常。冷会话整树进回收站、恢复、彻底删除清会话包由 `Vivace-Coda\tests\host.test.mjs`（真实底座 + 假宿主）覆盖，本次未在界面点到冷会话流程。改造前备份在 `C:\Users\aaron\.dsh\backups\vivace-session-data-20261229-221654`。

> 2026-12-30（会话列表看门狗，Tutti `0.2.1` / Coda `0.3.1`）：针对 12-30 16:09 重启后“工作区还在、侧栏旧会话全消失、Ctrl+R 才回来”，底座客户端新增会话列表看门狗——公共列表状态停在 `pending` 超过约 5 秒时自动 `sessions.refresh()` 重试一次，再过约 7 秒仍未 ready 则在 2 分钟限频保护下自动重载窗口一次（撤销时清理定时器）。客户端测试新增 2 项（共 8 项），验证卡住后重试成功即撤防，以及重试仍失败时限频重载一次；Coda 启动对账/待删除收尾延后 4 秒避开首屏列表拉取，宿主测试 13 项通过。实机已重新启用，四插件 active；重载前备份 `pending.json`（3 条）并临时清空，Coda 启动宽限期后回收站仍为 5 条，随后原样还原 3 条挂起记录。备份在 `C:\Users\aaron\.dsh\backups\vivace-hardening-20261230-193952`。

> 2026-12-30 19:47（重启实测验收）：Aaron 正常重启 DSH 后界面正常、旧会话都在，未再需要手动 Ctrl+R。新版进程于 19:47:04 启动；启动收尾把已过 4 秒宽限期的挂起项（含“重启后会话丢失的原因”“Acceptance Test 1”）正常移入回收站（均可在 Coda 恢复），“一堆奇诡的需求”仍留在待删除；回收站现 7 条。Tutti `0.2.1`、Prelude `0.4.0`、Coda `0.3.1`、Solo `0.1.1` 全部验收通过。
