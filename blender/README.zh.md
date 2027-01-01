# Blender 工作区

[English](README.md) | 中文

`blender/` 目录用于在项目推进三维园林场景时放置可编辑的 Blender 源文件与流水线产物。目前该目录包含 `blender/base/` 下生成的公共底座；尚未提交 `.blend` 文件、类型建模脚本、运行时导出或园林场景。

## 目录布局

| 路径 | 用途 |
| --- | --- |
| `blender/` | 位于 `blender/<asset>/<asset>.blend` 的可编辑类型资产源文件、可复现的建模 `.py` 脚本、手工步骤记录，以及 `blender/base/` 与 `blender/blockout/<scene-slug>/` 下的流水线产物。 |
| `blender/base/` | 生成的公共底座文件（`base.json`、`terrain.glb`、`water.glb`、`shared-base.blend`、`shared-base-preview.png`、`shared-base-preview-detail.png`）、可复现的 `generate-base.mjs` 与 `generate-base-blend.py` 脚本，以及 `changes/` 下经批准的变更记录。 |
| `public/models/` | 经评审并由 Vite 提供的运行时导出，位于 `public/models/<asset>/<asset>-lod<n>.glb`，通常为 glTF 2.0 二进制（`.glb`）。 |
| `docs/development.md` | 前置条件、依赖配置、验证与面向人类的建模工作流摘要。 |

## 工作流概览

- 在做出范围明确的修改前，先只读检查实时场景并记录视觉基线。
- 优先使用有名称的集合、对象与材质；未知尺寸应标记为未验证，不要自行发明已批准的尺寸。
- 每次有意义的修改后重新读取场景数据，并从相关角度检查渲染视图；网格非空并不能证明外观正确。
- 只导出经过评审的素材，确认导出器返回完成状态，并重新导入 `.glb` 检查名称、范围与材质，再称其为可供 Web 使用。

## 公共底座

公共底座是由脚本生成并冻结的全园高程与水体基准。运行 `npm run base:generate`（`node blender/base/generate-base.mjs`）可从 v0.5 总平面与院落数据重新生成；`npm run check:base` 用一次全新的确定性生成核对已提交产物，`npm run check` 已包含该检查。不要手工编辑生成的文件。

- 生成的文件为 `blender/base/base.json`、`blender/base/terrain.glb` 与 `blender/base/water.glb`。`base.json` 记录高程基准、水面、池底、岸线混合、山体高度表、各院取样标高、核心内自然高差、过渡带宽度、假设标记、连续性与坡度断言结果、缺口注释，以及地形与水体文件的 SHA-256 校验和与字节数。
- 地形网格依据 v0.5 的 `boundary`、六个 `hills` 椭圆与每个场景的 `local_core` 生成；水体网格为总平面水体多边形与核心内院落水体条目提供 `z = -0.40 m` 水面、`z = -1.20 m` 池底与 `2 m` 岸线混合。
- 生成器断言每个 `local_core` 边缘与过渡带外缘连续，并断言每个过渡带内的混合坡度不超过 `0.5`；任一断言失败都会中止生成。
- 清单中的缺口注释记录 #107 的道路、水系与园林示意状态、Y11 与 Y13 临水面缺口、未连通的 Y1 水沟，以及[资产制作前置决策](../docs/asset-prerequisite-decisions.zh.md)中所述的 #108 具名暂缓建筑。

生成的查看模型 `blender/base/shared-base.blend` 及其渲染图 `blender/base/shared-base-preview.png`（总览）与 `blender/base/shared-base-preview-detail.png`（近景）以场地模型方式展示公共底座：底座台座上的高程着色地形、等高线与平滑开挖水体通道，由 v0.5 院落数据生成的简化建筑体量（台基、柱、带门窗洞口的墙、占位屋顶、游廊、桥、山石与树木），院落地坪与标高标签，以及纸面背景、标题、比例尺与指北针。建筑仅是简化查看体量，不是白模或最终屋顶形式。可在 Blender 5.3.1 中运行 `blender --background --factory-startup --python blender/base/generate-base-blend.py`，从已冻结的 `baseVersion: 1` 产物重新生成场景与两张渲染图；该脚本读取 `base.json`、`terrain.glb`、`water.glb` 与 v0.5 院落数据，不会修改冻结的底座文件。展示水体沿 v0.5 总平面水系折线平滑并以图面 4 m 线宽生成，原始 `water.glb` 网格保留在隐藏的 `FrozenWaterReference` 集合中。该场景仅用于查看，不改变已冻结的底座版本。

