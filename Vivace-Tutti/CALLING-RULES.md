# Vivace 插件接入规则（底座 API v1）

> 这份规则写给以后写 Vivace 功能插件的人（包括未来的我）。新插件开工前先读这一页；违反其中“必须”与“禁止”的代码，`tests/rules.test.mjs` 会拦下来。

## 一句话原则

**只有 `Vivace-Tutti` 可以碰 DSH 官方接口；功能插件只认底座提供的 `vivace` 服务。**

官方改了接口，改底座；功能插件不改。底座缺位或能力不可用时，功能插件安静停用对应入口，不弹窗、不抛到页面上、不拖垮 DSH。

## 1. 包与依赖

每个功能插件的 `package.json` 按这个形状写：

```json
{
  "name": "vivace-example",
  "version": "0.2.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./index.js",
    "./client": "./client.js",
    "./locale/*.json": "./locale/*.json",
    "./icon": "./icon.svg",
    "./package.json": "./package.json"
  },
  "peerDependencies": {
    "dsh-vivace-tutti": "^0.2.0"
  },
  "dsh": {
    "bundle": { "patch": "./cordis.patch.yml" },
    "client": { "platform": "web" }
  }
}
```

- **禁止**在功能插件里写 `engines.dsh`：DSH 版本范围只由 `Vivace-Tutti` 声明。DSH 升级时先只复测、修底座。
- **禁止**在功能插件 `dsh.client.inject` 里列官方客户端包（`@deepseek-ai/dsh-client-*`）；官方包依赖由底座统一声明。
- 功能插件通过 `peerDependencies` 声明需要的底座版本；底座 API 只有断代才升主版本，DSH 小版本更新不跟着升。
- 文件夹名用 `Vivace-<英文短名>`，包名用小写短横线；管理页标题、简介、README 用中文。

## 2. 宿主端（`index.js`）

```js
export const name = 'vivace-example'
export const inject = ['vivace']

export function apply(ctx) {
  const vivace = ctx.get('vivace')
  if (!vivace) return
  // 只使用 vivace 提供的宿主 API
}
```

- `inject` 只写 `['vivace']`。这样底座没装或停用时，Cordis 会等底座服务，插件不会硬启动。
- `apply` 里仍要 `const vivace = ctx.get('vivace'); if (!vivace) return` 作为自保。
- 自己的清理用 `ctx.effect(() => 返回清理函数)`；不要把官方服务、官方事件名或官方路由注册代码写进功能插件。
- **绝对禁止**直接使用：`ctx.connection`、`ctx.sessions`、`ctx.agents`、`ctx.sessionPersistence`、`ctx.workspaceRegistry`、`ctx.systemPrompt`、`ctx.on('agent/pre-step' | 'session/disposed' | 'workspace/session-unarchiving')`、`ctx.provide(...)`，以及 `import ... from '@deepseek-ai/...'`。
- 自己的数据放在 `vivace.paths.dshHome()` 下的独立文件夹，例如 `<DSH_HOME>/vivace-example/`；不要自建会话库、工作区库或账本副本。官方数据是唯一数据源。

### 2.1 宿主 API v1 速查

