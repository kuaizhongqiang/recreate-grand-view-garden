# 资产数据模型

[English](asset-data-model.md) | 中文

本文说明资产数据里程碑实际落地的三层资产数据模型。它记录物品类型、各院落摆放实例，以及两者背后的依据。正式建模、美术定稿与运行时加载仍不在范围内；叙事事实仍归[文献语料与叙事数据模型](data-model.zh.md)。

## 分层

| 层 | 范围 | 主要文件 |
| --- | --- | --- |
| 类型层 | 一种东西是什么、业务编号、开口适配规则、依据与导出模型 | `data/assets/catalog.json` |
| 摆放层 | 一个实例在哪、引用哪个资产类型、宿主位置、依据与状态 | `data/assets/placements/<sceneId>.json` |
| 场景装配层 | 哪些院落数据与摆放清单装配成一个运行时场景 | `docs/garden-plan/README.zh.md` 与 v0.5 总平面的场景 ID |

类型层与摆放层分文件保存，同一窗型可被多个院落复用。墙体、柱网、地面、台基等结构壳体几何继续由 v0.5 院落数据驱动，不进入资产文件，避免两份几何来源。开口保留在院落 `openings` 数组里，通过适配规则解析到资产目录中的类型。

## 文件与 Schema

- `data/schema/asset-catalog.schema.json` 以 JSON Schema 2020-12 定义资产类型目录。
- `data/schema/placement-list.schema.json` 以 JSON Schema 2020-12 定义摆放清单；它接受 v0.5 总平面中单个场景的 `courtyard-local` 帧，或全园清单的 `garden` 帧。
- `data/assets/catalog.json` 与 `data/assets/code-registry.json` 保存类型目录与受控业务编号；见[资产编号体系指南](asset-code-registry.zh.md)。
- `data/assets/placements/` 按 v0.5 总平面的场景 ID 各存一份摆放清单，包括共用 Y12 院落数据文件的 `JY` 与 `TB`。
- `data/assets/placements/garden.json` 是可选的整园摆放清单（`sceneId` 与 `frame` 均为 `garden`），用于 Terrain 与地编条目；只有存在全园帧条目时才创建。
- `data/assets/collation/candidates.json` 与 `data/assets/collation-report.json` 保存原著抽取候选与校对报告。
- `data/assets/placement-coverage-report.json` 记录各场景摆放数量、开口适配命中、未映射条目，以及越出 `local_core` 而跳过的条目。

## 标识符与编号

- 稳定资产 ID 采用小写 ASCII kebab-case 并带 `asset-` 前缀；摆放 ID 带 `placement-` 前缀。
- `窗01-02-05a` 这样的业务编号是面向人的分类编号，由受控编号表分配，可以包含中文字符。
- 编号回答物品属于哪一类，ID 回答记录在哪一条；每个资产目录类型同时带有两者。

## 依据

每条资产类型与每条摆放都带一个依据块，`kind` 取以下一种值：

- `text` 至少需要一条指向已导入语料的 `sourceRefs`，包含回目、段落范围与短引文。每条依据指针必须提供 `paragraphStart` 与 `quote`；`paragraphEnd` 可选，存在时会校验，且引文会对照所引段落范围校验。
- `inferred` 需要非空的 `reasoning` 字符串，并可携带相关段落的 `sourceRefs`；携带的引用同样必须提供 `paragraphStart` 与 `quote`。
- `fill` 需要非空的 `reference` 与 `reason`，且不得携带 `sourceRefs`；`reference` 是工作区相对路径（可带 `#/json/pointer`）或 `《長物志》` 这样的书名号文献引用，路径与 JSON 指针必须可解析。见[资产填充规则](asset-fill-rules.zh.md)。

任何记录不得省略依据，没有出处的信息不得记为 `text`。来源引用复用叙事目录 `SourceRef` 的字段（`sourceId`、`chapterId`、从 1 开始的 `paragraphStart` 与可选 `paragraphEnd`、`quote`），但依据指针收紧了约束，要求必须提供 `paragraphStart` 与 `quote` 并对照语料校验。

## 模型与 LOD

- 每条模型登记列出与其 `lod` 匹配的导出 glb 路径 `public/models/<asset>/<asset>-lod<n>.glb`、三角面数、SHA-256 校验和、位于 `blender/<asset>/<asset>.blend` 的源 `.blend` 路径与 Blender 版本；Schema 模式与目录校验器要求嵌套的按资产目录、LOD 后缀与源路径同所属类型 ID 和条目 LOD 一致。
- LOD 归属类型层，因此同一窗型可有多个级别，小摆件只有一个级别；类型上的 `lodSwitchDistance` 为可选字段，取值必须大于 0 且不超过 80 米，只能缩短 LOD0 切换距离，180 米与 320 米边界保持不变。
- 只有导出物进入运行时；可编辑的 `.blend` 源文件留在 `blender/` 并遵循 Blender 手册。模型导出之前，资产目录类型目前带有空 `models` 数组。
- 摆放与地编 glb 导出把摆放实例标记为 glTF 实例化网格（`EXT_mesh_gpu_instancing`），或把非实例化的摆放网格放在名称含 `scatter`（不区分大小写）的节点下；结构网格保持非实例化且不使用 `scatter` 名称，使测量把摆放实例与结构几何分开计数。

## 坐标与装配

