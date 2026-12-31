# Asset production pipeline (planning baseline)

English | [中文](asset-production-pipeline.zh.md)

This document is the planning baseline for the production pipeline milestone. It describes how the courtyards and the garden are produced once the [asset data model](asset-data-model.md) milestone is complete: the seven-stage pipeline and its gates, the shared elevation and water base, the blockout batch, the Y2 Yihong Courtyard pilot, shared-type and hero-model rules, runtime loading partitions, performance validation, and the milestone acceptance baseline. The planning decisions below, including the resolved open questions, are settled for this pipeline; production has not started, and this document adds no production artifacts and changes no schema, model, or runtime code. The asset data milestone is assumed complete, so production takes its type catalog, placement lists, evidence records, code registry, and the v0.5 garden plan package as input.

## Stages and gates

| Stage | Input | Exit artifact | Gate condition |
| --- | --- | --- | --- |
| Blockout | Courtyard and master plan data, shared base | Volume `.blend`, low-poly glb, consistency report | Dimensions match data; spacing and clearance hold; no detail modelling |
| White model | Blockout plus plan module values | LOD0 mesh: columns, walls, openings, terraces, roof volumes | No textures; no clipping or floating parts; openings align with `openings`; roof assumptions written down |
| Textures | White model plus art direction | UVs, materials, texture specification | Starts only after a recorded ink-wash 3D and cel-shaded art-direction decision and material and texture specification; before that, only placeholder materials from `?preview=shader` may be used and the textures gate stays closed |
| Placement | Shared base, placement seed lists | Placement output written back to JSON | Every entry has an `assetId` and evidence; window fit matches `openings` |
| Terrain | Master plan `boundary`, `hills`, `water` | Garden terrain mesh with LOD | Elevations join courtyard ground; water level is single-valued; coarse hill assumptions recorded |
| Set dressing | Terrain, courtyards, vegetation and rocks | Scatter instances written back to placement lists | Instance counts within budget; structural geometry unchanged |
| Performance validation | The runtime scene in three.js | Triangle, draw call, texture memory, LOD switch, glb size, frame-rate report | Budget met; over-budget returns to the responsible stage instead of lowering quality globally |

Each stage ends with a gate. Only glb exports that pass a gate enter `public/models/`; intermediate stages stay under `blender/`. Blockout is retained as a candidate for LOD1 or distant proxies instead of being discarded. A gate record lists the stage, the reviewed artifacts and checks, the approval, and any waiver with its reason; a failed gate returns to its own stage.

## Order of work

- Freeze the garden shared base first: one elevation datum, one water-surface level, and coarse terrain and water from the master plan data.
- Produce blockout for all 19 scene units (18 courtyard data files, with `JY` and `TB` sliced from the shared Y12 file) and the garden in one scripted batch before any scene reaches white-model stage.
- Run one courtyard through the whole loop from white model to performance validation to surface interface problems, pausing final textures at the art-direction and material-specification prerequisite while allowing only the interim placeholder-material handoff.
- Then scale the proven loop to the remaining courtyards and the garden.

## Shared base

The shared base is the first frozen artifact: one elevation datum, one water-surface level, coarse terrain and water generated from the master plan data, and the sampling rule for courtyard ground. It applies to both courtyards and the whole garden. The v0.5 master plan defines the 420×455 m outer frame, a six-vertex `boundary`, six `water` polygons, six `hills` ellipses with centre and radii only, and 19 scene placements (18 courtyard data files, with `JY` and `TB` sharing the Y12 file), but it has no garden-wide elevation field or water-surface level.

### Base contents

| Base item | v0.5 source | Base output | Decision |
| --- | --- | --- | --- |
| Elevation datum | Courtyard local z values and platform heights | Garden-wide datum `z = 0.00 m` at general garden ground (Y17 gate ground) | Decided |
| Coarse terrain | Master plan `boundary`, `hills` ellipses, courtyard outlines | Terrain mesh with LOD from the hill height table below, clipped to the courtyard plateau inside every `local_core` | Decided |
| Water body | Master plan `water` polygons and courtyard `water` entries | Water surface at `z = -0.40 m`; pond bed at `z = -1.20 m` with a 2 m shoreline blend | Decided |
| Courtyard ground sampling | Courtyard `local_core`, `platforms` or `floors`, and `ground` | Terrain sampled at each placement `center`, rounded to 0.05 m; hill field zeroed inside `local_core`; outside, natural height clamped to a 0.5-slope cone around the plateau at Euclidean distance from the `local_core` boundary, with the band width computed where the clamp is active | Decided |

