# 校验、策略与浏览器验证工具

[English](README.md) | 中文

`scripts/` 目录包含无额外依赖的 Node.js 校验器与测试，用于保持文档、治理规则、UI 素材与阶段 1 内容契约一致；同时包含验证构建后阶段 1 环境的本地浏览器套件。校验器及其 Node 测试通过 npm 在本地运行，也运行在必需的 Repository Gate 任务中；浏览器套件属于本地检查，不纳入必需 CI。

## 脚本

| 路径 | 用途 |
| --- | --- |
| `scripts/bilingual-docs.mjs` | 发现范围内的人类文档；校验语言切换、链接、结构镜像与自动生成的一致性记录。 |
| `scripts/check-bilingual-docs.mjs` | 检查、列出并记录双语文件组的命令行入口。 |
| `scripts/repository-policy.mjs` | 校验必需文件、锁定依赖、工作流固定版本、emoji 禁令、分层智能体手册、技能指针与 UI 素材。 |
| `scripts/check-repository-policy.mjs` | 仓库策略检查的命令行入口。 |
| `scripts/asset-data.mjs` | 无依赖的 JSON Schema 子集校验器与跨记录检查，覆盖资产目录、编号表、抽取输出、摆放种子、院落局部与全园帧坐标、依据指针与开口适配规则。 |
| `scripts/check-asset-data.mjs` | `npm run check` 与 `npm run check:assets` 使用的资产数据检查命令行入口。 |
| `scripts/extract-asset-evidence.mjs` | 按院落别名、章节段落提示与物品关键词检索固定语料，写出抽取候选与校对报告。 |
| `scripts/build-asset-catalog.mjs` | 把原著候选与 v0.5 院落对象合并为资产目录，并在编号表中分配不可改写的业务编号。 |
| `scripts/seed-asset-placements.mjs` | 把 v0.5 院落数据中的家具、树木、山石、种植区与竹子点位转换为各场景摆放种子与摆放覆盖率报告。 |
| `scripts/tests/` | 双语文档、仓库策略、资产数据契约与失败路径、UI 令牌与美术元数据、文档截图，以及阶段 1 内容、输入、世界、设置、UI 与集成行为的 Node 测试套件。 |
| `scripts/e2e/stage1-e2e.mjs` | 从默认入口走的阶段 1 主浏览器验收流程：加载、Start、漫游、门洞与路线列表切换、占位对白与查看、设置、暂停、返回与结束旅程。 |
| `scripts/e2e/stage1-reliability.mjs` | 本地可靠性套件：内容与切换失败、重试、重复切换与输入清理、损坏或不可用的设置存储、WebGL 失败与内存趋势。 |
| `scripts/e2e/stage1-accessibility.mjs` | 本地键盘与可访问性套件：焦点顺序与恢复、对话框语义、减少动效、可访问名称与状态，以及 `1280x720`、`1440x900` 与 `1920x1080` 下的布局检查。 |
| `scripts/e2e/static-smoke.mjs` | 域名根路径与 `/garden` 子路径下的构建冒烟：相对资源与内容 URL、阶段 1 入口，以及保留的原型与 Shader 预览。 |
| `scripts/e2e/stage1-perf.mjs` | 硬件 WebGL 性能基线：`1920x1080` 下的启动采样、帧时间、场景切换时间，以及内存与资源趋势。 |
| `scripts/e2e/asset-measure.mjs` | 面向 `?preview=measure` 的硬件 WebGL glTF 测量工具：加载单元与 LOD 清单，应用流式档位与院落滞回，并在 `1920x1080` 下记录 `renderer.info` 指标、按视图与按单元的 `instanceCount`、`scatterDrawCalls`、`scatterTriangles`（只统计来自实例化网格与名称含 `scatter` 节点的摆放实例，排除结构网格）、纹理估算、glb 体积、院落 LOD0 导出集合体积与帧采样；它把清单 `instances` 声明与观测值核对，并断言参考机匹配、帧率下限、聚合、每单元、地形共享纹理、院落实例与摆放三角面、导出集合与模型体积预算以及清单来源信息；区分流程（`measurementOk`）、预算（`budgetOk`）与 `baselineEvidence`，在缺失 #97、#99、#101 产物时报告，`--fixture` 在 `test-results/` 下运行包含结构网格与散布网格的临时夹具自测。 |
| `scripts/e2e/static-server.mjs` | 用于 `dist/` 的无额外依赖本地静态服务器，可选挂在 URL 前缀下或附加挂载目录；由冒烟、阶段 1 与测量套件共用。 |
| `scripts/e2e/browser.mjs` | 共享的已安装桌面 Edge 或 Chrome 启动器，支持 `GVG_BROWSER_PATH` 覆盖与显式软件 WebGL 选项。 |
| `scripts/e2e/checks.mjs` | 可靠性/可访问性共享套件：CLI 解析、场景执行、诊断、JSON 报告与失败截图。 |
| `scripts/e2e/stage1-captures.mjs` | 可选的文档截图辅助脚本，用于已登记的阶段 1 截图及其素材清单条目；它不是验证套件。 |

