# 文档索引

[English](README.md) | 中文

本索引帮助贡献者找到面向人类的项目文档。每份范围内的文档都同时维护英文源文件、简体中文对应文件与自动生成的一致性记录。

## 从这里开始

- [项目 README](../README.zh.md)：产品概览、保留原型截图、快速开始、仓库地图与工程标准。
- [参与贡献](../CONTRIBUTING.zh.md)：本地配置、变更流程、文档要求与审核流程。
- [治理规则](../GOVERNANCE.zh.md)：角色、分支模型、合并门禁与管理员旁路政策。
- [安全策略](../SECURITY.zh.md)：如何私下报告安全漏洞。

## 设计与实现

- [UI 原型指南](ui-mockup.zh.md)：横向路由、组件、主题、令牌、评审控件与美术来源记录。
- [Shader 预览指南](shader-preview.zh.md)：独立的 `?preview=shader` 场景、带大尺寸颜料晕染的三阶三渲二材质、柔和滤波的方向光投射及接受阴影、克制的轮廓与分层手工纸合成阶段、控件、代码地图与验证边界。
- [开发指南](development.zh.md)：本地命令、阶段 1 默认入口与预览、Web 脚手架、依赖、浏览器验证与 Blender 工作流。
- [文献语料与叙事数据模型](data-model.zh.md)：固定来源、导入文本结构、JSON Schema、空模板与扩展边界。
- [资产数据模型](asset-data-model.zh.md)：已落地的三层资产数据——类型目录、按院落摆放清单、依据类型、模型与 LOD 登记、坐标系与校验。
- [资产编号体系](asset-code-registry.zh.md)：业务编号语法、类别前缀、编号表文件、分配规则与当前覆盖。
- [资产填充规则](asset-fill-rules.zh.md)：文本抽取之后补齐的顺序、记录模板、校验规则、状态流转与参照候选清单。
- [资产制作流水线（策划基线）](asset-production-pipeline.zh.md)：已确定的院落与园子七阶段流水线、设门、统一高程与水面公共底座、简模批产、Y2 试点、共享类型与精模规则、运行时分区、性能预算与里程碑验收基线。
- [三维资产生产前置决策](asset-prerequisite-decisions.zh.md)：已记录的临时美术方向、白模假设、按 v0.5 权威数据处理水系、全园遗留项、类型尺寸、证据覆盖、实例预算与未引用类型范围决策。
- [大观园总平面定稿包 v0.5](garden-plan/README.zh.md)：导入的 v0.5 总平面定稿包、来源、效力与冲突优先级、坐标与装配约定，以及包内仍开放的条目。
- [双语文档契约](i18n/README.zh.md)：三文件配对模型、范围、翻译规则与一致性记录。
- [截图清单](assets/manifest.json)：文档截图的来源、作者、许可证、采集视口、路由、主题、字节数与校验和，包括保留的原型截图与已登记的阶段 1 功能验证截图。

## 功能开发策划（阶段 1）

以下提案文档组是「开发功能」工作流的策划基线，当前只覆盖阶段 1「漫游 + 简单交互」；后续方向只保留扩展边界。已实现的默认入口、阶段 1 模块地图、验证命令与当前边界记录在 [Web 界面指南](../src/README.zh.md)、[校验与浏览器工具指南](../scripts/README.zh.md) 与 [开发指南](development.zh.md) 中；这套策划文档仍是阶段 1 范围与契约的参考。

- [功能开发策划总纲](feature-development/README.zh.md)：状态、范围、文档地图与 GitHub 跟踪。
- [范围与扩展边界](feature-development/01-scope-and-boundaries.zh.md)：阶段 1 功能开发负责什么、不做什么，以及给后续方向留下的边界。
- [功能架构](feature-development/02-architecture.zh.md)：分层、运行流程、模块、设计规则与扩展点。
- [阶段 1 功能规格](feature-development/03-stage1-functional-specs.zh.md)：Must 需求、验收信号与参考验收脚本。
- [数据与内容契约](feature-development/04-content-contracts.zh.md)：单一真源、标识、内容词汇、坐标、设置与校验。
- [质量、交付与决策](feature-development/05-quality-delivery-decisions.zh.md)：质量基线、验证、完成定义、里程碑、工作包、风险与待决策问题。
- [功能验证环境设计与开发](feature-development/06-dev-sandbox.zh.md)：功能开发先于正式三维地编时使用的自建最小三维环境——定位、场景拓扑、占位内容、搭建方式、验收与边界。
- [阶段 1 验收报告](feature-development/stage1-acceptance-report.zh.md)：`testOnly` 功能验证环境上 FD-M1 与 FD-M2 的软件验收证据，涵盖需求结果、自动化运行、基线与边界。

## 目录指南

| 路径 | 本地指南 |
| --- | --- |
| `src/` | [Web 界面 README](../src/README.zh.md)说明阶段 1 默认入口、模块地图、保留原型的主题与路由，以及本地验证。 |
| `scripts/` | [校验与浏览器工具 README](../scripts/README.zh.md)梳理双语与策略检查、阶段 1 浏览器套件、前置条件与产物。 |
| `blender/` | [Blender 工作区 README](../blender/README.zh.md)说明源文件与运行时导出布局及交付预期。 |
| `public/images/ui/` | [UI 美术素材 README](../public/images/ui/README.zh.md)汇总生成插画及其来源记录清单。 |
| `docs/garden-plan/` | [大观园总平面指南](garden-plan/README.zh.md)说明导入的 v0.5 定稿包、来源与坐标约定。 |

## 智能体手册

上方的人类指南提供双语对照。智能体手册使用纯英文，并放在其管辖工作的附近。

| 手册 | 范围 |
| --- | --- |
| [根 AGENTS.md](../AGENTS.md) | 项目级优先级、不可协商规则、工作循环与仓库管理。 |
| [docs/AGENTS.md](AGENTS.md) | 文档配对、翻译与文档素材规则。 |
| [src/AGENTS.md](../src/AGENTS.md) | 阶段 1 运行时、Web 脚手架、保留的 UI 原型、图标使用与验证规则。 |
| [scripts/AGENTS.md](../scripts/AGENTS.md) | 校验器职责、浏览器套件规则与失败路径测试。 |
| [blender/AGENTS.md](../blender/AGENTS.md) | Blender 检查、建模、导出与来源记录。 |
| [public/images/ui/AGENTS.md](../public/images/ui/AGENTS.md) | 生成插画来源记录与清单维护。 |

## 维护文档

- 同时更新英文文件、中文对应文件与重新生成的一致性记录。不要手工修改 `.i18n.yaml` 中的哈希值。
- 任意目录深度的 `README.md` 都在配对范围内。请在同一个变更中补充它的两个兄弟文件。
- 遵循 [docs/AGENTS.md](AGENTS.md)，了解范围、术语、结构镜像与校验命令。