首个冻结底座为 `baseVersion: 1`，不需要变更记录。后续改动遵循[资产制作流水线策划基线](../docs/asset-production-pipeline.zh.md)中的版本化流程：使用新版本号重新生成底座，并在同一拉取请求中添加 `blender/base/changes/<baseVersion>.json`。只有维护者或代码所有者可以批准底座变更。生成器在写入前会校验变更记录与单步递增；添加记录后运行 `npm run base:generate -- --version <n>`。

变更记录的结构如下：

```json
{
  "baseVersion": 2,
  "previousVersion": 1,
  "changeClass": "terrain",
  "reason": "Replace this with the recorded reason.",
  "affectedCourtyards": ["Y2"],
  "affectedChunks": ["c2r1"],
  "before": { "hillHeights": [15, 10, 8, 3, 4, 4] },
  "after": { "hillHeights": [15, 10, 8, 3, 4, 3.8] },
  "evidence": ["docs/asset-prerequisite-decisions.md"],
  "approval": {
    "approvedBy": "maintainer-handle",
    "role": "maintainer",
    "approvedIn": "https://github.com/kuaizhongqiang/recreate-grand-view-garden/pull/000"
  }
}
```

- `baseVersion` 为新版本号，`previousVersion` 必须等于 `baseVersion - 1`。
- `changeClass` 取 `datum`、`water`、`shoreline`、`terrain`、`assumption` 或 `tooling` 之一。
- `affectedCourtyards` 列出受影响场景 ID（如 `Y2`、`JY`、`TB`）或 `["all"]`；`affectedChunks` 列出地形分块 ID `c<col>r<row>`（从 `c0r0` 到 `c6r7`，共 7 列 × 8 行、每块 64 m），或 `["all"]`。
- 必须提供 `reason`、非空的 `before` 与 `after` 数值、`evidence` 与 `approval`；`approval.role` 为 `maintainer` 或 `code-owner`，`approval.approvedBy` 为批准者账号，`approval.approvedIn` 指向批准该变更的拉取请求。

## 素材要求

- 只使用原创、公有领域或许可证兼容的内容。每项素材都要记录来源、作者、许可证、改动、Blender 版本与验证证据。
- 付费生成器与外部素材库需要明确批准，并在提交任何产物前完成来源记录审核。
- 默认交付格式为 glTF 2.0 二进制（`.glb`），除非用户批准其他格式。始终以 `.blend` 源文件为事实来源。
- 类型资产源文件与运行时导出统一采用嵌套约定：`blender/<asset>/<asset>.blend` 与 `public/models/<asset>/<asset>-lod<n>.glb`，其中 `<asset>` 为资产目录 ID（如 `asset-rock-008`），`<n>` 为已登记的 LOD 档位（`0` 至 `3`）；路径保持小写，资产目录校验器会拒绝平铺或不匹配的路径与源路径。公共底座与简模产物遵循[资产制作流水线策划基线](../docs/asset-production-pipeline.zh.md)。
- 不要仅为演练工作流而向仓库添加演示或测试模型。除生成的公共底座外，在明确批准具体建模任务前，该目录仍只是预留约定。

## 相关指南

- [根项目 README](../README.zh.md)：产品概览、快速开始与仓库地图。
- [开发指南](../docs/development.zh.md)：配置、验证与完整建模工作流。
- [blender/AGENTS.md](AGENTS.md)：面向智能体的检查、建模、导出与来源记录规则。
