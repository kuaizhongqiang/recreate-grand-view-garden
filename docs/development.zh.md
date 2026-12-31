# 开发指南

[English](development.md) | 中文

本指南介绍默认的阶段 1 第一人称功能验证环境、保留的 UI 原型与 Shader 预览入口、本地验证，以及 Blender 在智能体辅助建模中的角色。它不定义最终场景内容、最终美术方向或已批准的策划基线。

## 前置条件

- Node.js 22.12 或更高版本与 npm。
- Git；GitHub CLI 用于 Issue 与 Pull Request 操作，属于可选项。
- 浏览器验证套件需要 Windows 上已安装的桌面版 Microsoft Edge 或 Google Chrome。Playwright Core 是仅用于开发的依赖，不会下载浏览器；可通过 `GVG_BROWSER_PATH` 选择其他已安装的可执行文件。
- 在 Windows 上，资产数据测试夹具使用递归辅助函数而不是 `fs.cpSync` 复制仓库数据，以规避 Node 24.14.0 在中文路径上的原生崩溃；`npm test` 不需要预加载绕过。
- Blender 只在三维资产制作时需要。制作基线为 Blender 5.3.1，生成的导出与流水线脚本都必须记录该版本。实时智能体控制还需要在智能体宿主中配置 Blender MCP 工具，并确保插件套接字正在运行。

## 安装与运行

安装 `package-lock.json` 锁定的版本，然后启动 Vite 开发服务器：

```text
npm ci
npm run dev
```

Vite 会打印浏览器中要打开的本地 URL；默认入口运行下文介绍的功能验证环境。使用以下命令做类型检查、构建与预览生产包：

```text
npm run typecheck
npm run build
npm run preview
```

`npm run build` 先运行 TypeScript 检查，再由 Vite 写入 `dist/`。Vite 使用相对 `base: './'`，因此静态产物可在域名根路径与子路径下工作。可复现安装从 `npm ci` 开始；只有在有意修改依赖时才运行 `npm install`，并提交更新后的 `package-lock.json`。

## 当前入口与预览

默认入口运行 `src/stage1/` 下的阶段 1 第一人称功能验证环境。其流程为：加载页 -> Start（漫游可用；RPG 与动画显示为尚未开放）-> 第一人称主沙盒 -> 通过门洞或路线列表进入三个子场景（怡红院、带林黛玉与紫鹃占位对白的潇湘馆、带两件占位摆件的贾母屋子）-> 返回主沙盒。环境包含 WASD 与鼠标指针锁定移动、碰撞与越界恢复、信息与对白面板、暂停、帮助、设置、结束旅程、重试与错误状态、资源释放，以及保存在本地存储键 `gvg.stage1.settings` 下的鼠标灵敏度。阶段 1 的几何、标签、对白与摆件全部是 `testOnly` 占位内容，并带有可见的 `功能验证环境 · 非正式内容` 标记；正式美术、关卡设计、剧本与正式内容尚未开始。

`?preview=mockup#/start` 选择保留的、为 HTML 与 Windows 外壳提案的可交互横向 UI 原型，包含四条 hash 路由、所需界面组件与完整的明暗两套主题；在该预览下，其 hash 路由与 `?theme=` 覆盖仍然可用。`?preview=shader` 会按需加载独立的临时 Three.js shader 预览，其中包含程序化天空、云、地形、植被、简易水榭、摆件与水面。它是用于材质评审的白模，不是生产园林或最终场景。`?preview=measure&manifest=<url-path>` 会按需加载开发测量预览，从清单加载地形与院落 glb 单元，应用基线流式档位并记录渲染指标、帧指标、按视图与按单元的摆放实例数、散布 draw call 与散布三角面（来自实例化网格与名称含 `scatter` 的节点，排除结构网格），并与可选的清单 `instances` 元数据核对；它属于开发工具，不是生产内容。`src/viewport.js` 仍保留且未使用。原型中的数值、地点名称与对白是评审提案，不是已定稿的设计规格。