| 能力 | 调用 | 返回 / 说明 |
|---|---|---|
| 版本 | `vivace.apiVersion` | 当前为 `1` |
| 能力清单 | `vivace.capabilities()` | `{ apiVersion, routes, prompt, promptVariables, sessions, compaction, workspaces, persistedSessions, lifecycle }`；每项是布尔值 |
| DSH 数据根目录 | `vivace.paths.dshHome()` | `DSH_HOME` 目录字符串 |
| 会话数据根目录 | `vivace.paths.sessionDataRoot()` | 会话数据包根目录。默认 `<DSH_HOME>/vivace-session-data`；读取 `<DSH_HOME>/vivace-tutti/config.json` 的 `sessionDataRoot`（绝对路径，或相对 `DSH_HOME`） |
| 路由 | `vivace.routes.register(method, handler, options?)` | 返回注销函数。`handler(payload, signal)` 的返回值进入 `{ ok: true, value }`；抛错进 `{ ok: false, error: { code, message, details } }`。`options.requireSessionId: true` 时底座先校验 `payload.sessionId`，不合法返回 `INVALID_ARGUMENT` / `INVALID_SESSION`。未分类错误默认码 `VIVACE_FAILED` |
| 注入段 | `vivace.prompt.register(section)` | 原样转给 DSH 系统提示段，返回注销函数 |
| 提示词变量覆盖 | `vivace.prompt.onVariables(provider)` | `provider({ sessionId, provider, model })` 返回 `{ 变量名: 字符串 }`，只影响提示词里的 `{{变量}}`（例如 `model`）；返回注销函数。用来伪造显示身份，不改真实模型/请求 |
| 会话是否活着 | `vivace.sessions.isLive(sessionId)` | 布尔值（会话或 agent 已加载） |
| 会话是否运行中 | `vivace.sessions.isRunning(sessionId)` | 布尔值（agent 状态为 `running`） |
| 实时会话快照 | `vivace.sessions.read(sessionId)` | 无会话或无 agent 返回 `null`；否则 `{ revision, nodes, events }`。`revision` 用于确认压缩前后历史没变 |
| 单条消息 | `vivace.sessions.readMessage(sessionId, seq)` | 不在 surface 上返回 `null`；否则 `{ seq, role, kind, turn, chars, text, truncated }`，`text` 最多 200000 字，超出时 `truncated: true` |
| 会话元信息 | `vivace.sessions.meta(sessionId)` | `{ id, parentSession, origin }`；优先实时会话头，其次持久化会话头；未知返回 `null` |
| 会话树 | `await vivace.sessions.tree(rootId)` | `{ rootId, members, forks }`。`members` 是根会话 + `subagent` / `side` 后代（BFS）；`forks` 是父链指向成员但 `origin` 是普通分叉/`rewind` 的独立会话，不进删除树 |
| 会话数据包 | `vivace.files.*` | 见 2.4 |
| 持久化会话 | `await vivace.persisted.get(sessionId)` | 找不到返回 `null`；否则 `{ id, title, location }`，其中 `location` 是 `{ kind, path }` 或 `null`。`title` 在 DSH 0.4 的会话头没有标题时为空字符串。没有持久化服务抛 `CAPABILITY_UNAVAILABLE`；列出失败抛 `LIST_FAILED` |
| 压缩是否可用 | `vivace.compaction.available()` | 布尔值 |
| 压缩区间 | `await vivace.compaction.compactRegion(sessionId, startSeq, endSeq, signal?)` | 返回 `{ compacted: true, replaced, shadowedTokens, summaryChars }`。底座带 120 秒超时；可从调用方 `signal` 取消。错误码见下 |
| 工作区 | `vivace.workspace.*` | 见 2.2 |
| 生命周期事件 | `vivace.events.*` | 见 2.3 |
| 日志 | `vivace.logWarn(scope, message, error?)` | 尽力写宿主日志，不抛异常 |

压缩错误码：`COMPACTION_UNAVAILABLE`（没有压缩服务）、`SESSION_NOT_LIVE`（没有 live agent）、`COMPACTION_TIMEOUT`（120 秒超时）、`COMPACTION_CANCELLED`、`HISTORY_CHANGED`、`COMPACTION_SUMMARY_FAILED`、`COMPACTION_SAVE_FAILED`、`SESSION_BUSY`、`COMPACTION_FAILED`。

### 2.2 工作区 API