Base files are generated by script under `blender/base/` and never hand-edited. The first base is `baseVersion: 1`; `blender/base/base.json` records the datum, water level, pond bed, hill height table, sampled courtyard elevations, assumption flags, and SHA-256 checksums of the generated terrain and water files. For every courtyard the manifest also records the sampled elevation, the largest in-core natural height difference, and the computed slope-limited band width; the generator asserts continuity at `local_core` edges and band outer edges and asserts the blended slope within every band is at most 0.5. An approved change adds `blender/base/changes/<baseVersion>.json` with the previous and new version, change class (datum, water, shoreline, terrain, assumption, or tooling), reason, affected courtyards and chunks, before and after values, evidence, and approval; the version increments by one per change. Only the maintainer or code owner approves a base change, through a pull request that contains both the regenerated base and the change record.

### Elevation and water rules

- The garden elevation datum is `z = 0.00 m` at general garden ground, matching the Y17 gate ground and the v0.5 local-origin convention; the single authoritative water-surface level is `z = -0.40 m`.
- Courtyard ground elevation is sampled from the coarse terrain at the master plan placement `center` (each of `JY` and `TB` uses its own center), rounded to the nearest 0.05 m (sampled elevation `H_c`); hill contributions are zeroed inside `local_core` and local courtyard geometry is offset to `H_c`. Outside `local_core`, at Euclidean distance `d` from its boundary, the terrain height is clamped to `[H_c - 0.5 d, H_c + 0.5 d]`; the transition band is where this clamp is active and ends where the natural hill height meets the cone, so the blended slope never exceeds 0.5.
- Courtyard local coordinates plus the scene offset give garden coordinates, and runtime scene coordinates are `(x, z, -y)` in metres. Production uses the Stage 1 `DEFAULT_MOVEMENT_CONFIG` values of eye height 1.65 m and character radius 0.32 m (`src/stage1/world/collision.ts`); the v0.5 handoff values of 1.6 m and 0.3 m are plan-assembly reference only.
- Only `local_core` is assembled from courtyard data; outside it, ground and water come from the whole-garden terrain, as recorded in the v0.5 finalization record.
- The lowland courtyards whose centers lie outside all hill ellipses sample `0.00 m`; `Y2` samples `0.00 m` at its center but its western corner overlaps the `山脚` hill, with an active band of about 5.3 m, while `TB` samples `+3.15 m` with an active band of about 20.5 m that follows the rising main hill to the east and north.
- Changes to the elevation datum, water surface, or shoreline follow the base change record and versioning rule above; a courtyard never sets its own value.
- Water polygons set the surface at `z = -0.40 m`, the pond bed at `z = -1.20 m`, and a 2 m shoreline blend; bridges, docks, and waterfront pieces reference the single water level.
- The `hills` data are ellipse approximations; the base uses the decided heights, falloff, `local_core` clipping, and transition band above and labels the hill heights as assumptions in the manifest.

### Elevation assumptions

| Assumption | Current v0.5 evidence | Decided handling |
| --- | --- | --- |
| No garden-wide elevation field or datum | Master plan is 2D; courtyard platform and floor `z` values range from 0 to 1.2 m as local heights | Set the datum at `z = 0.00 m` at general garden ground, sample each courtyard at its placement `center`, zero the hill field inside every `local_core`, and record the sampled elevation, largest in-core natural height difference, and slope-limited band width in the base manifest |
| Hills have no height | `hills` entries give only centre, radii, and name | Use main hill 15 m, north-east hills 10 m, western group 8 m, hill foot 3 m, diagonal ridge 4 m, and hillside 4 m; height is `H × (1 - d^2)^2` where `d` is the normalized radius inside the ellipse, taking the maximum where ellipses overlap; clip the field inside `local_core`, clamp outside to the 0.5-slope cone at Euclidean distance from the boundary, assert the blended slope ≤ 0.5 across the band, and label the heights as assumptions in the manifest |
| Water surface level is absent | `water` polygons are 2D outlines | Set the surface at `z = -0.40 m` and the pond bed at `z = -1.20 m` with a 2 m shoreline blend; reference this single level from all water and waterfront pieces |
| Elevations and sections use old dimensions | Finalization record says they were not redone to v0.5 dimensions | Re-derive the coarse base from v0.5 data only; do not import old elevations, and record differences as base manifest notes until corrected |
| Water system is schematic | Finalization record lists an unconnected Y1 channel and Y11 and Y13 waterside faces not facing the water | Record the gaps in the base manifest and correct them in the terrain or courtyard stages with a base change record when they affect datum, water level, or shoreline |
| White-model walkthrough is pending | Finalization record asks for a white-model walkthrough | Run the Y2 white-model walkthrough at the pilot gate and record pass or fail as gate evidence |