| 路径 | 作用 |
| --- | --- |
| `index.html` | 默认阶段 1 入口与预览的 HTML 外壳 |
| `src/main.ts` | 入口；默认挂载阶段 1 应用，`?preview=mockup` 时挂载原型，`?preview=shader` 时按需加载 Shader 预览，`?preview=measure` 时按需加载测量预览 |
| `src/stage1/main.ts` | 阶段 1 入口；导入阶段 1 样式表并导出 `mountStage1App` |
| `src/stage1/app/controller.ts` | 应用协调器：加载与 Start 流程、场景切换、交互分发、面板、重试与错误处理、设置接入与资源释放 |
| `src/stage1/content/` | 内容契约类型、带错误定位的校验器与异步内容包加载器 |
| `src/stage1/world/` | 基本体白模几何构建器、碰撞与越界恢复，以及交互焦点与触发判定 |
| `src/stage1/input/input.ts` | 第一人称键盘移动、指针锁定视角、输入上下文与控制指南 |
| `src/stage1/settings/settings.ts` | `gvg.stage1.settings` 下的版本化鼠标灵敏度设置，含默认值、恢复与重置 |
| `src/stage1/ui/` | DOM 视图、可见的验证环境标记、可访问状态与阶段 1 样式 |
| `public/content/dev-sandbox/world.json` | 主沙盒与三个子场景的 `testOnly` 内容包 |
| `src/ui/app.ts` | 保留原型：四路由渲染器、评审控件与主题交互 |
| `src/ui/router.js` | 通过 JSDoc 接受类型检查的纯 JavaScript hash 路由器 |
| `src/ui/icons.ts` | Lucide 具名图标导入与 SVG 图标渲染器 |
| `src/ui/content.ts` | 临时的地点、热点、对谈与功能内容 |
| `src/styles/tokens.css` | 共用设计令牌及完整的明暗两套主题块 |
| `src/styles/mockup.css` | 横向桌面原型的组件样式 |
| `src/styles.css` | 导入令牌与原型样式的样式入口 |
| `src/viewport.js` | 仍保留、通过 JSDoc 接受类型检查的空 Three.js 视口初始化代码 |
| `src/shader-preview/` | 独立的 Three.js 预览：查询辅助函数、调色板、三渲二明暗与阴影贴图 GLSL、屏幕空间合成、程序化场景、控件与样式 |
| `src/measure/` | 开发测量预览：查询辅助函数、流式加载与 LOD/清单纯函数规则、Three.js glTF 测量场景与样式 |
| `scripts/e2e/` | 用于阶段 1 验收、可靠性、可访问性、静态构建冒烟、性能与 glTF 测量的浏览器套件，以及共享的静态服务器与浏览器辅助模块 |
| `scripts/tests/` | 校验器、UI 原型、文献语料与阶段 1 模块的 Node 单元与契约测试 |
| `data/literature/hongloumeng/` | 固定来源的 120 回语料、回目记录与来源清单 |
| `data/schema/` | 叙事目录 Schema、资产目录与摆放清单 Schema，以及叙事空集合模板 |
| `data/assets/` | 资产目录、编号表、各场景摆放种子、原著抽取候选与报告 |
| `scripts/asset-data.mjs` | 由检查命令行与测试共用的无依赖资产 Schema 与跨记录校验器 |
| `scripts/import-hongloumeng.mjs` | 针对固定上游语料的确定性导入脚本 |
| `vite.config.ts` | Vite 构建配置 |
| `tsconfig.json` | TypeScript 与 JavaScript 类型检查配置 |
| `public/images/ui/` | 生成的插画与 `manifest.json` 来源记录 |
| `blender/` | 预留的可编辑 Blender 源素材位置 |
| `public/models/` | 预留的运行时模型导出位置，由 Vite 静态提供 |