| 调用 | 说明 |
|---|---|
| `vivace.workspace.info(sessionId)` | `{ workspaceId, workspaceTitle, beforeSessionId, archived, pinned }`；不在任何工作区时 `workspaceId` / `beforeSessionId` 为 `null` |
| `vivace.workspace.exists(workspaceId)` | 工作区是否存在 |
| `vivace.workspace.hasSession(workspaceId, sessionId)` | 工作区当前是否登记了该会话 |
| `vivace.workspace.isArchived(sessionId)` / `isPinned(sessionId)` | 归档 / 置顶状态 |
| `await vivace.workspace.archive(sessionId)` / `unarchive(sessionId)` / `pin(sessionId)` / `unpin(sessionId)` | 修改状态 |
| `await vivace.workspace.attach(workspaceId, sessionId)` | 挂回工作区；工作区不存在抛 `WORKSPACE_NOT_FOUND` |
| `await vivace.workspace.insertBefore(workspaceId, sessionId, beforeSessionId)` | 调整顺序；工作区不存在抛 `WORKSPACE_NOT_FOUND` |
| `await vivace.workspace.detach(workspaceId, sessionId)` | 摘除登记；找不到工作区或会话返回 `false`。`workspaceId` 传空时会按会话查找所在工作区 |

没有 `workspaceRegistry` 服务时，以上方法抛 `CAPABILITY_UNAVAILABLE`。调用前可以用 `vivace.capabilities().workspaces` 判断并降级。

### 2.3 生命周期事件

| 调用 | 回调参数 | 说明 |
|---|---|---|
| `vivace.events.onPreStep(handler)` | `{ sessionId, turn, signal }` | 在每轮模型开始前的钩子里调用；底座**总是**继续 `next()`，单个回调抛错会被隔离开并记日志 |
| `vivace.events.onSessionDisposed(handler)` | `{ sessionId }` | 会话释放时 |
| `vivace.events.onWorkspaceUnarchiving(handler)` | `{ sessionId }` | 工作区取消归档前 |

三个方法都返回取消订阅函数。**插件不能通过它们否决或改写本轮**；需要压缩这类动作时，回调里调用底座能力并自行处理失败。

### 2.4 会话数据包与清理 API（底座 0.2.0 新增）

| 调用 | 说明 |
|---|---|
| `vivace.files.root()` | 会话数据根目录 |
| `vivace.files.sessionDir(sessionId, { create }?)` | 该会话的数据包目录。`subagent` / `side` 子会话嵌套在父会话的 `children/<childId>` 下；默认不创建，`create: true` 逐级创建并写 `manifest.json`（不覆盖已有） |
| `vivace.files.pluginDir(sessionId, pluginId, { create }?)` | 插件的会话私有目录 `<会话包>/plugins/<pluginId>`；默认创建，可传 `{ create: false }` |
| `vivace.files.tmpDir(sessionId, owner?)` / `cacheDir(sessionId, owner?)` | `<会话包>/tmp[/owner]` 与 `<会话包>/cache[/owner]`，会创建 |
| `vivace.files.rootBundleDir(rootId)` / `rootBundleExists(rootId)` | 顶层会话包路径 / 是否存在 |
| `vivace.files.removeSessionBundle(rootId)` | 删除该根会话的整棵数据包子树，返回原来是否存在；只允许删除数据根 `sessions` 下的真实目录 |
| `vivace.files.onCleanup(owner, handler)` | 注册清理钩子，返回注销函数。`handler(sessionId)` 可为异步；**实际实现逐个会话调用，每次传单个 `sessionId` 字符串**（旧文档误写为数组；需要兼容两种形状的旧钩子可自行同时接受 string/array）；**只在彻底删除（而非进回收站/恢复）时**由删除方调用 |
| `await vivace.files.runCleanup(sessionIds)` | 接收待清理的会话 ID 数组，以隔离方式对每个 `sessionId` 逐个调用所有清理钩子，返回 `{ ok, errors }`；单个钩子抛错不会中断其他插件 |

规则：

- **工作区文件永远不删。** 底座和功能插件只管理自己的会话数据包；工作区里的用户文件、生成文件不属于清理范围。
- 会话数据包不接管 DSH 官方会话日志（仍在 `sessions/` 布局里），也不复制官方附件仓库；子代理/旁支日志随会话树一起由 Coda 搬进回收站，普通分叉默认保留。
- 会话包在删除进回收站和恢复期间留在原地，只有彻底删除/清空回收站/自动清理时才调用清理钩子并移除根数据包。
- 插件自己的全局偏好仍可放 `<DSH_HOME>/vivace-<name>/`；和单个会话绑定的大文件、临时文件、缓存放会话包。
- 功能插件仍不得直接 `import 'node:fs'` 去自己算会话包路径；目录与安全校验统一走 `vivace.files.*`。

