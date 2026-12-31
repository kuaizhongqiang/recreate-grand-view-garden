# Asset data model

English | [中文](asset-data-model.zh.md)

This document describes the three-layer asset data model implemented for the asset data milestone. It records item types, per-courtyard placements, and the evidence behind both. Formal modeling, finalized art direction, and runtime loading remain out of scope, and narrative facts stay in the [literature corpus and narrative data model](data-model.md).

## Layers

| Layer | Scope | Main files |
| --- | --- | --- |
| Type catalog | What a kind of thing is, its business code, opening fit rule, evidence, and exported models | `data/assets/catalog.json` |
| Placement list | Where one instance sits, its asset type, host location, evidence, and status | `data/assets/placements/<sceneId>.json` |
| Scene assembly | Which courtyard data and placement lists build one runtime scene | `docs/garden-plan/README.md` and scene IDs from the v0.5 master plan |

The type and placement layers are separate files so one type can be reused across courtyards. Structural shell geometry such as walls, column grids, floors, platforms, and terraces stays in the v0.5 courtyard data and is not duplicated in either asset file. Openings stay in the courtyard `openings` array and resolve to a catalog type through a fit rule.

## Files and schemas

- `data/schema/asset-catalog.schema.json` defines the asset type catalog with JSON Schema 2020-12.
- `data/schema/placement-list.schema.json` defines a placement list with JSON Schema 2020-12; it accepts the `courtyard-local` frame for one scene from the v0.5 master plan or the `garden` frame for the whole-garden list.
- `data/assets/catalog.json` and `data/assets/code-registry.json` hold the type catalog and controlled business codes; see the [asset code registry guide](asset-code-registry.md).
- `data/assets/placements/` holds one placement list per scene ID from the v0.5 master plan, including `JY` and `TB` which share the Y12 courtyard data file.
- `data/assets/placements/garden.json` is the optional whole-garden list (`sceneId` and `frame` both `garden`) for terrain and set-dressing entries; create it only when garden-frame entries exist.
- `data/assets/collation/candidates.json` and `data/assets/collation-report.json` hold text-extraction candidates and the collation report.
- `data/assets/placement-coverage-report.json` records per-scene placement counts, opening fit matches, unmapped entries, and entries skipped outside `local_core`.

## Identifiers and codes

- A stable asset ID uses lowercase ASCII kebab-case with an `asset-` prefix; a placement ID uses a `placement-` prefix.
- A business code such as `窗01-02-05a` is the human-facing classification code assigned through the controlled registry; it may contain Chinese characters.
- The code answers which class an item belongs to and the ID answers which recorded entry; every catalog type carries both.

## Evidence

Every catalog type and every placement carries an evidence block with one `kind` value:

- `text` requires at least one `sourceRefs` entry pointing into the imported corpus with chapter, paragraph range, and a short quote. Every evidence pointer requires `paragraphStart` and `quote`; `paragraphEnd` is optional and validated when present, and the quote is verified against the cited paragraph range.
- `inferred` requires a non-empty `reasoning` string and may carry `sourceRefs` for the related passage; any included references follow the same required `paragraphStart` and `quote` rule.
- `fill` requires a non-empty `reference` and `reason` and must not carry `sourceRefs`; `reference` is either a workspace-relative repository path with an optional `#/json/pointer` or a bracketed bibliographic citation such as `《長物志》`, and paths and JSON pointers must resolve. See the [asset fill rules](asset-fill-rules.md).

No record may omit its evidence, and a fact without a source must not be recorded as `text`. Source references reuse the narrative catalog `SourceRef` fields (`sourceId`, `chapterId`, one-based `paragraphStart` and optional `paragraphEnd`, and `quote`), while evidence pointers tighten the contract so `paragraphStart` and `quote` are required and checked against the corpus.

## Models and LOD

- Each model entry lists the exported glb path at `public/models/<asset>/<asset>-lod<n>.glb` matching its `lod`, triangle count, SHA-256 checksum, source `.blend` path at `blender/<asset>/<asset>.blend`, and Blender version; the schema patterns and catalog validator require the nested per-asset directory, LOD suffix, and source path to match the owning type ID and entry LOD.
- LOD belongs to the type, so a window type may carry several levels while a small prop carries one; `lodSwitchDistance` is optional on the type, must be greater than 0 and at most 80 m, and may only shorten the LOD0 switch distance while the 180 m and 320 m boundaries stay fixed.
- Only exports enter the runtime; editable `.blend` sources stay under `blender/` and follow the Blender handbook. Catalog types currently carry empty `models` arrays until a model is exported.
- Placement and set-dressing glb exports mark placement instances as glTF instanced meshes (`EXT_mesh_gpu_instancing`) or place non-instanced placement meshes under a node whose name contains `scatter` (case-insensitive); structural meshes stay non-instanced and outside `scatter` names so measurement counts placement instances separately from structural geometry.

## Coordinates and assembly

