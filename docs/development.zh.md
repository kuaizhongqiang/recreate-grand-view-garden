# 开发指南

[English](development.md) | 中文

本指南介绍最小 Web 脚手架与 Blender 在智能体辅助建模中的角色，不定义场景内容、美术方向或已批准的策划基线。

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

## 当前脚手架

页面有意只包含中性占位说明与空的 Three.js 视口。目前没有任何园林、建筑、角色或其他场景素材，中性占位配色也不代表最终美术方向。

| 路径 | 作用 |
| --- | --- |
| `index.html` | HTML 外壳与占位说明 |
| `src/main.ts` | TypeScript 入口 |
| `src/viewport.js` | 通过 JSDoc 接受类型检查的纯 JavaScript 视口初始化代码 |
| `src/styles.css` | 中性布局样式 |
| `vite.config.ts` | Vite 构建配置 |
| `tsconfig.json` | TypeScript 与 JavaScript 类型检查配置 |
| `blender/` | 预留的可编辑 Blender 源素材位置 |
| `public/models/` | 预留的运行时模型导出位置，由 Vite 静态提供 |

`tsconfig.json` 开启了 `allowJs` 与 `checkJs`，因此 TypeScript 也会检查纯 JavaScript 文件。新增纯 JavaScript 模块时请继续用 JSDoc 标注类型，不要关闭这些检查。

## 依赖

| 包 | 类型 | 用途 | 许可证 |
| --- | --- | --- | --- |
| `three` | 运行时 | 空视口使用的 Three.js 渲染器 | MIT |
| `vite` | 开发 | 开发服务器与生产打包 | MIT |
| `typescript` | 开发 | TypeScript 与 JSDoc 类型检查 | Apache-2.0 |
| `@types/three` | 开发 | Three.js 的 TypeScript 类型声明 | MIT |

精确解析的版本记录在 `package.json` 与 `package-lock.json` 中。新增依赖时，Pull Request 必须说明明确需求、许可证与维护理由；不要为了小功能引入庞大依赖。

## 验证

```text
npm test
npm run check
npm run build
```

`npm test` 运行校验器测试。`npm run check` 运行 TypeScript 检查、双语文档检查与仓库策略检查。生产构建是额外的验证步骤。CI 在 `repository-policy` 任务中安装锁定依赖并检查构建。

## Blender 建模工作流

Blender 是面向智能体的三维建模中间平台。仓库技能入口 [`.agents/skills/blender-modeling/SKILL.md`](../.agents/skills/blender-modeling/SKILL.md) 是指针，指向 `AGENTS.md` 中完整的 [Blender 建模规则](../AGENTS.md#blender-modeling)。

当前约定是：把可编辑的 `.blend` 源文件与可复现的建模脚本保存在 `blender/` 下，再把经过检查的运行时导出文件以 glTF 2.0 二进制（`.glb`）格式放在 `public/models/` 下。这只是脚手架约定，不是已批准的素材清单或最终美术规格。

修改模型前，先检查实时场景并记录视觉基线。在 Blender 中做范围明确的编辑，用场景数据与渲染视图核对几何和取景，保存源文件，并在报告完成前验证导出的模型。实时智能体会话在工具可用时使用 `mcp__blender__*`；付费生成器需要明确批准。核心规则位于 [AGENTS.md](../AGENTS.md#blender-modeling)，不在纯指针技能中。脚手架维护不应提交测试模型或场景内容。
