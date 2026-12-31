# Asset fill rules

English | [中文](asset-fill-rules.zh.md)

The novel cannot list every furnishing and courtyard object, so fill items are unavoidable. This document defines when a `fill` record may be added, what it must contain, how it is validated, and which references may be consulted. Fill items stay distinguishable from textual evidence so reviewers can tell what has a source and what art added.

## Ordering

Textual extraction runs before any fill item is added. The extraction and collation outputs under `data/assets/collation/` and `data/assets/collation-report.json` must exist before the validator accepts fill records. Extraction produces `text` and `inferred` candidates first; fills then cover gaps per courtyard.

## Record template

Every fill record uses the shared evidence block with `kind`, `reference`, and `reason`:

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

A catalog type record carries the same `basis` block in place of a placement position.

## Validation rules

- `kind` must be `fill`; a fill record must never claim `kind` as `text`.
- `reference` must be a non-empty string in one of two forms: a workspace-relative repository path such as `docs/garden-plan/v0.5/园_定稿包/院落/Y2_怡红院_数据.json#/furniture/0`, where the file and optional JSON pointer must resolve, or a bracketed bibliographic citation such as `《長物志》`; paths may not leave the repository and JSON pointers are accepted only after `.json` paths.
- `reason` must be a non-empty string explaining why the item is added at that place.
- `sourceRefs` must not be attached to fill evidence; textual quotes belong to `text` or `inferred` evidence.
- The placement carries its position and status; catalog types carry nominal size and status.
- The status vocabulary is `proposed`, `blockout`, `in_review`, `production`, `retired`; fill items start as `proposed` and pass review before production.
- `npm run check:assets` rejects incomplete fill evidence, malformed citations, missing extraction outputs, missing reference files, and JSON pointers that do not resolve.

## Candidate references

| Reference | Type | Note |
| --- | --- | --- |
| `《長物志》` | Ming dynasty source on household objects and garden settings by 文震亨 | Public domain; cite by chapter and object description without copying long passages |
| `《園冶》` | Ming dynasty garden design source by 計成 | Public domain; use for garden structures and planting conventions |
| `《閒情偶寄》` | Qing dynasty source on furnishing and daily objects by 李漁 | Public domain; use for interior and tabletop objects |
| `data/literature/hongloumeng/manifest.json` | Pinned public-domain corpus manifest | Primary source for `text` evidence; do not substitute fill for a named item |
| `docs/garden-plan/v0.5/园_定稿包/院落/Y2_怡红院_数据.json` | Finalized v0.5 courtyard data example | Project source for geometry, courtyard layout, and existing object seeds |
| `docs/asset-production-pipeline.md` | Asset production pipeline planning baseline | Planning reference for production conventions only; not evidence of an item |

Values in the Reference column are accepted `fill.basis.reference` forms: a pure bracketed citation or an existing repository file path. Directory paths are not accepted, so cite a concrete file such as the corpus manifest or a courtyard data file.

Any reference that ends up cited must record source, author, and license under the repository asset provenance rules. Do not copy copyrighted content into the repository; public-domain works are cited as references rather than transcribed at length.