## Blockout batch

Blockout is produced by script in one batch for all 19 scene units (18 courtyard data files, with `JY` and `TB` sliced from the shared Y12 file) and the garden before any scene reaches white-model stage. The batch takes the v0.5 master plan data, the courtyard data files, and the shared base as input and writes inspectable `.blend` files, low-poly glb files, and a consistency report. Hand-blocking per courtyard and skipping blockout are rejected because they are slow, non-repeatable against data, or bake assumptions such as roof shapes into later stages.

### Generation rules

- Each scene unit uses its placement offset and `local_core`; an object belongs to a scene only when its anchor lies inside that scene's `local_core` (column and furniture `x,y`, platform center, polygon centroid), regardless of whether the courtyard data file is shared. Objects outside every scene core are excluded from blockout and listed in the consistency report: single-scene data excludes the 14 out-of-core furniture entries (Y8 2, Y10 3, Y15 5, Y16 4), matching the skipped entries in the placement coverage report; for Y12 this assigns 18 columns and 2 platforms to `JY` and 8 columns and 2 platforms to `TB`, splits ground polygons per polygon centroid, and excludes 17 furniture entries plus 5 ground polygons outside both cores.
- Per scene unit, the script builds volumes from the sliced column grid in `columns`, platforms (or `floors` for Y1), wall lines in `walls`, and the placement offset.
- Roofs are placeholder volumes only and are labelled as assumptions; the stage adds no column bases, brackets, lattice bars, railings, textures, final roof curves, vegetation, or set dressing.
- The garden layer gets placeholders for the master plan `boundary`, water polygons, and hill ellipses.
- When output dimensions disagree with data, the script or the data is fixed; the `.blend` is not hand-edited.
- The batch is deterministic: running the same inputs twice yields the same geometry, names, and report.

### Outputs and consistency report

Naming uses lowercase scene slugs and keeps pre-gate blockout files out of the runtime: `<scene-slug>` is the lowercase scene ID (`jy` and `tb` for the two Y12 scenes; there is no `y12` scene unit), editable sources and low-poly exports live at `blender/blockout/<scene-slug>/<scene-slug>-blockout.blend` and `blender/blockout/<scene-slug>/<scene-slug>-blockout.glb`, the per-scene report is `blender/blockout/<scene-slug>/<scene-slug>-consistency-report.json`, and the summary is `blender/blockout/consistency-summary.json`.

The consistency report asserts at least:

- Units are metres and axes follow the v0.5 convention; garden coordinates equal local coordinates plus the offset.
- Column, wall, and platform counts and positions equal the sliced scene data under the same anchor rule within `local_core` (with `floors` used for Y1), the scene bounding box stays inside `local_core`, and every out-of-core object excluded by the anchor rule is listed and matches the placement coverage report.
- Garden extents match the master plan boundary and the 420×455 m frame.
- Every roof volume and hill surface is marked as an assumption, and no detail geometry or texture is present.
- The regenerated report matches the checked-in report byte-for-byte, and the batch records the base version and source data revision it used.

Low-poly blockout meshes are LOD1 or distant-proxy candidates only; they do not enter the runtime directly. Pre-gate exports stay under `blender/blockout/`. A type-derived blockout mesh is promoted to `public/models/<asset>/<asset>-lod1.glb` or `-lod2.glb` only after its gate passes and a `models[]` entry with checksum is registered under the shared-type rules. Courtyard shell blockout exports are scene-level reference artifacts, not catalog type `models[]` entries, and stay out of `public/models/` unless a later scene-level manifest and gate admit them.

## Y2 Yihong Courtyard pilot

