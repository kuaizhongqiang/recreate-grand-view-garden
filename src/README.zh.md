# Web 界面

[English](README.md) | 中文

`src/` 目录包含默认阶段 1 第一人称功能验证环境、两个保留视觉预览（仅支持横向桌面的 UI 原型与临时 Shader 预览）以及由 `?preview=measure` 选择的开发测量预览的 Vite 应用。阶段 1 环境用基本体几何与 `testOnly` 占位内容验证漫游与简单交互；它不是最终美术、正式场景内容、Windows 外壳或生产游戏。UI 原型与 Shader 预览仍是视觉方向、信息层级与交互模式的可评审提案；测量预览是用于加载 glb 产物并记录基线指标的开发工具。

## 文件地图

| 路径 | 职责 |
| --- | --- |
| `src/main.ts` | 入口；选择默认阶段 1 应用、`?preview=mockup` 的原型、`?preview=shader` 的按需加载 Shader 预览，或 `?preview=measure` 的按需加载开发测量预览。 |
| `src/stage1/main.ts` | 阶段 1 入口；导入阶段 1 样式表并导出 `mountStage1App`。 |
| `src/stage1/app/controller.ts` | 应用协调器：加载与 Start 流程、场景切换、交互分发、面板、重试与错误处理，以及资源释放。 |
| `src/stage1/content/` | `types.ts`、`validate.ts` 与 `loader.ts`：内容契约类型、带错误定位的校验，以及可取消过期请求的异步内容包加载。 |
| `public/content/dev-sandbox/world.json` | `testOnly` 内容包，覆盖主沙盒与三个子场景：基本体布局、锚点、交互、占位对白、摆件与路线列表。 |
| `src/stage1/world/` | `blockout.ts`、`collision.ts` 与 `interaction.ts`：基本体几何构建器、碰撞与越界恢复，以及交互焦点与触发判定。 |
| `src/stage1/input/input.ts` | 第一人称键盘移动、指针锁定鼠标视角、输入上下文与控制指南数据。 |
| `src/stage1/settings/settings.ts` | 版本化的鼠标灵敏度本地存储设置（`gvg.stage1.settings`），含默认值、恢复与重置。 |
| `src/stage1/ui/` | `view.ts` 与 `stage1.css`：DOM 屏幕与面板、可见的验证环境标记、可访问焦点状态，以及令牌驱动样式。 |
| `src/shader-preview/` | 独立的 Three.js 预览：查询辅助函数、调色板、三渲二明暗与阴影贴图 GLSL、屏幕空间合成、程序化场景、控件与令牌驱动样式。 |
| `src/measure/` | 开发测量预览（`?preview=measure&manifest=<url>`）：查询辅助函数、纯函数分区流式加载与 LOD/清单规则、Three.js glTF 测量场景与令牌驱动样式；它加载地形与院落 glb 单元清单，应用基线流式档位，记录渲染与帧指标以及按视图与按单元的摆放实例数、散布 draw call 与散布三角面（来自实例化网格与名称含 `scatter` 的节点，排除结构网格），并与可选的清单 `instances` 元数据核对。 |
| `src/ui/app.ts` | 保留原型：四路由渲染器、评审控件、主题切换、令牌面板与图层面板。 |
| `src/ui/router.js` | 带 JSDoc 类型的纯 JavaScript hash 路由与别名处理。 |
| `src/ui/icons.ts` | 唯一的 Lucide 图标渲染入口，使用具名导入。 |
| `src/ui/content.ts` | 临时的地点、风物热点、对白与功能标签。 |
| `src/styles/tokens.css` | 共享语义令牌与完整的 `dark` / `light` 主题块。 |
| `src/styles/mockup.css` | 由令牌驱动的横向桌面布局与组件样式。 |
| `src/viewport.js` | 为以后三维集成保留的空 Three.js 视口；原型不挂载它。 |

## 阶段 1 流程与模块边界

默认入口无需任何预览查询参数即可运行阶段 1 功能验证环境。`?preview=mockup` 选择保留的 UI 原型，`?preview=shader` 按需加载临时 Shader 预览，`?preview=measure&manifest=<url>` 按需加载开发测量预览。四个入口相互独立，原型的 hash 路由不是阶段 1 路由。

- 流程：加载页进入 Start（漫游可用；RPG 与动画显示为尚未开放），再进入第一人称主沙盒。可通过门洞或路线列表到达怡红院、潇湘馆（林黛玉与紫鹃的占位对白）与贾母屋子（两件占位摆件），并返回主沙盒。漫游时可用暂停、帮助、设置与结束旅程。
- 交互与恢复：WASD 移动与指针锁定鼠标视角、碰撞与越界恢复、信息与对白面板、重试与错误状态，以及场景切换时的资源释放。鼠标灵敏度保存在本地存储的 `gvg.stage1.settings` 下。
- 内容：`src/stage1/content/` 在控制器使用内容包之前完成校验。`public/content/dev-sandbox/world.json` 中的每条记录都是 `testOnly` 占位数据，并显示可见的 `功能验证环境 · 非正式内容` 标记；正式美术、关卡设计、剧本与正式内容尚未开始。
- 模块边界：`controller.ts` 协调启动、场景生命周期、输入上下文、UI 状态与释放；`content/` 负责契约、校验与加载；`world/` 暴露确定性的基本体、碰撞与交互逻辑；`input/` 与 `settings/` 管理各自状态；`ui/view.ts` 根据视图模型渲染 DOM。`scripts/tests/` 中的 Node 测试直接覆盖纯模块。