- Units are metres; courtyard-local and garden axes are x east, y north, z up, and the runtime converts to (x, z, -y).
- Every courtyard placement file uses the `courtyard-local` frame with a scene ID from the v0.5 master plan; `data/assets/placements/garden.json` uses the `garden` frame with `sceneId` `garden`. Courtyard-local coordinates plus the scene offset give garden coordinates.
- Garden-frame positions are garden coordinates: they must lie inside the master plan `boundary` polygon, outside every scene's offset `local_core`, and at `z >= -1.20`. The lower bound is the garden pond bed (`z = -1.20 m`) from the pipeline baseline, so placements at the water surface (`z = -0.40 m`) and underwater set-dressing points are representable; positions below the pond bed are rejected. An object inside a courtyard `local_core` belongs to that scene's courtyard-local file, so one location never appears in both frames; evidence rules match courtyard placements.
- Windows and doors are mapped through an opening fit rule keyed by opening name and size against the courtyard `openings` array, so opening positions have a single source in the courtyard data.
- Seeded placements contain objects inside the scene's `local_core`; entries outside `local_core` are skipped and listed in the coverage report.
- The status vocabulary is `proposed`, `blockout`, `in_review`, `production`, `retired`, reused from the narrative catalog.

### Garden-frame example structure

The following minimal `data/assets/placements/garden.json` structure is a structural example for #97 Terrain and #101 set-dressing write-back; its IDs, asset reference, position, and reason are placeholders, not production data. It uses a point inside the master plan `boundary`, outside every scene `local_core`, and at the allowed datum, with `fill` evidence pointing to the master plan file.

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

- Use this structure only as the field and evidence template; replace placeholder IDs, positions, and reasons with real write-back records before creating `data/assets/placements/garden.json`.
- Water-surface or underwater garden-frame entries use heights from the pond bed `z = -1.20` up to the water surface `z = -0.40`, inclusive; keep the point outside every `local_core` and inside `boundary`.
- #97 records the base manifest gaps notes and terrain output separately; #101 derives runtime chunks and performance validation from the same base and placement inputs.

## Validation

Run the Node tests and checks from the repository root:

```text
npm test
npm run check
npm run check:assets
```

`scripts/asset-data.mjs` provides the dependency-free schema subset validator and cross-record checks; `scripts/check-asset-data.mjs` is the CLI used by `npm run check`. Catalog type evidence is checked against the corpus with the same rules as placement evidence. Failure cases cover a dangling `assetId`, `text` evidence without `sourceRefs`, `text` evidence without `quote` or `paragraphStart`, invalid catalog evidence, flat or mismatched model export paths, LOD suffix mismatches, mismatched model source paths, out-of-range `lodSwitchDistance` values, coordinates outside `local_core`, a garden-frame position outside the master plan `boundary`, inside a scene `local_core`, or below the garden pond bed, a garden file with the wrong name, a mismatched `sceneId` and `frame`, duplicate IDs within or across scene and garden files, a missing or unknown `frame`, a garden file missing required list or placement fields, a placement file for an unknown scene, `fill` evidence without `reference` or `reason`, dangling fill paths or JSON pointers, duplicate or missing registry keys, quotes not found in the cited paragraph, and missing opening fit rules.

## Generation workflow

The checked-in asset data is generated in this order and verified for determinism by the tests:

```text
npm run assets:extract
npm run assets:catalog
npm run assets:placements
npm run check:assets
```

`scripts/extract-asset-evidence.mjs` searches the 120-chapter corpus by courtyard aliases, section hints, and item keywords after normalizing traditional and variant characters for matching. Repeated mentions of one item and one evidence kind merge into one candidate with all matching `SourceRef` entries; a mention is recorded as `text` only when its paragraph names the courtyard directly, or when a section hint and the courtyard alias together resolve it. The same item may therefore have separate `text` and `inferred` candidates, paragraphs naming multiple courtyards without a resolving section hint are listed in the report `ambiguous` array, and doubtful hits are recorded without marking them as `text`. `scripts/build-asset-catalog.mjs` merges textual candidates with the v0.5 courtyard data into catalog types and allocates codes through the registry; it takes only `text` references for a type's `text` basis. `scripts/seed-asset-placements.mjs` converts furniture, trees, rocks, planted areas, and bamboo points from the courtyard data into placement seeds and reports opening fit coverage.

## Resolved design questions

- Placement lists are one file per scene under `data/assets/placements/`, with scene IDs from the v0.5 master plan, plus an optional whole-garden `garden.json` for terrain and set-dressing entries in the `garden` frame.
- Windows and doors are mapped through opening fit rules instead of being listed as placements; structural geometry stays in the courtyard data.
- The asset schemas are standalone files under `data/schema/` rather than extensions of the narrative catalog schema.

## Open questions

Model entry fields and LOD switch distances are settled by the [asset production pipeline planning baseline](asset-production-pipeline.md).

- Whether placement lists later split by individual building or room when a courtyard grows large, and how `locationId` maps to narrative location records.
- Whether further collation passes need newer editions or commentary variants beyond the pinned corpus.