- 单位为米；院落局部坐标与全园坐标均为 x 向东、y 向北、z 向上，运行时转换为 (x, z, -y)。
- 每份院落摆放清单使用 `courtyard-local` 帧与 v0.5 总平面中的场景 ID；`data/assets/placements/garden.json` 使用 `garden` 帧与 `sceneId` `garden`。院落局部坐标加场景偏移得到全园坐标。
- 全园帧位置使用全园坐标：必须落在总平面 `boundary` 多边形内、在所有场景偏移后的 `local_core` 之外，且 `z >= -1.20`。下界取流水线基线的全园池底（`z = -1.20 m`），因此水面（`z = -0.40 m`）与水下地编点位均可表达；低于池底的位置会被拒绝。落在院落 `local_core` 内的对象属于该场景的院落局部文件，同一地点不会同时出现在两种帧中；依据规则与院落摆放一致。
- 门窗通过按开口名称与尺寸索引的适配规则匹配院落 `openings` 数组，使开口位置只在院落数据中保存一份。
- 种子摆放只包含场景 `local_core` 范围内的对象；范围外的条目被跳过并列入覆盖率报告。
- 状态词表沿用叙事目录的 `proposed`、`blockout`、`in_review`、`production`、`retired`。

### 全园帧示例结构

以下最小 `data/assets/placements/garden.json` 结构是供 #97 Terrain 与 #101 地编回写使用的结构示例；其中的 ID、资产引用、坐标与原因均为占位值，不是生产数据。示例点位于总平面 `boundary` 内、所有场景 `local_core` 之外并处于允许的基准范围，`fill` 依据指向总平面文件。

```json
{
  "schemaVersion": 1,
  "sceneId": "garden",
  "frame": "garden",
  "placements": [
    {
      "id": "placement-garden-example-001",
      "assetId": "asset-rock-003",
      "locationId": "location-garden-terrain",
      "position": { "x": 300, "y": 250, "z": 0 },
      "rotationY": 0,
      "basis": {
        "kind": "fill",
        "reference": "docs/garden-plan/v0.5/园_定稿包/总平面/总平面_数据.json#/boundary",
        "reason": "Structure example only; placeholder values for #97 terrain and #101 set-dressing write-back."
      },
      "status": "proposed"
    }
  ]
}
```

- 该结构只作为字段与依据模板；创建 `data/assets/placements/garden.json` 前，须把占位 ID、坐标与原因替换为真实回写记录。
- 水面或水下的全园帧条目使用从池底 `z = -1.20` 到水面 `z = -0.40`（含端点）的高度；点位保持在所有 `local_core` 之外并位于 `boundary` 内。
- #97 单独记录底座清单缺口注释与地形产物；#101 从同一底座与摆放输入派生运行时分区并做性能校验。

## 校验

在仓库根目录运行 Node 测试与检查：

```text
npm test
npm run check
npm run check:assets
```

`scripts/asset-data.mjs` 提供无依赖的 Schema 子集校验器与跨记录检查；`scripts/check-asset-data.mjs` 是 `npm run check` 使用的命令行入口。资产目录类型的依据会按与摆放依据相同的规则对照语料校验。失败路径覆盖断链 `assetId`、缺少 `sourceRefs` 的 `text` 依据、缺少 `quote` 或 `paragraphStart` 的 `text` 依据、无效的资产目录依据、平铺或不匹配的模型导出路径、LOD 后缀不匹配、模型源路径不匹配、越界 `lodSwitchDistance` 取值、坐标越出 `local_core`、全园帧位置越出总平面 `boundary`、落在某场景 `local_core` 内或低于全园池底、全园文件名不匹配、`sceneId` 与 `frame` 不匹配、场景文件与全园文件内或跨文件的 ID 重复、缺失或未知的 `frame`、全园文件缺少必填清单或摆放字段、未知场景的摆放文件、缺少 `reference` 或 `reason` 的 `fill` 依据、断链的 `fill` 路径或 JSON 指针、缺失或重复的编号表 `key`、引文在所指段落中找不到，以及缺少开口适配规则。

## 生成流程

仓库中的资产数据按以下顺序生成，并由测试验证其确定性：

```text
npm run assets:extract
npm run assets:catalog
npm run assets:placements
npm run check:assets
```

`scripts/extract-asset-evidence.mjs` 对简繁与异体字归一化后，按院落别名、章节段落提示与物品关键词检索 120 回语料。同一物品同一证据类别的多次出现归并为一条带全部匹配 `SourceRef` 的候选；只有当命中段落直接点名院落，或段落提示与院落别名共同确定归属时才记为 `text`。因此同一物品可以分别有 `text` 与 `inferred` 候选；含多个院落别名且没有段落提示定归属的段落会列入报告 `ambiguous` 数组；存疑命中只记入报告而不记为 `text`。`scripts/build-asset-catalog.mjs` 把原著候选与 v0.5 院落数据合并为资产目录类型，并通过编号表分配编号；类型的 `text` 依据只采用直接 `text` 引用。`scripts/seed-asset-placements.mjs` 把院落数据中的家具、树木、山石、种植区与竹子点位转换为摆放种子，并报告开口适配覆盖率。

## 已解决的设计问题

- 摆放清单在 `data/assets/placements/` 下按 v0.5 总平面的场景各存一份，并额外提供可选的全园 `garden.json`，用于 `garden` 帧的 Terrain 与地编条目。
- 门窗通过开口适配规则映射，不直接列为摆放记录；结构几何留在院落数据中。
- 资产 Schema 是 `data/schema/` 下的独立文件，不扩展叙事目录 Schema。

## 待决问题

模型登记字段与 LOD 切换距离已由[资产制作流水线策划基线](asset-production-pipeline.zh.md)确定。

- 院落规模变大后是否按单体建筑或房间拆分摆放清单，以及 `locationId` 如何映射到叙事地点记录。
- 后续校对是否需要固定语料之外的新版本或评点异文。
