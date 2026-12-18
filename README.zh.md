# 大观园

[English](README.md) | 中文

**一个开放源代码、面向浏览器的《红楼梦》大观园重塑项目。**

大观园正在现代 Web 技术栈上构建一座可探索的 3D 园林。当前仓库提供可交互的横向桌面界面原型，为项目确立视觉语言、信息架构与工程标准。

## 界面预览

| 玄夜主题：卷首 | 晨笺主题：游园图 |
| --- | --- |
| ![玄夜主题的大观园卷首界面](docs/assets/start-dark.webp) | ![晨笺主题的交互式游园图](docs/assets/mainMap-light.webp) |
| 原创主视觉、篆印字体与主要入口。 | 评审提案中的地点标记、情境指引、方位小图与功能栏。 |

## 当前状态

> **当前阶段：界面原型、Shader 预览与启动期基础。** 仓库包含可交互的 UI 原型、用于材质评审的临时 `?preview=shader` WebGL 小场景、固定来源的 120 回文献语料，以及叙事数据模型提案。项目尚不包含可游玩的漫游园林、已批准的策划基线、Windows 外壳、后端或已发布版本。原型中的地点标签、对白与视觉数值仍是评审提案。

## 仓库现有内容

| 领域 | 当前可用内容 |
| --- | --- |
| 交互原型 | 四条 hash 路由、七个具名组件、可选地点与风物热点、键盘对白回应，以及已在 `1280x720`、`1440x900` 与 `1920x1080` 下审查的横向桌面布局。 |
| Shader 预览 | 位于 `?preview=shader` 的临时三渲二 WebGL 试验，以带有大尺寸颜料晕染的三阶色块、柔和滤波的方向光投射及接受阴影和分层手工纸质感为主，包含由蓝到暖的天空、两色山脊、水榭、竹林、荷塘、山石与石板小径，以及三套色调、镜头预设和风力、水波、云量、阴影、墨线、纸纹实时控件。 |
| 设计系统 | 两套完整主题共享同一语义令牌集，并提供实时令牌面板与图层面板。 |
| 美术素材 | 七张原创 AI 辅助插画，包含明暗两套主题的三组场景与一张人物肖像；每张图均记录提示词、模型、许可证、尺寸与校验和。 |
| 文献数据 | 带校验值的 120 回繁体原文语料，以及叙事数据的 JSON Schema 提案与空模板。尚未填入人物、事件或地点记录。 |
| 3D 基础 | Vite + TypeScript + JavaScript + CSS + HTML 与 Three.js。预览按需加载场景；默认 UI 原型路由保持不变，`src/viewport.js` 仍保留但未挂载。 |
| 建模 | 已记录 Blender 检查、建模、导出与来源记录约定，供智能体辅助工作使用。目前尚未提交 `.blend` 源文件或 `.glb` 模型。 |
| 策划 | 文献与数据模型指南是首份策划输入。整体路线图、场景清单、建筑布局、剧本与最终美术规范仍未获批。 |

## 快速开始

需要 Node.js 22.12 或更高版本、npm 与 Git。克隆仓库并启动开发服务器：

```text
git clone https://github.com/kuaizhongqiang/recreate-grand-view-garden.git
cd recreate-grand-view-garden
npm ci
npm run dev
```

在横向桌面视口打开 Vite 打印的本地地址。使用顶部评审条切换路由、`玄夜` / `晨笺` 主题、令牌面板与图层；`?theme=light#/mainMap` 是便捷的直接评审链接。若要改为查看 shader 小场景，请在本机 URL 后加上 `?preview=shader`。

运行本地验证：

```text
npm test
npm run check
npm run build
npm run preview
```

## 仓库地图

| 路径 | 职责 |
| --- | --- |
| `src/` | UI 原型与 shader 预览的 Vite 应用代码，包括路由、组件、图标、主题令牌与交互。见 [Web 界面指南](src/README.zh.md)。 |
| `src/styles/` | 语义设计令牌、完整的明暗主题块，以及由令牌驱动的原型样式。 |
| `scripts/` | 无额外依赖的 Node.js 校验器与测试，覆盖文档、策略与 UI 完整性。见 [校验工具指南](scripts/README.zh.md)。 |
| `data/` | 固定来源的文献语料与叙事目录 Schema 提案。见[文献数据指南](docs/data-model.zh.md)。 |
| `public/images/ui/` | 生成插画、来源记录清单与 [美术素材指南](public/images/ui/README.zh.md)。 |
| `docs/` | 产品、UI、开发与双语文档指南，入口见[文档索引](docs/README.zh.md)。 |
| `blender/` | 为可编辑源文件与可复现建模脚本预留的工作区。见 [Blender 指南](blender/README.zh.md)。 |
| `public/models/` | 经评审并由 Vite 提供的模型导出运行时预留位置；当前只有占位文件。 |
| `.github/` | Repository Gate 工作流、拉取请求模板、Issue 表单、代码所有者与 Dependabot 配置。 |

## 工程标准

可信的开源项目不止于精致的界面。本仓库把视觉质量、许可证合规与可复现性都落实为可测试的要求：

- **可复现构建。** Node.js 要求声明在 `package.json` 中，依赖锁定于 `package-lock.json`，所有安装从 `npm ci` 开始。
- **必需的评审门禁。** 每个拉取请求都会运行 `bilingual-docs` 与 `repository-policy`；策略任务会安装锁定依赖、运行测试、构建应用并执行完整检查。`main` 受保护，且只接受压缩合并。
- **令牌驱动的视觉系统。** 两套主题暴露相同的语义令牌，引用的令牌必须有定义，组件样式不得直接引入颜色字面量。
- **可追溯的素材与依赖。** 项目采用 MIT 许可证与 ISC 许可的 Lucide 图标，将工作流 Action 固定到完整提交 SHA，并在 [UI 美术清单](public/images/ui/manifest.json)与 [README 截图清单](docs/assets/manifest.json)中记录素材、提示词、尺寸与校验和。
- **服务人类与智能体的文档。** 人类指南同时维护英文、中文与自动生成的一致性记录。AI 智能体先阅读 [AGENTS.md](AGENTS.md)，再按所修改的路径加载目录级手册。

## 参与贡献

提交变更前，请阅读 [CONTRIBUTING.md](CONTRIBUTING.zh.md) 与 [GOVERNANCE.md](GOVERNANCE.zh.md)。如果使用 AI 编程代理，请先让它阅读 [AGENTS.md](AGENTS.md)，以便加载适用的本地手册。正式项目内容不得包含 emoji；界面图标使用锁定且采用 ISC 许可证的 Lucide 库。安全问题的私下报告方式见 [SECURITY.md](SECURITY.zh.md)。

## 许可证

本项目以 [MIT 许可证](LICENSE)发布，版权所有者为 `kuaizhongqiang`。`LICENSE` 保留标准英文法律文本，不翻译、不改写；若其他说明与其不一致，以 `LICENSE` 为准。第三方声明与素材来源记录保存在相应清单与指南中。

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