After the garden blockout batch, Y2 Yihong Courtyard runs the whole loop from white model to performance validation before the loop is scaled to the remaining courtyards and the garden. Y2 is chosen because the corpus describes it more finely than Xiaoxiang Lodge: with the courtyard alias sets in `scripts/extract-asset-evidence.mjs`, Y2 aliases (`怡紅院`, `怡紅快綠`, `紅香綠玉`) occur 91 times across 45 chapters and 76 paragraphs while Y1 aliases (`瀟湘館`, `有鳳來儀`) occur 74 times across 39 chapters and 63 paragraphs; exact-name counts are `怡紅院` 83 occurrences across 44 chapters and 73 paragraphs, and `瀟湘館` 68 occurrences across 38 chapters and 58 paragraphs, and the traditional-character corpus has no hits for the simplified spellings. Chapter 17 gives Y2 exterior and interior descriptions in paragraphs 26–27 (paragraph 26 carries `紅香綠玉`, paragraph 27 relies on the section hint 26–27) and Y1 one description in paragraph 7 reached through the section hint 7–8 (with `有鳳來儀` in paragraph 8); chapter 41 adds a Y2 interior passage. Its courtyard data is also more complex (94 columns, 25 openings, 26 ground entries, and 12 furnishings against 41 columns, 17 openings, 9 ground entries, and 5 furnishings in Y1), and it uses the common schema while Y1 needs separate `floors` handling. Its data also holds 31 walls, 3 platforms, 5 steps, 8 trees, 1 rock, 3 planted areas, 1 bridge, 1 water polygon, and 2 routes, and `data/assets/placements/Y2.json` starts from 22 placement seeds.

### Pilot sequence and interface checkpoints

| Step | Exit artifact | Interface or check exposed |
| --- | --- | --- |
| Blockout | Y2 volume `.blend`, low-poly glb, consistency report | Scene offset, extent, and data check for the pilot |
| White model | LOD0 mesh: columns, walls, openings, terraces, roof volumes | Opening alignment with the 25 `openings` entries, roof assumptions, and export convention |
| Textures | Placeholder materials from `?preview=shader` only for the interim handoff; hold point for the textures gate (not a pass) | Art-direction and material-specification prerequisite and material handoff |
| Placement | Placement result written back to `data/assets/placements/Y2.json` | Seed import, round trip back to JSON, and window fit |
| Terrain interface | Y2 base contact check and seam report | Datum and water-level continuity with the shared base |
| Set dressing | Scatter instances written back to placement lists | Instance budget and structural geometry separation |
| Performance validation | Y2 three.js performance report | Triangle, draw call, texture memory, LOD switch, glb size, and frame-rate measurement |

The textures stage's art-direction prerequisite is recorded as an interim decision in the [asset production prerequisite decisions](asset-prerequisite-decisions.md): before the formal art-direction decision and material and texture specification are recorded, the pilot's textures step may run only as an interim placeholder-material handoff check using the provisional three-tone cel and ink-wash placeholder materials of `?preview=shader`, cannot be marked passed as the textures gate, and leaves the final art direction open. The pilot validates the shared base and terrain interface before batch terrain work; seam checks run at the Y2 boundary and again in the terrain stage.

### Pilot deliverables

The pilot report records, for every step, the exit artifact, the checks performed, pass or fail, the interfaces that needed change, the scripts and naming that proved reusable, and changes to this document and the stage gates. It is attached to the pipeline milestone and does not unilaterally freeze the methodology. The pilot excludes final art direction, final texture art, batch production of the other courtyards, and implementation of the three.js runtime loader; it measures and reports only.

## Shared types, variants, and hero-model branch

### Single-writer and variant rules

- Each type asset is single-writer: it is edited only in its source `blender/<asset>/<asset>.blend`, and courtyards reference it instead of keeping private copies.
- Each scene writes only its own placement file under `data/assets/placements/` and its own `.blend`; `JY` and `TB` own separate `jy` and `tb` `.blend` files and treat the shared Y12 data as read-only reference; a scene is the sole writing scope for placement and set dressing.
- When a courtyard needs a new style, it requests a variant for the type asset; the variant receives a code through the registry (`data/assets/code-registry.json`) instead of being edited in place.
- Business codes follow the registry grammar, for example `窗01-02-05a`; a published code is never rewritten or reassigned, and regeneration preserves existing key to code and `assetId` mappings.
- Type records carry `id`, `code`, `models[]`, optional `lodSwitchDistance`, and `status`; model entries carry `lod` (`lod0` through `lod3`), `path` at `public/models/<asset>/<asset>-lod<n>.glb` matching the entry LOD, `triangles`, `sha256`, `source` at `blender/<asset>/<asset>.blend`, and the Blender version.
- Only gate-passing glbs are registered in `models[]`, using lowercase asset names and one entry per LOD level; the schema pattern and catalog validator require the nested per-asset path with matching LOD suffix and source path.