`tsconfig.json` 开启了 `allowJs` 与 `checkJs`，因此 TypeScript 也会检查纯 JavaScript 路由器与视口。新增纯 JavaScript 模块时请继续用 JSDoc 标注类型，不要关闭这些检查。

阶段 1 环境通过 `src/stage1/content/` 加载并校验 `public/content/dev-sandbox/world.json`，再由代码构建每个场景。内容包只包含 `testOnly` 白模基本体与占位记录，UI 保留可见的 `功能验证环境 · 非正式内容` 标记。`src/stage1/app/controller.ts` 协调运行时，而 `world/`、`input/`、`settings/` 与 `ui/` 保持各自职责。

固定来源的文献语料与 Schema 位于 `data/` 下；[文献数据指南](data-model.zh.md)说明导入命令、来源与 Schema 边界。它们属于参考资料，不会打包进阶段 1 环境或预览。

[Shader 预览指南](shader-preview.zh.md)说明 `?preview=shader`、程序化内容、控件与验证边界。预览按需加载，因此默认阶段 1 入口与原型都不会下载独立的 Shader 预览块。

## 依赖

| 包 | 类型 | 用途 | 许可证 |
| --- | --- | --- | --- |
| `three` | 运行时 | 用于阶段 1 功能验证环境、临时 shader 预览与后续三维场景接入的 Three.js 运行时 | MIT |
| `lucide` | 运行时 | 通过 tree-shaking 具名导入使用的单一来源矢量界面图标 | ISC |
| `vite` | 开发 | 开发服务器与生产打包 | MIT |
| `typescript` | 开发 | TypeScript 与 JSDoc 类型检查 | Apache-2.0 |
| `@types/three` | 开发 | Three.js 的 TypeScript 类型声明 | MIT |
| `playwright-core` | 开发 | 驱动已安装的桌面 Edge 或 Chrome 以进行本地的阶段 1 浏览器验证；不打包，也不下载浏览器 | Apache-2.0 |

精确解析的版本记录在 `package.json` 与 `package-lock.json` 中。新增依赖时，Pull Request 必须说明明确需求、许可证与维护理由；不要为了小功能引入庞大依赖。

`playwright-core` 仅用于开发，且只被本地浏览器套件使用；它不包含遥测，也不会下载浏览器。这些套件驱动本机已安装的系统浏览器，不属于必需 CI。

生成的插画是静态 WebP 文件。提示词、模型、生成模式、校验和与许可证记录在 `public/images/ui/manifest.json`；运行时、构建流程与仓库都不包含图片生成客户端或 API 密钥。

## 验证

```text
npm test
npm run check
npm run build
```

`npm test` 运行 Node 单元与契约测试套件，包括校验器、资产数据、内容契约、输入、碰撞、设置、UI 与集成测试。`npm run check` 运行 TypeScript 检查、双语文档检查、仓库策略检查与资产数据检查。`npm run build` 先做类型检查，再由 Vite 写入使用相对 `base: './'` 的生产包。CI 在 `repository-policy` 任务中安装锁定依赖、运行 Node 测试、验证构建并运行完整检查；`bilingual-docs` 任务只运行文档检查。下方浏览器套件属于本地检查，不纳入必需 CI。

### 浏览器验证套件

以下命令会构建 `dist/`，并通过本地静态服务器驱动它：

```text
npm run test:e2e
npm run test:reliability
npm run test:a11y
npm run test:smoke
npm run test:perf
npm run test:measure
```