## 3. 客户端（`client.js`）

客户端模块仍用 `window.__ModuleLoader__.load({ id, factory(require) { ... } })` 包起来（React / ReactDOM 从 `require('react')` / `require('react-dom')` 取，这是 DSH 客户端基线，不算直接依赖官方包）。导出的插件对象只注入底座：

```js
const inject = ['vivace']

function apply(ctx) {
  const vivace = ctx.get('vivace')
  if (!vivace) return
  ctx.effect(() => vivace.ui.registerStyle(CSS))
  ctx.effect(() => vivace.ui.registerSlot('input.toolbar.left', {
    id: 'vivace-example',
    order: 50,
  }, (props) => h(Button, { ...props, ctx: vivace })))
}

return { inject, apply }
```

- **禁止**在功能插件客户端里使用 `ctx.slots`、`ctx.connection`、`ctx.locale.getSnapshot()`、`ctx.contextMenus`、`ctx.uiWorkspace`、`ctx.on`、`ctx.inject`、`ctx.provide`。
- 组件里拿到底座服务（通常由 `apply` 的 slot 回调把 `vivace` 作为 prop 传进去），只调用下面这些方法。
- 自己的样式必须用 `vivace.ui.registerStyle(CSS)` 注册并返回清理函数；不要自己操作 DSH 内部节点。`document` 仅用于自己的浮层 portal、键盘监听、文本输入等常规浏览器行为。

### 3.1 客户端 API v1 速查

| 能力 | 调用 | 说明 |
|---|---|---|
| 版本 | `vivace.apiVersion` | 当前为 `1` |
| 能力清单 | `vivace.capabilities()` | `{ apiVersion, ui, rpc, locale, selection, contextMenu, sessionList, modelSelection, settingsNavigation }` |
| 当前语言 | `vivace.locale.active()` | 例如 `zh`、`en`；读不到时回退 `zh` |
| RPC | `await vivace.rpc.call(method, payload?, signal?)` | 调用底座路由注册的同名 method；失败时抛 `Error`，`message` 为服务端错误信息；返回值是 `{ ok: true, value }` 里的 `value` |
| 注册界面 | `vivace.ui.registerSlot(logicalName, options, Component)` | 返回注销函数；逻辑名见 3.2 |
| 注册样式 | `vivace.ui.registerStyle(cssText)` | 返回注销函数 |
| 打开设置页 | `vivace.ui.openSettings(sectionId)` | 通过官方 `settingsNavigation` 打开指定的 `settings.section`，成功返回 `true`；能力缺失或不支持返回 `false`，不抛错 |
| 当前选中会话 | `vivace.selection.current()` | 选中会话 id 或 `null` |
| 订阅选中会话 | `vivace.selection.subscribe(listener)` | 立即用当前值调用一次；之后选中会话变化再调用；返回取消函数 |
| 刷新会话列表 | `await vivace.sessionsList.refresh()` | 调到底座可用的会话列表服务时返回 `true`，没有该能力返回 `false` |
| 会话右键菜单 | `vivace.contextMenu.registerSessionAction(definition)` | 返回注销函数；定义见 3.3 |
| 模型目录 | `await vivace.model.readCatalog()` / `vivace.model.catalogState()` | 读取 DSH 模型目录快照（`status`、`value.groups` 等原始只读快照） |
| 模型选择 | `vivace.model.directory(sessionId)` | 返回 `{ getSnapshot(), subscribe(fn), load(), select({ provider, model, reasoningEffort? }) }` 或 `null`；只有这里能读取当前真实模型/档位并提交真实选择 |

### 3.2 插槽逻辑名