### Hero-model branch

- Hero models that need manual high detail form a separate branch made by hand on demand; they are not interleaved into the seven-stage mainline.
- A placed catalog type is triggered into the hero branch when it meets at least two of: `text` evidence (a `text` basis with at least one corpus passage); entrance focal group (a paired object group at the Y17 garden entrance, with both members qualifying); scarce placement (at least one and at most three placements across all scenes); or evidence depth or detail demand (at least two evidence references, a documented close-view interaction, or a standard model that exceeds the LOD0 budget).
- The initial hero set is the exhaustive set of placed types meeting at least two of these data-verifiable criteria; additions are selected at each courtyard's white-model gate using the same criteria with their met criteria recorded.
- A hero model is registered as a higher level of the same type asset (for example `lod0` when the standard model is lower) or as a separate catalog type with its own code and `assetId`.
- Manual steps are recorded in the source `.blend` notes and the pull request provenance together with author, license, and modifications; the model entry keeps the standard fields until a schema extension is agreed. No hero model is scheduled in the batch, and concrete art specifications remain outside this pipeline baseline.

At baseline every `models[]` array is empty, so the LOD0-budget arm of evidence depth or detail demand cannot be satisfied yet; initial selection uses only the data-verifiable criteria from the catalog and placement files and lists every placed type that meets at least two:

| Type | Evidence | Placements | Met criteria |
| --- | --- | --- | --- |
| `asset-plant-009` | `text`, 2 passages | 6 (Y5, Y10, TB) | Text evidence; evidence depth (2 references) |
| `asset-plant-018` | `text`, 1 passage | 2 (Y2) | Text evidence; scarce placement (2) |
| `asset-plant-020` | `text`, 2 passages | 10 (Y8) | Text evidence; evidence depth (2 references) |
| `asset-plant-022` | `text`, 1 passage | 1 (Y2) | Text evidence; scarce placement (1) |
| `asset-plant-037` | `text`, 2 passages | 9 (Y1, Y2, Y5) | Text evidence; evidence depth (2 references) |
| `asset-rock-008` | `text`, 2 passages | 3 (Y2, Y14, TB) | Text evidence; evidence depth (2 references); scarce placement (3) |
| `asset-rock-010` | `text`, 1 passage | 1 (Y17) | Text evidence; scarce placement (1) |
| `asset-utensil-011` | `fill` basis at Y17 | 1 (Y17 entrance) | Entrance focal group (pair); scarce placement (1) |
| `asset-utensil-012` | `fill` basis at Y17 | 1 (Y17 entrance) | Entrance focal group (pair); scarce placement (1) |

## Runtime chunks and performance validation

### Authoring and runtime units

- The authoring unit is a courtyard plus the single whole-garden terrain and water body; the garden is never authored in tiles, and only `local_core` of a courtyard is assembled into the garden.
- Runtime chunks are derived by script from the same master plan and base data, never hand-cut during production: 64 m terrain grid cells over the 420×455 m outer frame, giving 7 columns by 8 rows (56 cells, with cells outside `boundary` clipped or skipped), and the 19 scene units (18 courtyard data files, with `JY` and `TB` sharing Y12).
- Streaming uses AABB distance: terrain cells are all resident and select LOD0 within 80 m, LOD1 from 80 m to 180 m, LOD2 from 180 m to 320 m, and LOD3 beyond 320 m by the minimum distance from the camera to the cell bounds; courtyard units use the minimum distance from the camera to the scene's transformed `local_core` AABB and load at 320 m or less, unload only above 360 m (40 m hysteresis), with LOD0 within 80 m, LOD1 from 80 m to 180 m, LOD2 from 180 m to 320 m, and LOD3 from 320 m to unload; camera frustum culling affects rendering only, not residency, and a type's `lodSwitchDistance` may only shorten its LOD0 switch boundary (greater than 0 and at most 80 m), while the 180 m and 320 m boundaries stay fixed.
- Chunk derivation is deterministic and reruns whenever the shared base changes, so runtime partitions never become a second source of truth.

### Seam checks

