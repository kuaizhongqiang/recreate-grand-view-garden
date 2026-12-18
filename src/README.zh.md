# Web 界面

[English](README.md) | 中文

`src/` 目录包含 Vite 应用，用于渲染可交互、仅支持横向桌面的 UI 原型，以及独立的临时 shader 预览。两者都是可供评审的视觉方向、信息层级与交互模式提案，尚不是可游玩的 3D 客户端、Windows 外壳或最终美术规范。

## 文件地图

| 路径 | 职责 |
| --- | --- |
| `src/main.ts` | TypeScript 入口；挂载原型，或在 `?preview=shader` 时按需加载 shader 预览。 |
| `src/shader-preview/` | 独立的 Three.js 预览：查询辅助函数、调色板、三渲二明暗与阴影贴图 GLSL、屏幕空间合成、程序化场景、控件与令牌驱动样式。 |
| `src/ui/app.ts` | 四条路由的渲染器、评审控件、主题切换、令牌面板与图层面板。 |
| `src/ui/router.js` | 带 JSDoc 类型的纯 JavaScript hash 路由与别名处理。 |
| `src/ui/icons.ts` | 唯一的 Lucide 图标渲染入口，使用具名导入。 |
| `src/ui/content.ts` | 临时的地点、风物热点、对白与功能标签。 |
| `src/styles/tokens.css` | 共享语义令牌与完整的 `dark` / `light` 主题块。 |
| `src/styles/mockup.css` | 由令牌驱动的横向桌面布局与组件样式。 |
| `src/viewport.js` | 为以后三维集成保留的空 Three.js 视口；原型不挂载它。 |

## 主题、路由与组件

- 主题：`dark`（`玄夜`）与 `light`（`晨笺`）会同步改变插画、表面、文字、控件与状态；选择保存在本地存储，并接受 `?theme=dark` 或 `?theme=light` 覆盖。
- 路由：`#/start`、`#/mainMap`、`#/insideMap` 与 `#/dialogMap`，路由支持连字符别名与大小写混合。
- 预览入口：`?preview=shader` 按需加载独立的 Three.js shader 预览；它不是第五条原型路由，上述四条路由保持不变。
- 组件：通过 `data-component` 暴露 `start`、`main`、`tipsPanel`、`personDialog`、`infoFloat`、`functionFloat` 与 `miniMapFloat`。
- 评审控件：顶部栏切换路由、主题、令牌面板与组件图层；它们属于原型工具，不是游戏内生产界面。

## 运行与验证

在仓库根目录启动开发服务器：

```text
npm ci
npm run dev
```

Vite 会打印本地地址。请在横向桌面视口打开。已审查的宽度为 `1280x720`、`1440x900` 与 `1920x1080`。

运行确定性检查：

```text
npm test
npm run check
npm run build
```

## 本地规则

- 在 `src/styles/tokens.css` 中编辑视觉令牌；组件 CSS 只消费令牌，不直接写颜色字面量。
- 通过 `lucide` 的具名导入使用 Lucide；不要用 emoji 或未获许可的字形替代图标。
- 任何新增或替换的插画都要登记到 `public/images/ui/manifest.json`，并同步更新校验和与尺寸。
- 面向智能体的实现规则见 [src/AGENTS.md](AGENTS.md)。

## 相关指南

- [根项目 README](../README.zh.md)：产品概览、截图、快速开始与仓库地图。
- [UI 原型指南](../docs/ui-mockup.zh.md)：路由、组件、主题、评审控件与美术来源记录。
- [Shader 预览指南](../docs/shader-preview.zh.md)：预览入口、场景元素、控件、代码地图与验证边界。
- [开发指南](../docs/development.zh.md)：前置条件、依赖表、验证与 Blender 工作流。
- [src/AGENTS.md](AGENTS.md)：Web 应用的智能体手册。
