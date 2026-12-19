# 阶段 1 验收报告：功能验证环境

[English](stage1-acceptance-report.md) | 中文

> 结论：在 `testOnly` 功能验证环境上，FD-M1 与 FD-M2 的软件验收通过。FD-P1-01 至 FD-P1-13 与 FD-NFR-01 至 FD-NFR-06 均有可复现证据，没有已知阻断缺陷。正式美术、正式场景、正式剧本与阶段 2–4 未实施；正式内容切换回归未执行，触发条件见下文。机器可读采样摘要见 [stage1-evidence.json](stage1-evidence.json)。

## 环境与已验收构建

| 项目 | 记录 |
| --- | --- |
| 验收日期 | 2026-12-19 |
| 已验收实现提交 | `9c1c0f7adfce3f1e2e899ea5830d2396835cb2ed` |
| 操作系统 | Microsoft Windows 10 Pro，版本 10.0.19045，64 位 |
| 处理器与内存 | 12th Gen Intel Core i5-12490F（6 核 12 线程），63.84 GiB 内存 |
| 图形设备 | NVIDIA GeForce RTX 3060，驱动 32.0.16.1062；WebGL 2 经 ANGLE D3D11 使用硬件 GPU |
| 浏览器 | Microsoft Edge 159.0.4402.55；Google Chrome 159.0.8154.58（无头新式模式，Chromium 内核） |
| 视口 | 验收与性能基线为 1920×1080、devicePixelRatio 1；可访问性与布局另测 1280×720、1440×900、1920×1080 |
| 运行时 | Node.js v24.14.0；`package.json` 要求 `>=22.12.0` |
| 静态产物 | `npm run build` 生成 23 个文件、3,659,885 字节；核心脚本 `assets/index-DbR46b1b.js`、`assets/main-DYGwMjbC.js`、`assets/three.module-B_TAHMv6.js` |
| 内容版本 | `world-dev-sandbox` 的 `contentVersion 0.1.0`，4 个场景，全部为 `testOnly` 占位内容 |

## 实现入口与边界

- 默认入口打开阶段 1 第一人称功能验证环境：加载页 → Start 页 → 大观园主场景 → 潇湘馆、贾母屋子、怡红院三个子场景。开始页和常驻 HUD 均显示「功能验证环境 · 非正式内容」；`RPG` 与 `动画`按钮是原生禁用按钮并显示「尚未开放」。
- `?preview=mockup#/start` 保留原 UI 原型，`?preview=shader` 保留临时 shader 预览；两者与默认入口分离。静态构建使用相对 `base: './'`，内容包按 `document.baseURI` 解析，根路径与 `/garden/` 子路径均已实测。
- 内容、输入、碰撞、交互、界面与场景切换均由 `src/stage1/` 的通用模块与 `public/content/dev-sandbox/world.json` 驱动；玩法与呈现代码不硬编码 sandbox 人物、房间或对白 ID。[功能规格](03-stage1-functional-specs.zh.md)、[数据契约](04-content-contracts.zh.md)、[质量基线](05-quality-delivery-decisions.zh.md)与[验证环境设计](06-dev-sandbox.zh.md)是本验收的依据。

## 需求覆盖

