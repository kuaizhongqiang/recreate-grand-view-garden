# Blender Workspace

English | [中文](README.zh.md)

The `blender/` directory holds editable Blender sources and pipeline artifacts as the project moves toward 3D garden scenes. It currently contains the generated shared base under `blender/base/`; no `.blend` files, type modeling scripts, runtime exports, or garden scenes have been committed yet.

## Layout

| Path | Purpose |
| --- | --- |
| `blender/` | Editable type-asset sources at `blender/<asset>/<asset>.blend`, reproducible modeling `.py` scripts, recorded manual steps, and pipeline artifacts under `blender/base/` and `blender/blockout/<scene-slug>/`. |
| `blender/base/` | Generated shared base files (`base.json`, `terrain.glb`, `water.glb`, `shared-base.blend`, `shared-base-preview.png`, `shared-base-preview-detail.png`), the reproducible `generate-base.mjs` and `generate-base-blend.py` scripts, and approved change records under `changes/`. |
| `public/models/` | Reviewed runtime exports served by Vite at `public/models/<asset>/<asset>-lod<n>.glb`, normally glTF 2.0 binary (`.glb`). |
| `docs/development.md` | Prerequisites, dependency setup, verification, and the human-facing modeling workflow summary. |

## Workflow at a glance

- Inspect the live scene read-only and capture a visual baseline before making a scoped change.
- Prefer named collections, objects, and materials; treat unknown dimensions as unverified instead of inventing approved measurements.
- Re-read scene data and inspect rendered views from relevant angles after meaningful changes; a non-empty mesh is not proof of visual correctness.
- Export only reviewed assets, confirm the exporter finishes, and re-import the `.glb` to check names, extents, and materials before calling it web-ready.

## Shared base

The shared base is the generated, frozen elevation and water baseline for the garden. Run `npm run base:generate` (`node blender/base/generate-base.mjs`) to regenerate it from the v0.5 master plan and courtyard data; `npm run check:base` verifies the checked-in artifacts against a fresh deterministic generation, and `npm run check` includes that check. Never hand-edit the generated files.

- Generated files are `blender/base/base.json`, `blender/base/terrain.glb`, and `blender/base/water.glb`. `base.json` records the elevation datum, water surface, pond bed, shoreline blend, hill height table, each courtyard's sampled elevation, in-core natural relief, and transition band width, assumption flags, continuity and slope assertion results, gap notes, and the SHA-256 checksums and byte counts of the terrain and water files.
- The terrain mesh follows the v0.5 `boundary`, six `hills` ellipses, and every scene `local_core`; the water mesh carries water surface at `z = -0.40 m`, pond bed at `z = -1.20 m`, and the `2 m` shoreline blend for the master plan water polygons and in-core courtyard water entries.
- The generator asserts continuity at every `local_core` edge and transition band outer edge, and asserts that the blended slope inside every band is at most `0.5`; a failed assertion stops generation.
- The manifest gap notes record the #107 schematic state of roads, water, and garden scenery, the Y11 and Y13 waterside face gaps, the unconnected Y1 channel, and the #108 named deferred buildings described in the [asset production prerequisite decisions](../docs/asset-prerequisite-decisions.md).

The generated inspection model `blender/base/shared-base.blend` and its renders `blender/base/shared-base-preview.png` (overview) and `blender/base/shared-base-preview-detail.png` (close view) present the shared base as a site model: elevation-colored terrain with contours and smooth carved water channels on a plinth, simple architecture massing built from the v0.5 courtyard data (platforms, columns, walls with openings, placeholder roofs, galleries, bridges, rocks, and trees), courtyard labels, paper backdrop, title, scale bar, and north arrow. The architecture is simplified inspection massing, not a white model or final roof form. Regenerate the scene and both renders from the frozen `baseVersion: 1` artifacts in Blender 5.3.1 with `blender --background --factory-startup --python blender/base/generate-base-blend.py`; the script reads `base.json`, `terrain.glb`, `water.glb`, and the v0.5 courtyard data without modifying the frozen base files. The display water smooths and follows the v0.5 master plan water chains at the plan's 4 m stroke width, while the original `water.glb` meshes stay in the hidden `FrozenWaterReference` collection. The scene is an inspection preview only and does not change the frozen base version.

The first frozen base is `baseVersion: 1` and needs no change record. Later changes follow the recorded version path described in the [asset production pipeline planning baseline](../docs/asset-production-pipeline.md): regenerate the base with the new version and add `blender/base/changes/<baseVersion>.json` in the same pull request. Only the maintainer or code owner approves a base change. The generator validates the record and the one-step increment before writing; run `npm run base:generate -- --version <n>` after adding the record.

A change record has the following shape:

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

- `baseVersion` is the new version and `previousVersion` must equal `baseVersion - 1`.
- `changeClass` is one of `datum`, `water`, `shoreline`, `terrain`, `assumption`, or `tooling`.
- `affectedCourtyards` lists scene IDs such as `Y2`, `JY`, or `TB`, or `["all"]`; `affectedChunks` lists terrain cell IDs `c<col>r<row>` from `c0r0` to `c6r7` (7 by 8 cells of 64 m), or `["all"]`.
- `reason`, non-empty `before` and `after` values, `evidence`, and `approval` are required; `approval.role` is `maintainer` or `code-owner`, `approval.approvedBy` is the approving handle, and `approval.approvedIn` names the approving pull request.

## Asset requirements

- Use only original, public-domain, or properly licensed content. Record source, author, license, modifications, Blender version, and verification evidence for every asset.
- Paid generators and external asset libraries require explicit approval, and a provenance review before any resulting asset is committed.
- The default handoff is glTF 2.0 binary (`.glb`) unless the user approves another format. Keep source `.blend` files as the source of truth.
- Type-asset sources and runtime exports follow one nested convention: `blender/<asset>/<asset>.blend` and `public/models/<asset>/<asset>-lod<n>.glb`, where `<asset>` is the catalog asset ID such as `asset-rock-008` and `<n>` is the registered LOD level (`0` through `3`); paths stay lowercase, and the catalog validator rejects flat or mismatched paths and sources. The shared base and blockout artifacts follow the [asset production pipeline planning baseline](../docs/asset-production-pipeline.md).
- Do not add demonstration or test models to the repository merely to exercise the workflow. Apart from the generated shared base, this directory remains a reserved convention until a scoped modeling task is approved.

## Related guides

- [Root project README](../README.md): product overview, quick start, and repository map.
- [Development guide](../docs/development.md): setup, verification, and the full modeling workflow.
- [blender/AGENTS.md](AGENTS.md): agent-facing inspection, modeling, export, and provenance rules.
