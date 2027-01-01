# Vivace — DSH 小插件集

> 一个痛点，一个插件；功能插件彼此独立，但共同依赖共享底座 `Vivace-Tutti`。

## 目录约定

- 根目录只放总索引 `README.md` 和发布用的 `LICENSE`、`.gitignore`、`index.json`（DSH 插件市场索引），不放模板、脚本或其他插件。
- 根目录下固定有一个共享底座 `Vivace-Tutti`，以及若干功能插件文件夹，功能插件命名 `Vivace-<英文短名>`（短名用英文，如 `Vivace-QuietNotify`）。
- 每个 `Vivace-XXXX` 文件夹都是一个完整、可安装的 DSH 插件包；内部 `package.json` 的包名用小写短横线写法（如 `vivace-quiet-notify`），插件管理页的标题、简介、说明用中文。
- **只有底座 `Vivace-Tutti` 直接接触 DSH 官方接口**；功能插件之间不互相依赖，但都依赖同一个底座，通过底座提供的 `vivace` 服务工作。搬电脑时整个 `Vivace` 文件夹拷走即可，按“先底座、后功能插件”的顺序重新安装。
- 每个插件自带 `README.md`，用大白话写清楚：怎么开启、怎么试、该看到什么、怎么关闭；底座另带 `CALLING-RULES.md`，写清以后写插件必须遵守的接入规则。

## 版本策略

- 本机实测环境：DSH `0.4.0-rc.2`，配置档 `desktop`。
- **只有底座 `Vivace-Tutti` 声明 `engines.dsh`**（当前 `^0.4.0-rc.1`，已实测 `0.4.0-rc.1` 与 `0.4.0-rc.2`）；功能插件不写 DSH 版本，只通过 `peerDependencies` 声明需要的底座版本（当前 `dsh-vivace-tutti` 为 `^0.2.0`）。
- DSH 一旦更新，先只复测、修好底座，再逐个复测功能插件，最后更新索引；不凭旧版本经验推断兼容。
- 只用 DSH 对外提供的扩展点；某个接口在新版本里消失时，底座在能力清单里报不可用，功能插件安静停用自己的入口或按底座能力降级，不弹窗、不拖垮 DSH。

## 插件索引

| 文件夹 | 一句话作用 | 类型 | 状态 | 版本 | 已验证 DSH | 说明 |
|---|---|---|---|---|---|---|
| [Vivace-Tutti](./Vivace-Tutti/README.md) | 共享插件底座：把 DSH 宿主/客户端接口转接成稳定的 `vivace` API，并管理会话数据包目录与清理 | 后台+客户端底座 | 已验收 | 0.2.2 | 0.4.0-rc.2 | 必须先装；0.2.2 新增模型标签/菜单插槽、模型选择封装与提示词变量覆盖；接入规则见 [CALLING-RULES](./Vivace-Tutti/CALLING-RULES.md) |
| [Vivace-Prelude](./Vivace-Prelude/README.md) | 轻量注入面板：每会话独立画布，拖入即注入系统提示，按需按轮数压缩历史 | 界面+后台 | 已验收 | 0.4.0 | 随底座（0.4.0-rc.2） | 依赖 `dsh-vivace-tutti ^0.2.0`，先装底座；每会话卡片迁移到会话数据包 |
| [Vivace-Coda](./Vivace-Coda/README.md) | 会话回收站：把不要的会话移入回收站，可恢复、可彻底删除 | 界面+后台 | 已验收 | 0.3.1 | 随底座（0.4.0-rc.2） | 依赖 `dsh-vivace-tutti ^0.2.0`，先装底座；子代理/旁支随父会话级联，分叉保留，彻底删除清会话包；启动收尾延后 4 秒避开首屏拉取 |
| [Vivace-Solo](./Vivace-Solo/README.md) | 全屏模式：F11 / Ctrl+Shift+F 切换 DSH 窗口系统全屏，全屏时顶栏显示退出按钮，保留应用/编辑菜单 | 界面 | 已验收 | 0.1.2 | 随底座（0.4.0-rc.2） | 从旧 `dsh-fullscreen` 收编；0.1.2 仅把中文显示名改为「全屏模式」，功能不变（0.1.1 把依赖范围跟随到 `dsh-vivace-tutti ^0.2.0`） |
| [Vivace-Mascherata](./Vivace-Mascherata/README.md) | 模型显示与档位：只在会话栏显示自定义模型名，配自定义推理档位滑杆、流光光效与可选沉浸式模型选择器 | 界面+后台 | 已验收 | 0.1.0 | 随底座（0.4.0-rc.2） | 依赖 `dsh-vivace-tutti ^0.2.0`（配套 0.2.2 起），先装底座；原生模型菜单始终显示官方模型名 |

