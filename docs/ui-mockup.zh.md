# UI 界面原型

[English](ui-mockup.md) | 中文

首个 UI mockup 是大观园界面的可交互横向桌面原型，作为参考预览保留在 `?preview=mockup#/start`。它用于评审视觉方向、信息层级与交互方式，是提案，不是最终美术规格、策划基线或生产客户端。

## 范围

- 目标形态为 HTML 应用与未来 Windows 桌面外壳共用的横向桌面布局。有意不实现竖屏与移动端布局。
- 原型使用两套完整主题：暗色 `玄夜` 与明色 `晨笺`。每套主题都包含相互匹配的插画、表面、文字、图标、描边、控件与状态。
- 原型使用包含四条规范路由的 hash 路由器与仅供评审的外壳。`src/viewport.js` 仍为后续三维接入保留，但当前原型不挂载三维场景。
- 园图、四个地点标记、介绍文案与人物对谈均为原型临时内容，不锁定未来的场景清单、建筑布局、剧本或本地化方案。

## 主题与设计令牌

[`src/styles/tokens.css`](../src/styles/tokens.css) 是设计令牌的唯一来源。共用的字体、间距、形态、动效与层级令牌位于 `:root`。`:root[data-theme="dark"]` 与 `:root[data-theme="light"]` 两个块暴露相同的语义令牌名；组件样式位于 [`src/styles/mockup.css`](../src/styles/mockup.css)，只消费令牌，不直接写字面色值。

- `surface-*`、`text-*`、`accent-*` 与 `line-*` 表达用途与表面层级。
- `gradient-*` 与 `shadow-*` 负责漆面板、印章、标题与空间深度。
- `font-*`、`text-*`、`space-*`、`stroke-*`、`bevel-*`、`duration-*` 与 `ease-*` 定义视觉节奏。
- `z-*` 让场景、标记、HUD、浮层、对话框与评审面板维持可预测的叠放顺序。

切换主题即时生效，并保留当前路由与图层状态。选择保存在本地存储的 `gvg.ui.mockup.theme` 下。评审链接可用 `?theme=dark` 或 `?theme=light` 覆盖已保存的值。

## 路由

| 路由 id | Hash | 用途 | 初始图层 |
| --- | --- | --- | --- |
| `start` | `#/start` | 卷首与入园入口 | `start` |
| `mainMap` | `#/mainMap` | 带四个可选地点的斜俯视园图 | `tipsPanel`、`infoFloat`、`functionFloat`、`miniMapFloat` |
| `insideMap` | `#/insideMap` | 带三处可查看细节的潇湘馆场景 | `tipsPanel`、`infoFloat`、`functionFloat`、`miniMapFloat` |
| `dialogMap` | `#/dialogMap` | 与林黛玉对谈的场景 | `personDialog`、`functionFloat`、`miniMapFloat` |

路由器还接受 `main-map`、`inside-map` 与 `dialog-map` 别名以及混合大小写。未知 hash 会回退到 `start`，不抛出异常。在 `mainMap` 中选择标记会更新信息面板，`步入此间` 打开 `insideMap`。在 `insideMap` 中选择热点会更新信息面板，`询问园中人` 打开对谈。在 `dialogMap` 中关闭对谈后会显示重新打开它所需的按钮。

## 组件

| 组件 | 职责 | 当前呈现 |
| --- | --- | --- |
| `start` | 卷首 | 满幅插画、印章、主入口与通往苑内的次级链接 |
| `main` | HUD 外壳 | 园名身份、卷次题名、时段状态与印章标记，覆盖园图与场景路由 |
| `tipsPanel` | 指引面板 | `mainMap` 与 `insideMap` 各自的三步情境提示；可从关闭控件收起 |
| `personDialog` | 人物对谈 | 肖像徽章、姓名、一句台词、三个回应选项与按键提示 |
| `infoFloat` | 地点或景物信息 | 印章式纹章、名称、雅称、介绍、标签与一个主要操作；随选择更新 |
| `functionFloat` | 竖向功能栏 | 四个图标入口与可持续显示的选中态 |
| `miniMapFloat` | 方位小图 | `mainMap` 显示全园概览裁切，场景路由显示潇湘馆局部裁切、定位点与返回链接 |

