# 大观园

[English](README.md) | 中文

**一个开放源代码、面向浏览器的《红楼梦》大观园重塑项目。**

大观园正在现代 Web 技术栈上构建一座可探索的 3D 园林。默认入口现在运行阶段 1 第一人称功能验证环境：这是一个最小的 Three.js 沙盒，用于在正式三维美术、正式关卡实现或剧本内容到来之前验证漫游旅程与简单交互。保留的界面原型与临时 Shader 预览仍作为独立预览入口提供。

## 保留的参考 UI 原型

下面两张截图展示的是位于 `?preview=mockup#/start` 的保留 UI 原型，不是阶段 1 功能验证环境。该原型仍是界面方向的可评审提案，不属于默认的阶段 1 入口。

已登记的阶段 1 功能验证环境截图列在[截图清单](docs/assets/manifest.json)中。

| 保留的参考 UI 原型，玄夜主题：卷首 | 保留的参考 UI 原型，晨笺主题：游园图 |
| --- | --- |
| ![玄夜主题的大观园卷首界面](docs/assets/start-dark.webp) | ![晨笺主题的交互式游园图](docs/assets/mainMap-light.webp) |
| 原创主视觉、篆印字体与主要入口。 | 评审提案中的地点标记、情境指引、方位小图与功能栏。 |

## 当前状态

> **当前阶段：阶段 1 功能验证环境已成为默认入口，参考 UI 原型与 Shader 预览继续保留。** 默认入口运行第一人称 Three.js 验证环境，覆盖加载、Start、主沙盒与三个子场景、移动、碰撞、门洞与路线列表切换、占位对白与查看、暂停、帮助、设置，以及重试与错误状态。阶段 1 的几何、标签、对白与摆件全部是 `testOnly` 占位内容，并带有可见的 `功能验证环境 · 非正式内容` 标记。`docs/garden-plan/v0.5/` 中的 v0.5 总平面定稿包是园林总平面、院落布局、尺寸、院落坐标与邻接边的定稿依据，与其他布局文档冲突时以它为准；正式三维美术、运行时关卡实现、剧本与正式内容尚未开始。整体游戏路线图、首批正式子场景选择、剧本与最终美术规范仍未确定；Windows 外壳、后端与已发布版本也尚不存在。保留原型的标签、对白与视觉数值仍是评审提案。

## 仓库现有内容

| 领域 | 当前可用内容 |
| --- | --- |
| 阶段 1 功能验证环境 | 默认入口。加载页进入 Start（漫游可用；RPG 与动画显示为尚未开放），随后进入第一人称主沙盒与三个子场景：怡红院、潇湘馆（林黛玉与紫鹃的占位对白）与贾母屋子（两件占位摆件）。支持 WASD 与鼠标指针锁定移动、碰撞与越界恢复、门洞或路线列表切换、信息与对白面板、暂停、帮助、设置、结束旅程、重试/错误状态、资源释放，以及持久化的鼠标灵敏度设置（`gvg.stage1.settings`）。 |
| 验证工具 | Node 单元与契约测试（`npm test`），以及用于阶段 1 验收、可靠性、可访问性、静态构建冒烟与性能的本地浏览器套件（`npm run test:e2e`、`npm run test:reliability`、`npm run test:a11y`、`npm run test:smoke`、`npm run test:perf`）。浏览器套件通过 Playwright Core 驱动本机已安装的桌面 Edge 或 Chrome，不属于必需 CI，产物写入被 git 忽略的 `test-results/`。 |
| 交互原型（保留） | 位于 `?preview=mockup#/start` 的保留参考预览：四条 hash 路由、七个具名组件、可选地点与风物热点、键盘对白回应，以及已在 `1280x720`、`1440x900` 与 `1920x1080` 下审查的横向桌面布局。 |
| Shader 预览（保留） | 位于 `?preview=shader` 的临时三渲二 WebGL 试验，以带有大尺寸颜料晕染的三阶色块、柔和滤波的方向光投射及接受阴影和分层手工纸质感为主，包含由蓝到暖的天空、两色山脊、水榭、竹林、荷塘、山石与石板小径，以及三套色调、镜头预设和风力、水波、云量、阴影、墨线、纸纹实时控件。 |
| 设计系统 | 两套完整主题共享同一语义令牌集，并提供实时令牌面板与图层面板。 |
| 美术素材 | 七张原创 AI 辅助插画，包含明暗两套主题的三组场景与一张人物肖像；每张图均记录提示词、模型、许可证、尺寸与校验和。 |
| 文献数据 | 带校验值的 120 回繁体原文语料，以及叙事数据的 JSON Schema 提案与空模板。尚未填入人物、事件或地点记录。 |
| 3D 基础 | Vite + TypeScript + JavaScript + CSS + HTML 与 Three.js。默认入口运行阶段 1 Three.js 环境；原型与 Shader 预览仍是独立预览入口。`src/viewport.js` 仍保留但未使用。 |
| 建模 | 已记录 Blender 检查、建模、导出与来源记录约定，供智能体辅助工作使用。目前尚未提交 `.blend` 源文件或 `.glb` 模型。 |
| 总平面定稿包（v0.5） | `docs/garden-plan/v0.5/` 中导入了 v0.5 定稿包：总平面图纸与数据、18 组院落图纸与数据、文稿和生成脚本。它对园林布局、坐标与邻接边具有权威性，但尚未接入 Three.js 运行时。见[大观园总平面指南](docs/garden-plan/README.zh.md)。 |
| 策划 | 阶段 1 的策划文档集位于 `docs/feature-development/`。v0.5 定稿包已确定园林布局与坐标；整体游戏路线图、首批正式子场景选择、剧本与最终美术规范仍未确定。 |