`npm run test:e2e` 运行阶段 1 主流程验收。其余脚本覆盖失败路径与恢复、键盘可访问性、在域名根路径与配置子路径下的静态构建冒烟、加载、帧时间与内存基线，以及测量预览。套件需要 Windows 上已安装的桌面版 Microsoft Edge 或 Google Chrome；Playwright Core 是仅用于开发的依赖，不会下载浏览器。默认使用 Edge；向 `npm run test:e2e` 传入 `-- --browser=chrome` 可选择 Chrome，也可通过 `GVG_BROWSER_PATH` 指定其他已安装的可执行文件。默认使用硬件 WebGL；设置 `GVG_E2E_SOFTWARE=1` 可为非性能套件显式启用软件 WebGL。性能基线需要硬件 WebGL，并会拒绝软件模式。`npm run test:measure` 默认指向 `dist/measurement/manifest.json`（或 `--manifest=<url-path>`）并写出 `test-results/asset-measure-report.json`；缺少 #97、#99 与 #101 产物时会列为缺失依赖，`--fixture` 则使用 `test-results/` 下包含结构网格与散布网格的临时夹具自测，不作为基线证据。在 artifact 模式下，报告的 `passed` 要求硬件 WebGL、参考机匹配、聚合帧预算、地形共享纹理集 ≤ 64 MiB、每单元三角面、draw call（网格/材质组估算）与纹理预算、院落 LOD0/LOD1 每场景实例上限 ≤ 400 与 LOD0 摆放三角面总和 ≤ 24,000、院落 LOD0 导出集合体积 ≤ 40 MiB、单个 glb 体积 ≤ 8 MiB、30 FPS / p95 33.33 ms 帧率下限、非空的 `baseVersion` 与 `sourceRevision`、干净的流程断言，以及观测摆放指标与任何清单 `instances` 声明一致；`measurementOk` 只记录可运行流程，`budgetOk` 只记录预算断言（含 glb 与导出集合体积），`baselineEvidence` 仅在 artifact 模式 PASS 且两者均为真时为真。每类型 ≤ 400 实例上限与摆放清单计数归院落摆放与地编回写报告负责。报告与失败截图写入被 git 忽略的 `test-results/`，不得提交。功能验证环境中测得的性能结果只是基线，不是对正式内容的承诺。

## 当前边界

- 阶段 1 的几何、标签、对白与摆件是 `testOnly` 占位内容，并显示 `功能验证环境 · 非正式内容` 标记；它们不是最终美术、关卡设计、剧本或正式内容。
- 静态构建使用相对 `base: './'`；本地浏览器冒烟检查覆盖从域名根路径与配置子路径提供 `dist/`。目前尚未选定部署目标或托管配置。
- 原型的数值、标签与对白仍是评审提案；Shader 预览是临时材质研究，不是最终美术方向。
- 目前没有 Windows 外壳、后端、账号系统、分析统计或已发布版本。

## Blender 建模工作流

Blender 是面向智能体的三维建模中间平台。仓库技能入口 [`.agents/skills/blender-modeling/SKILL.md`](../.agents/skills/blender-modeling/SKILL.md) 是指针，指向目录级 [blender/AGENTS.md](../blender/AGENTS.md) 中完整的 [Blender 建模规则](../blender/AGENTS.md#blender-modeling)。流水线阶段、门槛与产物路径见 [`.agents/skills/asset-production-pipeline/SKILL.md`](../.agents/skills/asset-production-pipeline/SKILL.md) 技能入口，它指向同一手册的[资产制作流水线章节](../blender/AGENTS.md#asset-production-pipeline)。面向人类的工作区概览见 [blender/README.md](../blender/README.zh.md)。

当前约定是：把可编辑的 `.blend` 源文件与可复现的建模脚本保存在 `blender/` 下，再把经过检查的运行时导出文件以 glTF 2.0 二进制（`.glb`）格式放在 `public/models/` 下。这只是脚手架约定，不是已批准的素材清单或最终美术规格。

修改模型前，先检查实时场景并记录视觉基线。在 Blender 中做范围明确的编辑，用场景数据与渲染视图核对几何和取景，保存源文件，并在报告完成前验证导出的模型。实时智能体会话在工具可用时使用 `mcp__blender__*`；付费生成器需要明确批准。核心规则位于 [blender/AGENTS.md](../blender/AGENTS.md#blender-modeling)，不在纯指针技能中。脚手架维护不应提交测试模型或场景内容。