Seam checks run once in the pilot and once in the terrain stage and are recorded in their reports:

- Adjacent terrain cells share boundary vertex positions within tolerance with no gaps or overlaps.
- Water surfaces across cell boundaries keep one water level and continuous shorelines.
- Courtyard edges meet terrain within tolerance and respect the shared datum and offsets.
- Chunk bounding boxes and runtime coordinates match the master plan conversion `(x, z, -y)`.

### Performance metrics and budgets

Performance validation runs in three.js against the runtime scene at 1920×1080 with hardware WebGL on the reference machine used for the Stage 1 acceptance report (Intel Core i5-12490F, NVIDIA GeForce RTX 3060). The following aggregate caps are fixed for the pipeline and include every resident terrain cell and every loaded courtyard unit whether or not it is in the camera frustum; `renderer.info.memory.textures` also counts uploaded textures for off-frustum loaded units. Per-unit caps must fit within the aggregate caps; the worst case under these caps and the streaming rules is 929,000 triangles, 177 draw calls, and 358 MiB of uploaded textures. Because `lodSwitchDistance` can only shorten the LOD0 boundary up to 80 m, overrides never move a unit to a more expensive LOD than the default tiers and the worst-case totals cover every valid override. Changing a budget requires a recorded review decision with its reason.

| Metric | Measurement | Budget |
| --- | --- | --- |
| Triangles | `renderer.info.render.triangles` per view and per unit | Frame ≤ 1,000,000. Courtyard: LOD0 ≤ 60,000, LOD1 ≤ 15,000, LOD2 ≤ 4,000, LOD3 ≤ 1,000. Terrain cell: LOD0 ≤ 12,000, LOD1 ≤ 3,000, LOD2 ≤ 800, LOD3 ≤ 200. Worst case: 702,000 courtyard + 227,000 terrain = 929,000 |
| Draw calls | `renderer.info.render.calls` per view and per unit | Frame ≤ 250. Courtyard: LOD0 ≤ 10, LOD1 ≤ 3, LOD2 ≤ 1, LOD3 ≤ 1; each terrain cell 1 draw call. Worst case: 56 terrain + 121 courtyard = 177 |
| Texture memory | `renderer.info.memory.textures` and estimated bytes | Frame ≤ 384 MiB including resident terrain and loaded courtyards regardless of frustum. Shared terrain set ≤ 64 MiB total; courtyard LOD0 ≤ 24 MiB, LOD1 ≤ 8 MiB, LOD2 ≤ 2 MiB, LOD3 ≤ 0.5 MiB. Worst case: 64 + 294 = 358 MiB |
| LOD switching | `lodSwitchDistance` behavior, visible popping, and transition cost | No visible popping; default switch distances are 80 m, 180 m, and 320 m; `lodSwitchDistance` may only shorten the LOD0 switch (0 < value ≤ 80 m), while the 180 m and 320 m boundaries stay fixed |
| glb size | Exported file size and `sha256` per registered model | Each registered model ≤ 8 MiB; each courtyard LOD0 export set ≤ 40 MiB |
| Frame rate | Sustained frame rate at target viewpoints, reported as average and low percentile, without hiding stutter in an average | 60 FPS average target and 30 FPS floor (p95 frame time ≤ 33.33 ms) with no sustained stutter |

When a metric exceeds budget, the report names the metric, the value, the responsible stage, and the proposed fix; work returns to that stage rather than lowering quality globally.

### Over-budget fallback rules

- Triangles or glb size over budget return to the white-model or blockout stage to simplify geometry and exports.
- Draw calls over budget return to placement, textures, or set dressing to merge batches and reduce material switches.
- Texture memory over budget returns to the textures stage to reduce texture size or share atlases.
- Frame rate below the floor triggers profiling and a fix in the largest contributing stage, followed by a fresh measurement.
- Global quality reduction is not allowed; changing a budget requires a recorded review decision with its reason.

## Data contracts and exports

- Only gate-passing glbs are exported under `public/models/<asset>/<asset>-lod<n>.glb` with stage-independent names and are registered in `models[]` of the type catalog with `lod`, `path`, `triangles`, `sha256`, `source` at `blender/<asset>/<asset>.blend`, and Blender version.
- Blender sources live under `blender/`; unpassed intermediate stages are not published to the runtime.
- Placement adjustments made in Blender are written back to the placement JSON, and the next round starts from that JSON.
- Placement and set-dressing exports mark placement instances as glTF instanced meshes (`EXT_mesh_gpu_instancing`) or place non-instanced placement meshes under a node whose name contains `scatter` (case-insensitive); structural meshes stay non-instanced and outside `scatter` names so measurement can separate placement metrics from structural geometry.
- Blockout exports remain available under `blender/blockout/` as LOD1 or distant-proxy candidates and are kept even after later stages pass.
- Every export, write-back, seam check, and performance report cites the base version and the source data revision it used.