`start` 只渲染在自己的路由中。其余标识在启用它们的路由上以 `data-component` 属性出现在 DOM 中。`图层` 面板可在不改变路由或主题的前提下逐个显现或隐藏图层，供评审使用。

## 评审交互

顶部评审条是原型工具，不是游戏内界面。它包含四个路由链接、`玄夜` / `晨笺` 主题切换、打开设计令牌面板的 `令牌`，以及打开图层面板的 `图层`。令牌面板会显示当前主题的实时计算令牌值。

- `Escape` 先关闭当前打开的面板，再关闭已打开的对谈。
- `personDialog` 可见时，按键 `1`、`2` 与 `3` 可选择三个回应。
- 园图标记、热点、功能入口、回应选项与主题选项通过 ARIA 属性暴露按下或当前状态。
- 减少动态效果的系统偏好会移除入场与定位标记动画。

## 美术与来源记录

插画是为本仓库生成的原创 AI 辅助美术，使用火山方舟模型 `doubao-seedream-5-5-261028`。提示词、用途、尺寸、字节数、SHA-256 校验和、生成模式、参考关系与许可证记录在 [`public/images/ui/manifest.json`](../public/images/ui/manifest.json)。这些美术素材按项目 MIT 许可证发布。

| 美术素材 | 主题文件 | 生成模式 |
| --- | --- | --- |
| 卷首主视觉 | `start-dark.webp`、`start-light.webp` | 暗色文生图；明色从暗色图做图生图 |
| 全园鸟瞰图 | `garden-map-dark.webp`、`garden-map-light.webp` | 暗色文生图；明色从暗色图做图生图 |
| 潇湘馆场景 | `xiaoxiang-dark.webp`、`xiaoxiang-light.webp` | 暗色文生图；明色从暗色图做图生图 |
| 林黛玉肖像 | `daiyu-portrait.webp` | 文生图 |

用户指定了中式视觉方向，并以《黑神话：悟空》的 UI 作为气质参考。原型只借鉴深色漆面、克制的鎏金、书法感标题与充分留白等概括性特征，没有使用游戏截图、提取素材、字体、标识、演员肖像或现有改编作品图片。暗色场景与肖像只使用文字提示词；每张明色图只以本项目自己生成的暗色对应图作为参考。生成后的 PNG 由 Pillow 缩放并转为 WebP，没有再做内容修饰。

## 图标与 no-emoji 纪律

界面图标来自采用 ISC 许可证的 Lucide `1.94.0`，通过锁定的 `lucide` 依赖与具名导入使用。图标继承所在组件的文字颜色，状态从不只依赖颜色表达。正式项目内容不得包含 emoji；[`scripts/repository-policy.mjs`](../scripts/repository-policy.mjs) 会拒绝项目文本中的 emoji 序列。[CONTRIBUTING.zh.md](../CONTRIBUTING.zh.md) 与 `AGENTS.md` 记录了同一规则。

## 本地评审

在仓库根目录启动开发服务器，再用桌面宽度的浏览器打开位于 `http://localhost:5173/?preview=mockup#/start` 的保留原型。没有该预览查询参数时，默认入口是阶段 1 功能验证环境。

```text
npm ci
npm run dev
npm test
npm run check
npm run build
```

需要可复现的原型截图时，打开 `http://localhost:5173/?preview=mockup&theme=dark#/mainMap`，或把 `theme=dark` 改成 `theme=light`。原型已在 1280x720、1440x900 与 1920x1080 下检查。它不是竖屏布局，也尚未包含 Windows 外壳。

## 未决问题与非目标

- 视觉方向、令牌、文案与组件构成仍需用户评审，之后才能成为定稿设计规格。
- 园图是绘画式风格化表现，不是已批准的平面图，也不是对园林地理的已验证复原。
- 对谈台词是原创原型文案，不是原著引文或最终剧本。
- 本次变更不包含真实后端、超出主题偏好的持久化、最终本地化层、音频、Windows 应用外壳或三维场景接入。