## 保留的 UI 原型：主题、路由与组件

以下内容适用于由 `?preview=mockup` 选择的保留原型预览。

- 主题：`dark`（`玄夜`）与 `light`（`晨笺`）会同步改变插画、表面、文字、控件与状态；选择保存在本地存储，并接受 `?theme=dark` 或 `?theme=light` 覆盖。
- 路由：`#/start`、`#/mainMap`、`#/insideMap` 与 `#/dialogMap`，路由支持连字符别名与大小写混合。
- 预览入口：`?preview=mockup#/start` 选择这份保留原型；`?preview=shader` 按需加载独立的 Three.js Shader 预览。两个查询都不是原型的 hash 路由，上述四条路由保持不变。
- 组件：通过 `data-component` 暴露 `start`、`main`、`tipsPanel`、`personDialog`、`infoFloat`、`functionFloat` 与 `miniMapFloat`。
- 评审控件：顶部栏切换路由、主题、令牌面板与组件图层；它们属于原型工具，不是游戏内生产界面。

## 运行与验证

在仓库根目录启动开发服务器：

```text
npm ci
npm run dev
```

Vite 会打印本地地址。请在横向桌面视口打开；默认入口是阶段 1 功能验证环境。打开 `?preview=mockup#/start` 可查看保留原型。原型的已审查宽度为 `1280x720`、`1440x900` 与 `1920x1080`。打开 `?preview=measure&manifest=<url-path>` 并配合测量清单可使用开发测量预览；它加载 glb 单元，不是生产内容。

运行确定性检查：

```text
npm test
npm run check
npm run build
```

阶段 1 环境的浏览器验证会先构建 `dist/`，再针对本地提供的构建产物运行：

```text
npm run test:e2e
npm run test:reliability
npm run test:a11y
npm run test:smoke
npm run test:perf
```

这些命令需要本机已安装桌面 Edge 或 Chrome；Playwright Core 是仅用于开发的依赖，不会下载浏览器。可通过 `GVG_BROWSER_PATH` 指定其他已安装的可执行文件，例如向 `npm run test:e2e` 传入 `-- --browser=chrome`，并可用 `GVG_E2E_SOFTWARE=1` 为非性能套件启用软件 WebGL；性能基线需要硬件 WebGL。报告与失败截图写入被 git 忽略的 `test-results/`。这些属于本地检查，不纳入必需 CI。资产测量工具可用 `npm run test:measure` 运行，或用 `node scripts/e2e/asset-measure.mjs --fixture` 在 `test-results/` 下生成临时夹具自测；缺少清单时会把 #97、#99 与 #101 的产物列为缺失依赖。

## 本地规则

- 在 `src/styles/tokens.css` 中编辑视觉令牌；组件 CSS 只消费令牌，不直接写颜色字面量。
- 保持阶段 1 内容为 `testOnly` 并有可见标记；不要把基本体几何或占位对白呈现为最终美术或剧本，也不要绕过内容校验。
- 保持默认阶段 1 入口、原型预览、Shader 预览与开发测量预览相互独立；原型的 hash 路由不是阶段 1 路由。
- 通过 `lucide` 的具名导入使用 Lucide；不要用 emoji 或未获许可的字形替代图标。
- 任何新增或替换的插画都要登记到 `public/images/ui/manifest.json`，并同步更新校验和与尺寸。
- 面向智能体的实现规则见 [src/AGENTS.md](AGENTS.md)。

## 相关指南

- [根项目 README](../README.zh.md)：产品概览、截图、快速开始与仓库地图。
- [UI 原型指南](../docs/ui-mockup.zh.md)：路由、组件、主题、评审控件与美术来源记录。
- [Shader 预览指南](../docs/shader-preview.zh.md)：预览入口、场景元素、控件、代码地图与验证边界。
- [开发指南](../docs/development.zh.md)：前置条件、依赖表、验证与 Blender 工作流。
- [功能开发策划总纲](../docs/feature-development/README.zh.md)：阶段 1 策划文档集，包括范围、契约、质量预期与功能验证环境设计。
- [校验与浏览器工具指南](../scripts/README.zh.md)：校验器职责、浏览器套件、前置条件与产物。
- [src/AGENTS.md](AGENTS.md)：Web 应用的智能体手册。