状态用词：`规划中` / `开发中` / `待验收` / `已验收` / `已暂停`。
类型用词：`界面` / `后台` / `界面+后台` / `后台+客户端底座`（最后一种只用于共享底座 `Vivace-Tutti`）。

## 从 GitHub / npm / DSH 发现页安装

- GitHub 仓库：<https://github.com/Aaron-Aster/Vivace>
- npm 包：`dsh-vivace-tutti`（底座，先装）、`dsh-vivace-prelude`、`dsh-vivace-coda`、`dsh-vivace-solo`、`dsh-vivace-mascherata`
- DSH 插件市场索引（格式 1 JSON）：<https://raw.githubusercontent.com/Aaron-Aster/Vivace/main/index.json>

### 方式一：DSH 里搜索并一键安装

1. 打开 DSH 的 **插件** 页面。如果还没有「发现」标签页，在 **实验性插件** 下启用 **自定义插件索引**（DSH 0.4.0-rc.2 默认没有内置市场索引）。
2. 在「发现 → 索引源」添加 `https://raw.githubusercontent.com/Aaron-Aster/Vivace/main/index.json`（也可以添加 Git 源 `git+https://github.com/Aaron-Aster/Vivace.git`）。
3. 搜索 `Vivace`、`底座`、`注入`、`回收站`、`全屏` 或 `模型档位`，可以找到五个条目；**先安装 `dsh-vivace-tutti`，再安装需要的功能插件**。
4. 每个条目都带图标、中英文说明、关键词和 GitHub 源码链接；安装完成后按 DSH 提示刷新或重载。

### 方式二：直接用 npm 包名安装

在 DSH 插件页的「添加插件」中输入 npm 包名（或让项目依赖这些包），仍按 **Tutti → 功能插件** 的顺序：

```text
dsh-vivace-tutti
dsh-vivace-prelude
dsh-vivace-coda
dsh-vivace-solo
dsh-vivace-mascherata
```

项目维护者发布新版时，在对应插件目录运行 `npm publish --access public`（需要已登录 npm 且两步验证可通过；也可改用带 Bypass 2FA 权限的自动化 token），再更新本仓库的 `index.json` 版本、`publishTimestamp` 并推送。

## 命名由来

插件短名统一取音乐术语，对应它在对话流程里扮演的角色：

| 短名 | 原意 | 由来 |
|---|---|---|
| Tutti（全奏） | 所有声部一起演奏 | 所有 Vivace 功能插件共用的底层节拍与音准：把 DSH 官方接口转接成统一 API，大家依赖同一个底座 |
| Prelude（前奏） | 正曲开始前的简短引入段 | 在对话真正开跑之前，往系统提示里轻量注入可编排的上下文，像前奏先铺垫主题 |
| Coda（尾声） | 乐曲末尾的收束段 | 给已经结束的会话收尾：移入回收站，可恢复或彻底删除；与 Prelude 首尾呼应 |
| Solo（独奏） | 一个人站到舞台中央演奏 | 把整个 DSH 窗口推到全屏舞台，像独奏；只是系统级全屏，不隐藏 DSH 侧栏和对话内容 |
| Mascherata（假面舞会） | 音乐里的“假面舞曲”形式 | 英文名保留；中文显示名直接写能力「模型显示与档位」，图标以音符 + 推子为主，不再用面具图形 |

## 换电脑怎么装

1. 把本文件夹整个拷到新电脑。
2. 在新电脑的 DSH 里打开插件页，选「添加插件 / Add plugin」，**先安装 `Vivace-Tutti` 文件夹并启用**。
3. 再按需要依次安装 `Vivace-Prelude`、`Vivace-Coda`、`Vivace-Solo`、`Vivace-Mascherata` 等功能插件文件夹；它们依赖底座，缺底座时会安静停用。
4. 如果新电脑的 DSH 版本与上表「已验证 DSH」不同，请先复测底座并修好，再复测功能插件，不要直接长期使用。