## 快速开始

需要 Node.js 22.12 或更高版本、npm 与 Git。克隆仓库并启动开发服务器：

```text
git clone https://github.com/kuaizhongqiang/recreate-grand-view-garden.git
cd recreate-grand-view-garden
npm ci
npm run dev
```

在横向桌面视口打开 Vite 打印的本地地址。默认入口是阶段 1 功能验证环境：等待加载完成，在 Start 页面选择 `漫游`，然后使用指针锁定、WASD 与屏幕上的路线列表操作。保留的 UI 原型位于 `?preview=mockup#/start`，其主题与 hash 路由仍可使用，例如 `?preview=mockup&theme=light#/mainMap`。临时 Shader 预览仍位于 `?preview=shader`。

运行本地验证：

```text
npm test
npm run check
npm run build
npm run preview
npm run test:e2e
npm run test:reliability
npm run test:a11y
npm run test:smoke
npm run test:perf
```

浏览器套件会构建 `dist/`，并通过本地静态服务器驱动它。它们需要 Windows 上已安装桌面版 Microsoft Edge 或 Google Chrome；Playwright Core 只是开发依赖，不会下载浏览器。可向 `npm run test:e2e` 传入 `-- --browser=chrome`（默认 Edge），或通过 `GVG_BROWSER_PATH` 指定已安装的浏览器可执行文件。默认使用硬件 WebGL；设置 `GVG_E2E_SOFTWARE=1` 可为非性能套件显式启用软件 WebGL。性能基线需要硬件 WebGL。这些套件属于本地检查，不纳入必需 CI；报告与失败截图写入被 git 忽略的 `test-results/`。

## 仓库地图

