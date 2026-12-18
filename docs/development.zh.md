# 开发指南

[English](development.md) | 中文

本指南介绍当前 Web UI 原型、临时 shader 预览、本地验证与 Blender 在智能体辅助建模中的角色，不定义最终场景内容、最终美术方向或已批准的策划基线。

## 前置条件

- Node.js 22.12 或更高版本与 npm。
- Git；GitHub CLI 用于 Issue 与 Pull Request 操作，属于可选项。
- Blender 只在建模时需要。导出基线已在本机用 Blender 5.3.0 做冒烟验证，但仓库尚未锁定单一 Blender 版本。实时智能体控制还需要在智能体宿主中配置 Blender MCP 工具，并确保插件套接字正在运行。

## 安装与运行

安装 `package-lock.json` 锁定的版本，然后启动 Vite 开发服务器：

```text
npm ci
npm run dev
```

Vite 会打印浏览器中要打开的本地 URL。使用以下命令做类型检查、构建与预览生产包：

```text
npm run typecheck
npm run build
npm run preview
```

`npm run build` 先运行 TypeScript 检查，再由 Vite 写入 `dist/`。可复现安装从 `npm ci` 开始；只有在有意修改依赖时才运行 `npm install`，并提交更新后的 `package-lock.json`。

## 当前 Web 界面

默认入口渲染为 HTML 与 Windows 外壳提案的可交互横向 UI 原型，包含四条 hash 路由、所需界面组件与完整的明暗两套主题。加上 `?preview=shader` 会按需加载独立的临时 Three.js shader 预览，其中包含程序化天空、云、地形、植被、简易水榭、摆件与水面。它是用于材质评审的白模，不是可游玩园林或最终场景；`src/viewport.js` 仍保留且未使用。原型中的数值、地点名称与对白是评审提案，不是已定稿的设计规格。

| 路径 | 作用 |
| --- | --- |
| `index.html` | UI 原型的 HTML 外壳 |
| `src/main.ts` | TypeScript 入口；挂载原型或按需加载 shader 预览 |
| `src/ui/app.ts` | 四路由渲染、评审控件与主题交互 |
| `src/ui/router.js` | 通过 JSDoc 接受类型检查的纯 JavaScript hash 路由器 |
| `src/ui/icons.ts` | Lucide 具名图标导入与 SVG 图标渲染器 |
| `src/ui/content.ts` | 临时的地点、热点、对谈与功能内容 |
| `src/styles/tokens.css` | 共用设计令牌及完整的明暗两套主题块 |
| `src/styles/mockup.css` | 横向桌面原型的组件样式 |
| `src/styles.css` | 导入令牌与原型样式的样式入口 |
| `src/viewport.js` | 仍保留、通过 JSDoc 接受类型检查的空 Three.js 视口初始化代码 |
| `src/shader-preview/` | 独立的 Three.js 预览：查询辅助函数、调色板、三渲二明暗与阴影贴图 GLSL、屏幕空间合成、程序化场景、控件与样式 |
| `data/literature/hongloumeng/` | 固定来源的 120 回语料、回目记录与来源清单 |
| `data/schema/` | 叙事目录 Schema 提案与空集合模板 |
| `scripts/import-hongloumeng.mjs` | 针对固定上游语料的确定性导入脚本 |
| `vite.config.ts` | Vite 构建配置 |
| `tsconfig.json` | TypeScript 与 JavaScript 类型检查配置 |
| `public/images/ui/` | 生成的插画与 `manifest.json` 来源记录 |
| `blender/` | 预留的可编辑 Blender 源素材位置 |
| `public/models/` | 预留的运行时模型导出位置，由 Vite 静态提供 |

`tsconfig.json` 开启了 `allowJs` 与 `checkJs`，因此 TypeScript 也会检查纯 JavaScript 路由器与视口。新增纯 JavaScript 模块时请继续用 JSDoc 标注类型，不要关闭这些检查。

固定来源的文献语料与 Schema 位于 `data/` 下；[文献数据指南](data-model.zh.md)说明导入命令、来源与 Schema 边界。它们属于参考资料，不会打包进 UI 原型。

[Shader 预览指南](shader-preview.zh.md)说明 `?preview=shader`、程序化内容、控件与验证边界。预览按需加载，因此默认原型不会下载 Three.js 场景块。

## 依赖

| 包 | 类型 | 用途 | 许可证 |
| --- | --- | --- | --- |
| `three` | 运行时 | 用于临时 shader 预览与后续三维场景接入的 Three.js 运行时 | MIT |
| `lucide` | 运行时 | 通过 tree-shaking 具名导入使用的单一来源矢量界面图标 | ISC |
| `vite` | 开发 | 开发服务器与生产打包 | MIT |
| `typescript` | 开发 | TypeScript 与 JSDoc 类型检查 | Apache-2.0 |
| `@types/three` | 开发 | Three.js 的 TypeScript 类型声明 | MIT |

精确解析的版本记录在 `package.json` 与 `package-lock.json` 中。新增依赖时，Pull Request 必须说明明确需求、许可证与维护理由；不要为了小功能引入庞大依赖。

生成的插画是静态 WebP 文件。提示词、模型、生成模式、校验和与许可证记录在 `public/images/ui/manifest.json`；运行时、构建流程与仓库都不包含图片生成客户端或 API 密钥。

## 验证

```text
npm test
npm run check
npm run build
```

`npm test` 运行校验器测试。`npm run check` 运行 TypeScript 检查、双语文档检查与仓库策略检查。生产构建是额外的验证步骤。CI 在 `repository-policy` 任务中安装锁定依赖并检查构建。

## Blender 建模工作流

Blender 是面向智能体的三维建模中间平台。仓库技能入口 [`.agents/skills/blender-modeling/SKILL.md`](../.agents/skills/blender-modeling/SKILL.md) 是指针，指向目录级 [blender/AGENTS.md](../blender/AGENTS.md) 中完整的 [Blender 建模规则](../blender/AGENTS.md#blender-modeling)。面向人类的工作区概览见 [blender/README.md](../blender/README.zh.md)。

当前约定是：把可编辑的 `.blend` 源文件与可复现的建模脚本保存在 `blender/` 下，再把经过检查的运行时导出文件以 glTF 2.0 二进制（`.glb`）格式放在 `public/models/` 下。这只是脚手架约定，不是已批准的素材清单或最终美术规格。

修改模型前，先检查实时场景并记录视觉基线。在 Blender 中做范围明确的编辑，用场景数据与渲染视图核对几何和取景，保存源文件，并在报告完成前验证导出的模型。实时智能体会话在工具可用时使用 `mcp__blender__*`；付费生成器需要明确批准。核心规则位于 [blender/AGENTS.md](../blender/AGENTS.md#blender-modeling)，不在纯指针技能中。脚手架维护不应提交测试模型或场景内容。