| 需求 | 结论 | 实现位置与验证证据 |
| --- | --- | --- |
| FD-P1-01 进入、加载与失败恢复 | 通过 | 默认入口与 `/garden/` 子路径均由 `static-smoke` 验证加载页→Start→主场景；`stage1-e2e` 验证加载状态；`stage1-reliability` 验证缺失内容、重试与返回。 |
| FD-P1-02 第一人称移动与视角 | 通过 | `stage1-input.test.mjs` 覆盖 WASD、俯仰夹持、灵敏度与失焦清理；`stage1-e2e` 实测 W 前进、指针锁定鼠标视角及 1.75× 灵敏度实时生效；`stage1-reliability` 验证 blur、隐藏与锁丢失。 |
| FD-P1-03 碰撞、边界与恢复 | 通过 | `stage1-world.test.mjs` 覆盖直撞、贴墙滑动、角落、边界、大帧间隔防穿透、越界/非法位置恢复与圆形阻挡；绑定数据所有锚点与门均可站立。 |
| FD-P1-04 子场景交互命中与提示 | 通过 | `stage1-world.test.mjs` 覆盖距离、70° 朝向、遮挡、单一焦点与支撑物规则；`stage1-e2e` 与 `stage1-accessibility` 实测人物与摆件的可见提示和键盘激活。 |
| FD-P1-05 物品检视 | 通过 | `stage1-e2e` 实测贾母屋子瓶形摆件显示数据驱动的名称与占位说明、打开时禁止移动、Escape 关闭并恢复；`stage1-accessibility` 验证键盘关闭与焦点回到提示。 |
| FD-P1-06 人物对话 | 通过 | `stage1-e2e` 实测林黛玉与紫鹃各自姓名、不同占位对白、逐句推进完成、对话中禁止移动；`stage1-accessibility` 用键盘走通三句对白并验证焦点返回。 |
| FD-P1-07 场景往返 | 通过 | `stage1-e2e` 实测撞门进入潇湘馆并返回、road list 进入同一子场景、三个子场景往返与返回锚点不二次触发；`stage1-reliability` 实测切换失败可重试、快速重复切换只触发一次。 |
| FD-P1-08 输入上下文与界面层级 | 通过 | `stage1-input.test.mjs` 覆盖互斥上下文与堆栈；`stage1-e2e` 覆盖暂停、帮助、Escape 顺序；`stage1-accessibility` 覆盖模态内 Tab 循环、背景 inert、焦点恢复与关闭后继续移动。 |
| FD-P1-09 暂停、帮助与设置 | 通过 | `stage1-e2e` 实测帮助键位、灵敏度 1.75、刷新保持、恢复默认与指针视角实时缩放；`stage1-settings.test.mjs` 有 46 个设置用例；`stage1-reliability` 覆盖损坏、未知版本与不可写存储。 |
| FD-P1-10 数据驱动验证内容包 | 通过 | `stage1-content.test.mjs` 有 27 个合法/拒绝用例并通过真实 `world.json`；4 个场景、10 条交互（6 travel、2 talk、2 inspect）与 3 个 road list 入口全部来自数据；集成测试禁止运行时代码硬编码 sandbox ID。 |
| FD-P1-11 退出与重新进入 | 通过 | `stage1-e2e` 实测结束本次游历回到 Start、重新进入为干净主场景，且 buildCount=disposeCount+1；`stage1-reliability` 完成 3 次界面退出重进循环，空闲时不重建场景。 |
| FD-P1-12 入口与 Start 页 | 通过 | `stage1-e2e` 与 `static-smoke` 验证漫游可用、RPG/动画原生禁用并显示未开放、加载后进入主场景、退出后可重入；两个预览入口仍可加载。 |
| FD-P1-13 功能验证环境 | 通过 | `stage1-world.test.mjs` 对齐测试覆盖几何、碰撞、门、锚点与交互；`world.json`、界面标识、截图与集成测试确认全部占位内容 `testOnly`、无外部模型/贴图/字体/音频；发布产物中无第三方脚本。 |
| FD-NFR-01 支持环境 | 通过（已测范围） | Edge 159 与 Chrome 159 均在 Windows 硬件 WebGL 2 上通过全部自动化；禁用 WebGL 时两个浏览器均显示可读错误并可重试。未承诺 Firefox、Safari、移动端或触屏。 |
| FD-NFR-02 性能与加载 | 通过 | 两个浏览器各 30/30 性能断言通过；1920×1080 主场景漫游平均约 60 FPS、p95 16.8 ms、无超过 33 ms 的采样帧；首次可操作中位数 69/77 ms，进入主场景中位数 274.7/282.5 ms；20 次切换资源计数稳定。 |
| FD-NFR-03 可访问性 | 通过（基础范围） | 两个浏览器各 10 个场景、36 步键盘/语义/动效/布局检查通过；1280×720、1440×900、1920×1080 的 7 种界面状态无横向溢出或视口外关键控件；支持 reduced-motion。非完整 WCAG 认证。 |
| FD-NFR-04 可靠性与数据 | 通过 | 两个浏览器各 8 个可靠性场景、25 步通过：缺失内容、切换失败重试、快速重复切换、失焦/隐藏/锁丢失、损坏/未知/不可写设置、WebGL 不可用、内存与资源循环。 |
| FD-NFR-05 隐私与安全 | 通过 | `static-smoke` 与可靠性场景确认请求均为同源本地静态资源、无遥测/CDN；集成测试禁止外部 URL、动态执行与额外存储 API；阶段 1 只持久化 `gvg.stage1.settings`。 |
| FD-NFR-06 可维护性与验证 | 通过 | `npm test` 225/225 通过；`npm run check` 与 `npm run build` 通过；5 组浏览器套件在 Edge 与 Chrome 均通过；新增依赖仅 dev 依赖 `playwright-core`，许可证与理由见下。 |