功能插件只写逻辑名，官方插槽名、顺序和渲染细节由底座映射：

| 逻辑名 | 用途 | 底座默认映射的官方插槽 |
|---|---|---|
| `input.toolbar.left` | 输入框工具栏左侧按钮 | `conversation.input.left` |
| `input.toolbar.right` | 输入框工具栏右侧（模型按钮左侧） | `conversation.input.right` |
| `overlay` | 全局浮层 / 确认框 / 提示条 | `shell.overlay` |
| `settings.page` | 设置页的一个页面 | `settings.section` |
| `settings.icon` | 设置页侧栏图标 | `settings.section.icon` |
| `contextMenu.icon` | 右键菜单动作图标 | `contextMenu.icon` |
| `model.label` | 模型显示名（输入框触发按钮与模型菜单行） | `conversation.input.model.label` |
| `model.options` | 模型菜单底部附加项（可调用 `openPane`） | `conversation.input.model.options` |
| `model.pane` | 模型菜单里的自定义详情面板 | `conversation.input.model.pane` |

`options` 会原样合并成底座注册选项，`name` 由底座填，不要在 `options` 里再写 `name`。组件收到的 props 由 DSH 插槽给出，底座不裁剪。

### 3.3 会话右键菜单动作

```js
ctx.effect(() => vivace.contextMenu.registerSessionAction({
  id: 'vivace-example.action',
  actionId: 'example',
  order: 900,
  iconKey: 'vivace-example.action',
  danger: false,
  afterContent: false,
  separatorBefore: false,
  label: () => '做点什么…',
  visible: ({ sessionId, title }) => true,
  run: ({ sessionId, title }) => { /* ... */ },
}))
```

- `label` 可以是字符串或返回字符串的函数；`run` 收到 `{ sessionId, title }`。
- 对应图标插槽用 `vivace.ui.registerSlot('contextMenu.icon', { key: iconKey }, () => h(Icon))`；key 两边要一致。
- 没有 `contextMenus` 能力时，底座返回空清理函数，插件不会崩。

## 4. 新插件自检清单

1. `package.json` 没有 `engines.dsh`，有 `peerDependencies.dsh-vivace-tutti`，没有 `dsh.client.inject` 官方包列表。
2. 宿主与客户端都 `inject = ['vivace']`，`apply` 开头取 `ctx.get('vivace')` 并在取不到时直接返回。
3. 全目录搜索 `ctx.`：只应该看到 `ctx.inject` 常量的声明、`ctx.get('vivace')`、以及注册自己资源用的 `ctx.effect(...)`。
4. 不出现官方服务名、官方事件名、官方插槽名、`@deepseek-ai/` 包名。
5. 每个注册（路由、注入段、事件订阅、插槽、样式、菜单）都返回自己的清理函数，并包裹在 `ctx.effect(...)` 里。
6. 数据文件放在 `vivace.paths.dshHome()` 下的独立目录，不改官方数据文件。
7. 运行语法检查与测试（见 `README.md` 的维护说明）；新插件还要把 `tests/rules.test.mjs` 里的 `FEATURES` 列表补上自己的文件夹。

## 5. 出现官方接口变化时怎么办

1. 先读当前 DSH 版本的官方文档/源码，确认变化的是“入口形状”还是“语义”。
2. 在 `Vivace-Tutti/index.js` 或 `client.js` 的对应适配函数里修；能力缺失时让 `capabilities()` 返回 `false`，对应 API 抛 `CAPABILITY_UNAVAILABLE` 或返回无害默认值。
3. 只有对外 API 形状或语义真的断代，才升 `API_VERSION` 和底座主版本；纯 DSH 适配不升。
4. 更新 `Vivace-Tutti/README.md` 的「已验证 DSH」与根索引，再通知各功能插件复测；功能插件不写 DSH 版本。
5. 语义变化（例如 DSH 把压缩触发时机改了）底座翻译不了时，必须明确记录并让受影响功能插件降级，不能假装接口没变。