| 路径 | 职责 |
| --- | --- |
| `src/` | 默认阶段 1 运行时、保留的 UI 原型与 Shader 预览的 Vite 应用代码，包括主题令牌、图标与交互。见 [Web 界面指南](src/README.zh.md)。 |
| `src/stage1/` | 默认阶段 1 第一人称验证环境：应用控制器、内容契约与加载器、基本体世界、输入、设置以及 DOM/UI 视图。 |
| `src/styles/` | 语义设计令牌、完整的明暗主题块，以及由令牌驱动的原型样式。 |
| `public/content/dev-sandbox/` | `testOnly` 阶段 1 内容包：主沙盒与三个子场景的占位锚点、摆件、对白与路线列表。加载时校验。 |
| `scripts/` | 无额外依赖的 Node.js 校验器与测试，覆盖文档、策略与内容契约，并在 `scripts/e2e/` 下提供浏览器验证套件。见[校验与浏览器工具指南](scripts/README.zh.md)。 |
| `scripts/e2e/` | 用于阶段 1 验收、可靠性、可访问性、静态构建冒烟与性能的 Playwright Core 套件，以及共享的静态服务器与浏览器辅助模块。 |
| `data/` | 固定来源的文献语料与叙事目录 Schema 提案。见[文献数据指南](docs/data-model.zh.md)。 |
| `public/images/ui/` | 生成插画、来源记录清单与 [美术素材指南](public/images/ui/README.zh.md)。 |
| `docs/` | 产品、UI、开发与双语文档指南，入口见[文档索引](docs/README.zh.md)；阶段 1 策划文档集位于 `docs/feature-development/`。 |
| `docs/garden-plan/v0.5/` | 已定稿的 v0.5 总平面定稿包，含双语配对指南与文档、图纸、院落数据与生成脚本。见[大观园总平面指南](docs/garden-plan/README.zh.md)。 |
| `blender/` | 为可编辑源文件与可复现建模脚本预留的工作区。见 [Blender 指南](blender/README.zh.md)。 |
| `public/models/` | 经评审并由 Vite 提供的模型导出运行时预留位置；当前只有占位文件。 |
| `.github/` | Repository Gate 工作流、拉取请求模板、Issue 表单、代码所有者与 Dependabot 配置。 |

## 工程标准

可信的开源项目不止于精致的界面。本仓库把视觉质量、许可证合规与可复现性都落实为可测试的要求：

- **可复现构建。** Node.js 要求声明在 `package.json` 中，依赖锁定于 `package-lock.json`，所有安装从 `npm ci` 开始。
- **必需的评审门禁。** 每个拉取请求都会运行 `bilingual-docs` 与 `repository-policy`；策略任务会安装锁定依赖、运行 Node 测试套件、构建应用并执行完整检查。`main` 受保护，且只接受压缩合并。浏览器套件属于本地检查，不纳入必需门禁。
- **可测试的阶段 1 流程。** 阶段 1 验证环境由 Node 单元与契约测试，以及本地 Playwright Core 套件覆盖，后者验证验收、可靠性、可访问性、静态构建冒烟与性能。测试不会改动应用内容，也不调用真实服务；产物保存在被 git 忽略的 `test-results/` 下。
- **令牌驱动的视觉系统。** 两套主题暴露相同的语义令牌，引用的令牌必须有定义，组件样式不得直接引入颜色字面量。
- **可追溯的素材与依赖。** 项目采用 MIT 许可证、ISC 许可的 Lucide 图标，以及仅用于开发的 Apache-2.0 Playwright Core 依赖，后者驱动已安装的浏览器而无需下载浏览器；工作流 Action 固定到完整提交 SHA，素材、提示词、尺寸与校验和记录在 [UI 美术清单](public/images/ui/manifest.json)与 [README 截图清单](docs/assets/manifest.json)中。
- **服务人类与智能体的文档。** 人类指南同时维护英文、中文与自动生成的一致性记录。AI 智能体先阅读 [AGENTS.md](AGENTS.md)，再按所修改的路径加载目录级手册。

## 参与贡献

提交变更前，请阅读 [CONTRIBUTING.md](CONTRIBUTING.zh.md) 与 [GOVERNANCE.md](GOVERNANCE.zh.md)。如果使用 AI 编程代理，请先让它阅读 [AGENTS.md](AGENTS.md)，以便加载适用的本地手册。正式项目内容不得包含 emoji；界面图标使用锁定且采用 ISC 许可证的 Lucide 库。安全问题的私下报告方式见 [SECURITY.md](SECURITY.zh.md)。

## 许可证

本项目以 [MIT 许可证](LICENSE)发布，版权所有者为 `kuaizhongqiang`。`LICENSE` 保留标准英文法律文本，不翻译、不改写；若其他说明与其不一致，以 `LICENSE` 为准。第三方声明与素材来源记录保存在相应清单与指南中。

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