## 参考验收脚本实跑结果

| 步骤 | 结果 | 证据摘要 |
| --- | --- | --- |
| 1 加载与 Start 多入口 | 通过 | `stage1-e2e` 与 `static-smoke`：可见加载，Start 显示标识与三个入口，RPG/动画禁用。 |
| 2 主场景 WASD、碰撞与撞门 | 通过 | `stage1-e2e`：按 W 从出生点实际走入潇湘馆门触发区；鼠标锁定改变视角。 |
| 3 潇湘馆加载与行走 | 通过 | `stage1-e2e`：切换中显示 loading，移动/交互不响应，到达后可移动。 |
| 4 林黛玉与紫鹃对话 | 通过 | `stage1-e2e`：两人各自姓名、独立三句占位对白；打开时位置不变；键盘完成/关闭与焦点恢复另见 a11y。 |
| 5 撞门返回主场景 | 通过 | `stage1-e2e`：按 S 走入返回门，到达返回锚点后等待不二次触发。 |
| 6 road list 三入口与再次进潇湘馆 | 通过 | `stage1-e2e`：三入口标签正确；road list 再次进入同一子场景并返回。 |
| 7 贾母屋子与怡红院 | 通过 | `stage1-e2e`：瓶形占位摆件显示数据驱动介绍，关闭恢复移动；怡红院可走并返回。 |
| 8 暂停、帮助、灵敏度、退出重进、失焦与层级 | 通过 | `stage1-e2e`：暂停/帮助/设置、1.75 灵敏度刷新保持、实时鼠标缩放、恢复默认、退出回 Start、重进干净状态；`stage1-reliability`：blur/visibility/pointer lock 与 Escape 层级。 |
| 9 必需资源失败可恢复 | 通过 | `stage1-reliability`：阻断/缺失/坏内容显示可读 alert，可重试或返回 Start；WebGL 禁用可读报错；切换失败可重试。 |

## 自动化结果

| 检查 | 命令 | 实际结果 |
| --- | --- | --- |
| Node 单元、契约与仓库测试 | `npm test` | 225 通过，0 失败 |
| 类型、双语文档、仓库策略 | `npm run check` | 通过；21 对双语文档一致；仓库策略通过 |
| 生产构建 | `npm run build` | 通过；23 个 dist 文件 |
| 浏览器端到端验收 | `npm run test:e2e -- --browser=edge` 与 Chrome | Edge 24/24 步、Chrome 24/24 步；无控制台错误、页面错误或失败请求 |
| 失败路径与资源可靠性 | `npm run test:reliability -- --browser=edge` 与 Chrome | 两者均 8/8 场景、25/25 步 |
| 键盘与基础可访问性 | `npm run test:a11y -- --browser=edge` 与 Chrome | 两者均 10/10 场景、36/36 步；3 种布局全部通过 |
| 根路径与子路径静态冒烟 | `npm run test:smoke -- --browser=edge` 与 Chrome | 两者均 29/29 步，`/` 与 `/garden/` 均通过 |
| 性能与内存基线 | `npm run test:perf -- --browser=edge` 与 Chrome | 两者均 30/30 断言通过 |
| 故意失败负对照 | `GVG_E2E_NEGATIVE=1 node scripts/e2e/stage1-e2e.mjs --browser=edge` | 退出码 1；明确报 `AssertionError` 与 `stage1-e2e.mjs:159` 的负对照步骤 |

## 性能与加载基线

三次全新浏览器上下文的中位数（最小值 / 中位数 / 最大值，毫秒）：

| 指标 | Edge 159 | Chrome 159 |
| --- | --- | --- |
| firstOperableMs（Start 可操作） | 68.2 / 69.0 / 69.2 | 70.5 / 77.0 / 80.4 |
| firstRoamMs（点击漫游后） | 271.1 / 274.7 / 285.1 | 275.3 / 282.5 / 286.7 |
| 实际 goto → Start | 98.99 / 98.99 / 100.34 | 99.75 / 105.97 / 111.79 |
| 实际 click → roaming | 192.81 / 195.63 / 211.18 | 189.24 / 199.3 / 202.62 |
| 实际端到端 goto → roaming | 291.8 / 295.97 / 310.17 | 299.05 / 301.03 / 308.6 |