## Milestone acceptance baseline

This milestone covers planning issues and documentation only. It starts no production, adds no `.blend`, `.glb`, or generation scripts, and changes no schema, generated data, or runtime code. The milestone is complete when this document and its bilingual pair are merged and every workstream below has its planning scope covered here; production work and further decisions stay in follow-up issues.

| Workstream | Issue | Planning coverage in this document | Completion signal |
| --- | --- | --- | --- |
| Shared base | #67 | Shared base | Elevation, water, coarse terrain, sampling, write-back, and assumptions recorded |
| Blockout batch | #68 | Blockout batch | Inputs, script rules, outputs, assertions, and consistency report recorded |
| Y2 pilot | #69 | Y2 Yihong Courtyard pilot | Ordered steps, checkpoints, deliverables, and limits recorded |
| Shared types and hero models | #70 | Shared types, variants, and hero-model branch | Single-writer, variant, code, naming, and hero branch rules recorded |
| Runtime chunks and performance | #71 | Runtime chunks and performance validation | Partition, seam check, metrics, budgets, and fallback rules recorded |
| Milestone umbrella | #66 | All sections | Acceptance baseline and resolved decisions recorded |

## Resolved planning decisions

The six open questions raised by the milestone are settled as follows and are reflected in the sections above.

| Question | Planning decision |
| --- | --- |
| Base change approval and versioning | The maintainer or code owner approves a pull request containing the regenerated base and `blender/base/changes/<baseVersion>.json`; `baseVersion` starts at 1 and increments by one per change; every export and report cites it |
| First base datum, water, and hill values | Datum `z = 0.00 m` at general garden ground; water surface `z = -0.40 m`; pond bed `z = -1.20 m`; hill heights 15, 10, 8, 3, 4, and 4 m with `(1 - d^2)^2` falloff and maximum overlap, clipped inside `local_core`; courtyard ground sampled at placement center and rounded to 0.05 m; outside terrain clamped to a 0.5-slope cone at Euclidean distance from the boundary, with band width computed where the clamp ends |
| Textures relative to art direction | Textures start only after an ink-wash 3D and cel-shaded art-direction decision and material and texture specification are recorded; before that only `?preview=shader` placeholder materials may be used and the textures gate stays closed |
| Chunk size, distance tiers, performance budgets | 64 m terrain grid (7×8 cells, all resident); courtyard AABB distance load ≤ 320 m and unload > 360 m with 40 m hysteresis; tiers 80/180/320 m; `lodSwitchDistance` may only shorten the LOD0 switch within 0 < value ≤ 80 m while 180 m and 320 m stay fixed; per-unit and worst-case budgets in the table above: aggregate frame caps 1,000,000 triangles, 250 draw calls, 384 MiB texture memory, worst case 929,000 triangles, 177 draw calls, 358 MiB; 8 MiB per model; 60 FPS target and 30 FPS floor |
| Hero models and trigger | At least two of: text evidence, entrance focal group, scarce placement, or evidence depth or detail demand; initial set is the exhaustive table of nine placed types (`asset-plant-009`, `asset-plant-018`, `asset-plant-020`, `asset-plant-022`, `asset-plant-037`, `asset-rock-008`, `asset-rock-010`, `asset-utensil-011`, `asset-utensil-012`); additions occur at white-model gates; the LOD0-budget arm applies once models exist |
| Blockout glbs entering runtime | Not directly: pre-gate blockout glbs stay under `blender/blockout/`; type-derived proxies enter `public/models/` only after their gate and `models[]` registration; courtyard shell blockout exports are not catalog type `models[]` entries |

Prerequisite decisions recorded after this baseline — interim art direction, white-model assumptions, v0.5-authority water handling, garden legacy items, type dimensions and proportions, evidence coverage, instance budget, and unreferenced-type scope — are collected in the [asset production prerequisite decisions](asset-prerequisite-decisions.md); they refine this baseline without replacing it.