## 命令

在仓库根目录运行：

```text
npm test
npm run check
npm run check:docs
npm run check:repo
npm run check:assets
npm run assets:extract
npm run assets:catalog
npm run assets:placements
npm run i18n:record -- README.md
npm run build
```

`npm test` 运行所有 Node 测试，包括针对当前仓库的策略与语料断言，以及阶段 1 的单元与契约测试套件。`npm run check` 合并执行 TypeScript、双语文档、仓库策略与资产数据检查。`npm run i18n:record -- <source.md>` 只会在双语文件都更新后重新生成指定文件组的一致性记录。必需 CI 在 `repository-policy` 中运行锁定安装、`node --test`、生产构建与完整检查，并在 `bilingual-docs` 中运行文档检查。

## 浏览器验证

以下命令会先构建 `dist/`，再针对本地提供的构建产物运行对应套件：

```text
npm run test:e2e
npm run test:reliability
npm run test:a11y
npm run test:smoke
npm run test:perf
npm run test:measure
```

前置条件为 Node.js 22.12 或更高版本，以及 Windows 上已安装的桌面版 Microsoft Edge 或 Google Chrome。`playwright-core` 是随 Playwright 维护、采用 Apache-2.0 的仅开发依赖；它通过已安装浏览器的可执行文件路径驱动它，不下载浏览器，不向运行时或产物加入代码，也不收集遥测。默认使用 Edge：例如向 `npm run test:e2e` 传入 `-- --browser=chrome` 可选择 Chrome，也可通过 `GVG_BROWSER_PATH` 指定其他已安装的可执行文件。`stage1-perf.mjs` 还接受 `--samples=1` 至 `--samples=10`。`asset-measure.mjs` 接受 `dist/` 下的 `--manifest=<url-path>`（默认 `/measurement/manifest.json`）、用于临时自测的 `--fixture` 与 `--sample-ms=<ms>`；它会写出 `test-results/asset-measure-report.json`，缺少清单时记录缺失的 #97、#99 与 #101 产物。清单单元可声明可选的 `instances` 元数据（`count`、`scatterDrawCalls`、`scatterTriangles`），由解析器校验；存在时必须等于观测值，不一致会使实例核对断言失败，缺省时以观测值为准。预览只从实例化网格（`EXT_mesh_gpu_instancing` / Three.js `InstancedMesh`）与名称含 `scatter`（不区分大小写）的节点下的网格观测 `instanceCount`、`scatterDrawCalls` 与 `scatterTriangles`；结构网格贡献为零。每类型 ≤ 400 实例上限与摆放清单计数由院落摆放与地编回写报告负责；测量报告记录观测到的按单元数值作为交叉核对证据。在 artifact 模式下，`passed` 要求全部流程断言、硬件 WebGL、参考机匹配、聚合帧预算（三角面、draw call、纹理内存）、地形共享纹理集 ≤ 64 MiB、每单元三角面、draw call（网格/材质组估算）与纹理预算、院落 LOD0/LOD1 每场景实例上限 ≤ 400 与由 `scatterTriangles` 得出的 LOD0 摆放三角面总和 ≤ 24,000、院落 LOD0 导出集合体积 ≤ 40 MiB、单个 glb 体积 ≤ 8 MiB、帧率下限（`avgFps >= 30` 且 `p95Ms <= 33.33`）与清单 `baseVersion`/`sourceRevision` 来源信息全部满足；`measurementOk` 只覆盖可运行流程，`budgetOk` 只覆盖预算断言（含 glb 与导出集合体积），`baselineEvidence` 仅在 artifact 模式 PASS 且两者均为真时为真。夹具模式的 PASS 只是自测，绝不作为基线证据。夹具模型只在 `test-results/` 下生成，绝不提交，也不作为基线性能证据报告。