1920×1080 主场景保持 W 前进约 4 秒（500 ms 稳定后采样）：

| 指标 | Edge 159 | Chrome 159 |
| --- | --- | --- |
| 采样帧数（差值） | 244 | 243 |
| 平均帧时间 / 平均 FPS | 16.6669 ms / 59.999 | 16.6672 ms / 59.998 |
| p95 帧时间 / p95 FPS | 16.8 ms / 59.524 | 16.8 ms / 59.524 |
| 最大帧时间 / 最差帧 FPS | 16.8 ms / 59.524 | 16.9 ms / 59.172 |
| 超过 33 ms 的帧 | 0 | 0 |

60 FPS 目标在两位小数的测量精度内通过；Chrome 的精确 1000/60 边界标记因 rAF 计时量化差 0.0005 ms 为 false，未隐藏该原始字段。最低可接受 30 FPS 下限在两个浏览器均大幅通过。road list 进入潇湘馆的实际点击到可操作墙钟时间：Edge 首次 195.19 ms、预热后 288.65 ms、调试返回 149.92 ms；Chrome 分别为 183.69 ms、284.28 ms、143.11 ms。

20 次主场景↔潇湘馆往返、每次到达后等待 2 个 rAF 再经 GC 采样的资源趋势：

| 指标 | Edge 159 | Chrome 159 |
| --- | --- | --- |
| `renderer.info.memory` 几何体 / 纹理 | 恒为 17 / 0 | 恒为 17 / 0 |
| 场景构建 / 释放计数（周期 0,1,5,10,15,20） | build [1,3,11,21,31,41]；dispose [0,2,10,20,30,40] | 同左 |
| DOM 节点 / JS 事件监听器 | 43→43 / 44→44 | 43→43 / 44→44 |
| CDP 节点 | 94→91 | 94→91 |
| post-GC JS 堆 | 4,210,520→4,661,700 字节（+451,180，+10.72%） | 4,144,880→4,876,216 字节（+731,336，+17.64%） |

资源与监听器计数没有累积；post-GC 堆呈小幅上升趋势，作为后续长时观察项记录，20 次循环内没有几何体、纹理、DOM 或监听器泄漏证据。

## 可访问性、失败路径与隐私

### 键盘走查与布局

- 两个浏览器均通过 10 个场景、36 步：从 Start 自动焦点与 Tab/Shift+Tab 避开禁用入口，Enter 进入漫游，暂停/帮助/设置全键盘操作，键位帮助与输入层一致。
- 设置滑块可用方向键调整并更新数值显示，恢复默认与关闭均可用键盘完成，Escape 依次关闭设置/暂停后返回正确控件并恢复移动。
- 对话与物品信息打开时焦点进入模态、背景 `inert`、Tab 只在模态内循环；Escape 或完成对白后焦点回到重建的提示按钮并有可见焦点轮廓；无倒计时。
- 语义检查覆盖加载 `role=status`、错误 `role=alert`、对话框 `aria-modal` 与标题、滑块标签/`aria-valuetext`/`aria-describedby`、路线列表与按钮可访问名称。
- `prefers-reduced-motion: reduce` 下动画与过渡被禁用；1280×720、1440×900、1920×1080 的 Start、主场景 HUD/road list、暂停、设置、帮助、对话、物品七种状态无横向滚动，关键控件均在视口内，面板无需内部滚动。

### 失败路径与资源释放

