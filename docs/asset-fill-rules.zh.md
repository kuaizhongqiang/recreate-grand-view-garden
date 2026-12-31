# 资产填充规则

[English](asset-fill-rules.md) | 中文

原著不可能写尽所有陈设与院落物件，填充不可避免。本文规定何时允许新增 `fill` 记录、记录必须包含什么、如何校验，以及可以参照哪些资料。填充项与文本依据保持可区分，使评审者能分辨哪些有出处、哪些是美术补充。

## 顺序

文本抽取先于任何填充项执行。校验器接受填充记录之前，`data/assets/collation/` 的抽取输出与 `data/assets/collation-report.json` 必须已经存在。抽取先产出 `text` 与 `inferred` 候选，填充随后按院补缺。

## 记录模板

每条填充记录使用共享依据块，包含 `kind`、`reference` 与 `reason`：

```json
{
  "id": "placement-example-plant-001",
  "assetId": "asset-plant-001",
  "locationId": "location-y2-courtyard",
  "position": { "x": 0, "y": 0, "z": 0 },
  "rotationY": 0,
  "basis": {
    "kind": "fill",
    "reference": "docs/garden-plan/v0.5/园_定稿包/院落/Y2_怡红院_数据.json#/furniture/0",
    "reason": "Seeded from the v0.5 courtyard data furniture entry; no textual collation attached."
  },
  "status": "proposed"
}
```

资产目录类型记录用同样的 `basis` 块代替摆放位置。

## 校验规则

- `kind` 必须是 `fill`；填充记录不得把 `kind` 写成 `text`。
- `reference` 必须是非空字符串，且采用以下两种格式之一：工作区相对路径（如 `docs/garden-plan/v0.5/园_定稿包/院落/Y2_怡红院_数据.json#/furniture/0`，文件与可选 JSON 指针必须可解析），或 `《長物志》` 这样的书名号文献引用；路径不得离开仓库，JSON 指针只接受 `.json` 路径之后的写法。
- `reason` 必须是非空字符串，说明为什么在该位置补入该物品。
- `fill` 依据不得附带 `sourceRefs`；原文引文属于 `text` 或 `inferred` 依据。
- 摆放记录带有位置与状态；资产类型记录带有标称尺寸与状态。
- 状态词表为 `proposed`、`blockout`、`in_review`、`production`、`retired`；填充项从 `proposed` 开始，经评审后才进入制作。
- `npm run check:assets` 拒绝不完整的填充依据、格式错误的文献引用、缺少抽取输出、不存在的参照文件，以及无法解析的 JSON 指针。

## 参照候选

| 参照 | 类型 | 说明 |
| --- | --- | --- |
| `《長物志》` | 文震亨所著明代生活器具与园居陈设文献 | 公有领域；按条目引用章节与器物描述，不抄录长段 |
| `《園冶》` | 计成所著明代造园文献 | 公有领域；用于园林构筑与种植惯例参照 |
| `《閒情偶寄》` | 李渔所著清代陈设与日常器物文献 | 公有领域；用于室内与案头器物参照 |
| `data/literature/hongloumeng/manifest.json` | 固定来源的公有领域语料清单 | `text` 依据的主要来源；原著点名的物品不得用填充替代 |
| `docs/garden-plan/v0.5/园_定稿包/院落/Y2_怡红院_数据.json` | v0.5 定稿院落数据示例 | 几何、院落布局与既有摆放种子的项目来源 |
| `docs/asset-production-pipeline.zh.md` | 资产制作流水线策划基线 | 仅供制作惯例参考，不作为物品依据 |

参照列中的值均可直接作为 `fill.basis.reference`：纯书名号引用或仓库内存在的文件路径。不接受目录路径，请引用具体文件，例如语料清单或院落数据文件。

最终被引用的参照须按仓库素材来源记录规则写明来源、作者与许可。不要向仓库抄录受版权保护的内容；公有领域文献作为参照注明，不作长段转录。