默认使用硬件 WebGL。设置 `GVG_E2E_SOFTWARE=1` 可为非性能检查显式启用软件 WebGL；性能基线拒绝在软件模式下运行，因为其数值必须来自硬件渲染器。报告、截图与 HTML 失败快照写入被 git 忽略的 `test-results/`，不得提交。浏览器套件属于本地检查，不纳入必需 CI；CI 只运行 Node 检查与构建。

## 检查内容

- 双语文件组：根治理文档、任意目录深度的 `README.md` 与 `docs/` 下的所有 Markdown 文件，都必须同时存在 `.md`、`.zh.md` 与 `.i18n.yaml`，且结构镜像、哈希匹配。
- 分层手册：任意深度的 `AGENTS.md` 都必须是合规英文正文，中文只能出现在行内代码或围栏示例中。`.agents/` 只能包含纯指针技能存根，其目标必须解析到现有手册的 H2。
- 仓库策略：必需文件、MIT 元数据、依赖与构建脚本、工作流 Action 的固定提交 SHA、工作流只读权限与 no-emoji 规则必须保持有效。
- UI 完整性：测试校验路由定义、主题令牌对等、令牌使用、素材清单校验和、提示词来源记录与主题变体。
- 资产数据整理：测试校验两个资产 Schema、编号表语法、唯一性与必填 `key`、抽取候选与分离的 `text`/`inferred` 依据、多院别名歧义与存疑项、摆放种子与 `local_core` 及已知场景的关系、可选全园帧摆放相对总平面 `boundary` 与院落核心的范围、`fill` 参照路径与 JSON 指针、资产目录与摆放的依据指针和引文、模型导出路径与源路径约定及 LOD 后缀匹配、`lodSwitchDistance` 边界、开口适配覆盖率与生成器确定性，并为每条拒绝路径提供失败用例。
- 阶段 1 契约与逻辑：Node 套件校验内容包及其跨记录对齐、输入上下文与移动映射、碰撞与越界恢复、设置默认值与恢复、UI 视图模型与集成路径。
- 浏览器套件：本地 Playwright Core 运行覆盖阶段 1 主验收流程、失败与恢复路径、键盘可访问性、阶段 1 及保留预览在域名根路径与 `/garden` 子路径下的静态构建冒烟、加载、帧时间与内存基线，以及测量预览的流式档位、LOD 切换、指标、排除结构网格后的按视图与按单元实例/散布计数、清单声明核对、帧采样与基线门禁断言（含缺失产物报告）。

## 修改检查

- 每项新的校验器行为都要同时添加通过用例与失败用例。
- 从根本原因修复失败门禁；不得为了通过而删除测试、弱化校验器或针对某个路径屏蔽错误。
- 测试必须隔离在临时目录或仓库副本中，绝不修改工作区。
- 保持浏览器套件只在本地运行：不得提交 `test-results/` 产物、下载或提交浏览器、修改应用内容、调用真实服务或使用凭证。
- 优先等待状态或 DOM 条件而非固定休眠；默认使用硬件 WebGL，软件 WebGL 必须显式启用；性能套件保持仅限硬件。
- 复用 `scripts/e2e/` 中的共享套件代码；报告名称、选项或前置条件变化时，在同一次变更中更新这些指南。
- 规则契约变化时，在同一次变更中更新[文档契约](../docs/AGENTS.md)与贡献者指南。

## 相关指南

- [参与贡献指南](../CONTRIBUTING.zh.md)：变更流程、提交格式与审核预期。
- [双语文档契约](../docs/i18n/README.zh.md)：完整的三文件配对规则。
- [开发指南](../docs/development.zh.md)：本地配置、依赖与验证。
- [Web 界面指南](../src/README.zh.md)：阶段 1 默认入口、模块地图、保留预览与本地测试命令。
- [scripts/AGENTS.md](AGENTS.md)：校验器维护的智能体规则。