| 类别 | 结果与证据 |
| --- | --- |
| 缺失/不可读内容 | 阻断 `world.json` 显示 `role=alert`、可读原因、重试与返回 Start；解除阻断后重试到 Start 并可进入主场景；失败页返回 Start 后再进入也可恢复。 |
| 切换失败与重试 | 注入一次构建失败：进入错误界面、旧场景已卸载、场景 ID 为空、渲染几何体为 0；重试进入怡红院成功并返回主场景。 |
| 快速重复切换 | 三个并发 travel 仅第一个返回 true；连续点击 road list 只构建一次，状态一致。 |
| 失焦、隐藏、指针锁丢失 | 按住 W 时 window blur 或 visibility hidden 后位置停止且键状态清空，重新按键可继续；程序退出指针锁会打开暂停，Escape 后恢复 world。 |
| 存储异常 | 损坏 JSON、未知 schemaVersion、Storage 方法抛错均以默认灵敏度继续，显示可理解提示；损坏记录会尝试修复；不可写时本次会话调整仍可用；恢复默认后回到 1。 |
| WebGL 不可用 | 禁用 WebGL 的两个浏览器均显示含「渲染器」与 WebGL 上下文的可读 alert，重试仍可读报错且无未处理页面异常。 |
| 越界、碰撞与大帧 | `stage1-world.test.mjs` 验证越界/非法位置恢复、防穿透、贴墙滑动、无输入不漂移；20 次往返的构建/释放与资源计数见上表。 |
| 隐私与网络 | 正常页面的请求全部同源、仅 GET 本地静态资源与内容 JSON，无第三方、WebSocket、遥测、Cookie 或多余 localStorage 键；集成测试扫描源码禁止外部 URL、动态执行与额外存储 API。 |

新增依赖仅为开发依赖 `playwright-core@1.66.1`（Apache-2.0，Microsoft Playwright 项目维护，解包约 14 MB；运行时与生产包不包含它），用于驱动已安装的 Chrome/Edge，不下载浏览器、不收集遥测；`npm audit` 在安装时报告 0 个已知漏洞。运行时依赖仍只有 `three` 与 `lucide`。

## 已知限制与后续触发项

- 正式内容切换回归：**未执行**。触发条件是经审核的完整正式模型、场景、锚点与文本内容包就绪；届时按[验证环境设计](06-dev-sandbox.zh.md)以整个正式包替换 `testOnly` 包并重跑同一验收脚本，不混包、不改运行时；责任人待定。该触发项不阻塞本报告对功能验证环境的软件验收，也不代表正式美术或剧本已就绪。
- 性能数字只代表本报告环境中的功能验证环境，不是最终大场景的性能承诺；软件 WebGL 结果不计入性能基线（`stage1-perf` 拒绝以 `GVG_E2E_SOFTWARE=1` 运行）。
- 可访问性范围是键盘、焦点、基础语义、reduced-motion 与桌面布局走查，不是 WCAG 认证、全平台屏幕阅读器矩阵、移动端/触屏或手柄支持。
- 阶段 1 不持久化位置、对话或任务进度，只持久化 `gvg.stage1.settings` 中的鼠标灵敏度；无账号、后端、遥测、正式发布或 Windows 外壳。
- post-GC JS 堆在 20 次切换中有小幅上升，但 DOM、监听器、几何体、纹理与场景释放计数稳定；列为后续长时稳定性观察项，不阻塞本阶段。

## 验收截图与证据索引

- [Start 页](../assets/stage1/start.png)：可见测试标识与禁用未开放入口。
- [主场景 HUD 与 road list](../assets/stage1/main-hud.png)：常驻标识与三个数据驱动入口。
- [潇湘馆林黛玉占位对白](../assets/stage1/xiaoxiang-dialogue.png)：姓名、三句进度与占位对白标识。
- [贾母屋子瓶形摆件信息](../assets/stage1/jiamu-info.png)：来自 `InfoDefinition` 的占位介绍。
- [暂停内帮助](../assets/stage1/pause-help.png)：实际键位映射。
- [设置面板](../assets/stage1/pause-settings.png)：灵敏度滑块与恢复默认。
- [机器可读采样摘要](stage1-evidence.json)：环境、各套件结果、性能与 20 次往返采样的原始摘要。
- [文档索引](../README.zh.md)与[开发指南](../development.zh.md)：运行、测试与抓取命令。

## 维护者确认与结论

维护者通过本次会话直接要求完成当前两个打开的 GitHub milestone（阶段 1 · M1 与阶段 1 · M2），授权按仓库流程提交、验证、拉取请求并合并；本次实现已完成自动化门禁与本地浏览器验收。所有证据均在 `9c1c0f7adfce3f1e2e899ea5830d2396835cb2ed` 的同一源码树上采样；验收报告与机器可读摘要随该分支提交。结论为 FD-M1 与 FD-M2 在功能验证环境范围内的软件验收通过，未决项仅为上述后续触发项与非阻断观察项。
