# Asset production pipeline (proposal)

English | [中文](asset-production-pipeline.zh.md)

This document is the planning baseline for the production pipeline milestone. It describes how the courtyards and the garden could be produced once the [asset data model](asset-data-model.md) milestone is complete: the seven-stage pipeline and its gates, the shared elevation and water base, the blockout batch, the Y2 Yihong Courtyard pilot, shared-type and hero-model rules, runtime loading partitions, performance validation, and the milestone acceptance baseline. It is a proposal rather than an approved plan: stage gates, ordering, rules, paths, and thresholds are unconfirmed and are tracked by the production pipeline milestone. The asset data milestone is assumed complete, so production takes its type catalog, placement lists, evidence records, code registry, and the v0.5 garden plan package as input. This milestone starts no production and changes no schema, model, or runtime code.

## Stages and gates

| Stage | Input | Exit artifact | Gate condition |
| --- | --- | --- | --- |
| Blockout | Courtyard and master plan data, shared base | Volume `.blend`, low-poly glb, consistency report | Dimensions match data; spacing and clearance hold; no detail modelling |
| White model | Blockout plus plan module values | LOD0 mesh: columns, walls, openings, terraces, roof volumes | No textures; no clipping or floating parts; openings align with `openings`; roof assumptions written down |
| Textures | White model plus art direction | UVs, materials, texture specification | Starts only once art direction is confirmed, otherwise placeholder material only |
| Placement | Shared base, placement seed lists | Placement output written back to JSON | Every entry has an `assetId` and evidence; window fit matches `openings` |
| Terrain | Master plan `boundary`, `hills`, `water` | Garden terrain mesh with LOD | Elevations join courtyard ground; water level is single-valued; coarse hill assumptions recorded |
| Set dressing | Terrain, courtyards, vegetation and rocks | Scatter instances written back to placement lists | Instance counts within budget; structural geometry unchanged |
| Performance validation | The runtime scene in three.js | Triangle, draw call, texture memory, LOD switch, glb size, frame-rate report | Budget met; over-budget returns to the responsible stage instead of lowering quality globally |

Each stage ends with a gate. Only glb exports that pass a gate enter `public/models/`; intermediate stages stay under `blender/`. Blockout is retained as a candidate for LOD1 or distant proxies instead of being discarded. A gate record lists the stage, the reviewed artifacts and checks, the approval, and any waiver with its reason; a failed gate returns to its own stage.

## Order of work

- Freeze the garden shared base first: one elevation datum, one water-surface level, and coarse terrain and water from the master plan data.
- Produce blockout for all 18 courtyards and the garden in one scripted batch before any courtyard reaches white-model stage.
- Run one courtyard through the whole loop from white model to performance validation to surface interface problems, pausing textures at the art-direction prerequisite.
- Then scale the proven loop to the remaining courtyards and the garden.

## Shared base

The shared base is the first frozen artifact: one elevation datum, one water-surface level, coarse terrain and water generated from the master plan data, and the sampling rule for courtyard ground. It applies to both courtyards and the whole garden. The v0.5 master plan defines the 420×455 m outer frame, a six-vertex `boundary`, six `water` polygons, six `hills` ellipses with centre and radii only, and 19 scene placements (18 courtyard data files, with `JY` and `TB` sharing the Y12 file), but it has no garden-wide elevation field or water-surface level.

### Base contents

| Base item | v0.5 source | Proposed base output | Confirmation status |
| --- | --- | --- | --- |
| Elevation datum | Courtyard local z values and platform heights | One garden-wide datum record with version | Proposal; not fixed |
| Coarse terrain | Master plan `boundary`, `hills` ellipses, courtyard outlines | Terrain mesh with LOD and labelled height assumptions | Proposal; hill heights assumed |
| Water body | Master plan `water` polygons and courtyard `water` entries | Water surface mesh at one level | Proposal; level value open |
| Courtyard ground sampling | Courtyard `local_core`, `platforms` or `floors`, and `ground` | Sampled ground elevation per courtyard | Proposal; sampling tolerance open |

Proposed base files live under `blender/base/` with a checksum and version record, and the geometry is derived by script from the v0.5 data rather than edited by hand. These paths and formats are proposals and are not implemented in this milestone.

### Elevation and water rules

- A single garden-wide elevation datum and one water-surface level are authoritative before parallel courtyard work starts.
- Courtyard ground elevation is sampled from the shared base; a courtyard that needs a change records it for the base rather than setting its own value.
- Courtyard local coordinates plus the scene offset give garden coordinates, and runtime scene coordinates are `(x, z, -y)` in metres, with eye height 1.6 m and character radius 0.3 m.
- Only `local_core` is assembled from courtyard data; outside it, ground and water come from the whole-garden terrain, as recorded in the v0.5 finalization record.
- Changes to the elevation datum, water surface, or shoreline go through a write-back record with the reason, affected courtyards, before and after values, evidence, and approval.
- The `hills` data are ellipse approximations and must be marked as assumptions when turned into coarse terrain.

### Elevation assumptions

| Assumption | Current v0.5 evidence | Proposed handling |
| --- | --- | --- |
| No garden-wide elevation field or datum | Master plan is 2D; courtyard platform and floor `z` values range from 0 to 1.2 m as local heights | Freeze one datum and record sampled courtyard ground values |
| Hills have no height | `hills` entries give only centre, radii, and name | Add labelled assumed heights in the coarse terrain |
| Water surface level is absent | `water` polygons are 2D outlines | Store one water level in the base and reference it from all water and waterfront pieces |
| Elevations and sections use old dimensions | Finalization record says they were not redone to v0.5 dimensions | Re-derive the coarse base from v0.5 data and record old-value differences as open items |
| Water system is schematic | Finalization record lists an unconnected Y1 channel and Y11 and Y13 waterside faces not facing the water | Keep the gaps in the base open items until corrected or a trade-off is recorded |
| White-model walkthrough is pending | Finalization record asks for a white-model walkthrough | Treat walkthrough results as gate evidence for the pilot and terrain stages |

## Blockout batch

Blockout is produced by script in one batch for all 18 courtyards and the garden before any courtyard reaches white-model stage. The batch takes the v0.5 master plan data, the courtyard data files, and the shared base as input and writes inspectable `.blend` files, low-poly glb files, and a consistency report. Hand-blocking per courtyard and skipping blockout are rejected because they are slow, non-repeatable against data, or bake unconfirmed assumptions such as roof shapes into later stages.

### Generation rules

- Per courtyard, the script builds volumes from the courtyard `local_core`, the column grid in `columns`, platforms, wall lines in `walls`, and the offset in the master plan placement record.
- Roofs are placeholder volumes only and are labelled as assumptions; the stage adds no column bases, brackets, lattice bars, railings, textures, final roof curves, vegetation, or set dressing.
- The garden layer gets placeholders for the master plan `boundary`, water polygons, and hill ellipses.
- When output dimensions disagree with data, the script or the data is fixed; the `.blend` is not hand-edited.
- The batch is deterministic: running the same inputs twice yields the same geometry, names, and report.

### Outputs and consistency report

Proposed naming uses lowercase scene slugs: editable sources at `blender/blockout/<scene-slug>/<scene-slug>-blockout.blend`, low-poly exports at `public/models/blockout/<scene-slug>-blockout.glb`, and a checked-in consistency report per scene plus one summary. Exact paths remain proposals to be confirmed with the first batch.

The consistency report asserts at least:

- Units are metres and axes follow the v0.5 convention; garden coordinates equal local coordinates plus the offset.
- Column, wall, and platform counts and positions equal the courtyard data within stated tolerance, and the courtyard bounding box stays inside `local_core`.
- Garden extents match the master plan boundary and the 420×455 m frame.
- Every roof volume and hill surface is marked as an assumption, and no detail geometry or texture is present.
- The regenerated report matches the checked-in report byte-for-byte.

Low-poly blockout meshes are also LOD1 or distant-proxy candidates. Where a blockout mesh corresponds to a catalog type, registering it as a `lod1` or `lod2` candidate follows the shared-type rules below after the gate passes; courtyard shell exports are scene-level artifacts and are not catalog type `models[]` entries.

## Y2 Yihong Courtyard pilot

After the garden blockout batch, Y2 Yihong Courtyard runs the whole loop from white model to performance validation before the loop is scaled to the remaining courtyards and the garden. Y2 is chosen because the corpus describes it more finely than Xiaoxiang Lodge (83 mentions across 44 chapters, with chapter 17 exterior and interior passages and chapter 41 interior description, versus 68 mentions across 38 chapters and one chapter-17 passage), its courtyard data is more complex (94 columns, 25 openings, 26 ground entries, and 12 furnishings against 41 columns, 17 openings, 9 ground entries, and 5 furnishings in Y1), and it uses the common schema while Y1 needs separate `floors` handling. Its data also holds 31 walls, 3 platforms, 5 steps, 8 trees, 1 rock, 3 planted areas, 1 bridge, 1 water polygon, and 2 routes, and `data/assets/placements/Y2.json` starts from 22 placement seeds.

### Pilot sequence and interface checkpoints

| Step | Exit artifact | Interface or check exposed |
| --- | --- | --- |
| Blockout | Y2 volume `.blend`, low-poly glb, consistency report | Scene offset, extent, and data check for the pilot |
| White model | LOD0 mesh: columns, walls, openings, terraces, roof volumes | Opening alignment with the 25 `openings` entries, roof assumptions, and export convention |
| Textures | Placeholder material only; hold point | Art-direction prerequisite and material handoff |
| Placement | Placement result written back to `data/assets/placements/Y2.json` | Seed import, round trip back to JSON, and window fit |
| Terrain interface | Y2 base contact check and seam report | Datum and water-level continuity with the shared base |
| Set dressing | Scatter instances written back to placement lists | Instance budget and structural geometry separation |
| Performance validation | Y2 three.js performance report | Triangle, draw call, texture memory, LOD switch, glb size, and frame-rate measurement |

The textures stage pauses at a placeholder-material hold point until the ink-wash 3D art direction is confirmed, as required by the stage table. The pilot validates the shared base and terrain interface before batch terrain work; seam checks run at the Y2 boundary and again in the terrain stage.

### Pilot deliverables

The pilot report records, for every step, the exit artifact, the checks performed, pass or fail, the interfaces that needed change, the scripts and naming that proved reusable, and proposed changes to this document and the stage gates. It is attached to the pipeline milestone and does not unilaterally freeze the methodology. The pilot excludes final art direction, final texture art, batch production of the other courtyards, and implementation of the three.js runtime loader; it measures and reports only.

## Shared types, variants, and hero-model branch

### Single-writer and variant rules

- Each type asset is single-writer: it is edited only in its source `.blend` under `blender/`, and courtyards reference it instead of keeping private copies.
- Each courtyard writes only its own placement file under `data/assets/placements/` and its own `.blend`; a courtyard is the sole writing scope for placement and set dressing.
- When a courtyard needs a new style, it requests a variant for the type asset; the variant receives a code through the registry (`data/assets/code-registry.json`) instead of being edited in place.
- Business codes follow the registry grammar, for example `窗01-02-05a`; a published code is never rewritten or reassigned, and regeneration preserves existing key to code and `assetId` mappings.
- Type records carry `id`, `code`, `models[]`, optional `lodSwitchDistance`, and `status`; model entries carry `lod` (`lod0` through `lod3`), `path` under `public/models/`, `triangles`, `sha256`, `source` under `blender/`, and the Blender version.
- Only gate-passing glbs are registered in `models[]`, using lowercase asset names and one entry per LOD level; the schema already enforces the lowercase path pattern.

### Hero-model branch

- Hero models that need manual high detail form a separate branch made by hand on demand; they are not interleaved into the seven-stage mainline.
- A hero model is registered as a higher level of the same type asset (for example `lod0` when the standard model is lower) or as a separate catalog type with its own code and `assetId`.
- Manual steps are recorded in the source `.blend` notes and the pull request provenance together with author, license, and modifications; the model entry keeps the standard fields until a schema extension is agreed.
- Which models need hero detail and the trigger for the branch remain open; concrete art specifications are out of scope.

## Runtime chunks and performance validation

### Authoring and runtime units

- The authoring unit is a courtyard plus the single whole-garden terrain and water body; the garden is never authored in tiles, and only `local_core` of a courtyard is assembled into the garden.
- Runtime chunks are derived by script from the same master plan and base data, never hand-cut during production: terrain grid cells over the 420×455 m outer frame, and the 19 scene units (18 courtyard data files, with `JY` and `TB` sharing Y12).
- A proposed starting point is a 64 m terrain grid, giving 7×8 cells, with courtyard units streamed by distance and frustum; distance tiers and switch values build on `lodSwitchDistance`. Cell size, tiers, and numbers are unconfirmed and must be fixed during review and pilot measurement.
- Chunk derivation is deterministic and reruns whenever the shared base changes, so runtime partitions never become a second source of truth.

### Seam checks

Seam checks run once in the pilot and once in the terrain stage and are recorded in their reports:

- Adjacent terrain cells share boundary vertex positions within tolerance with no gaps or overlaps.
- Water surfaces across cell boundaries keep one water level and continuous shorelines.
- Courtyard edges meet terrain within tolerance and respect the shared datum and offsets.
- Chunk bounding boxes and runtime coordinates match the master plan conversion `(x, z, -y)`.

### Performance metrics and budgets

Performance validation runs in three.js against the scene in the runtime and reports every metric at target viewpoints on the reference machine at 1920×1080 with hardware WebGL.

| Metric | Measurement | Proposed budget status |
| --- | --- | --- |
| Triangles | `renderer.info.render.triangles` per view and per chunk | Per-chunk and per-courtyard caps to be fixed from the pilot baseline; proposal, unconfirmed |
| Draw calls | `renderer.info.render.calls` per view and per chunk | Cap per view to be fixed from the pilot baseline; proposal, unconfirmed |
| Texture memory | `renderer.info.memory.textures` and estimated bytes | Cap per courtyard and per chunk to be fixed after textures start; proposal, unconfirmed |
| LOD switching | `lodSwitchDistance` behavior, visible popping, and transition cost | No visible popping; switch distances to be set per type in the pilot; proposal, unconfirmed |
| glb size | Exported file size and `sha256` per registered model | Per-model cap to be fixed from the pilot export; proposal, unconfirmed |
| Frame rate | Sustained frame rate at target viewpoints, reported as median and low percentile, without hiding stutter in an average | Align with the Stage 1 quality baseline of 60 FPS target and 30 FPS floor; production values unconfirmed |

When a metric exceeds budget, the report names the metric, the value, the responsible stage, and the proposed fix; work returns to that stage rather than lowering quality globally.

### Over-budget fallback rules

- Triangles or glb size over budget return to the white-model or blockout stage to simplify geometry and exports.
- Draw calls over budget return to placement, textures, or set dressing to merge batches and reduce material switches.
- Texture memory over budget returns to the textures stage to reduce texture size or share atlases.
- Frame rate below the floor triggers profiling and a fix in the largest contributing stage, followed by a fresh measurement.
- Global quality reduction is not allowed; changing a budget requires a recorded review decision with its reason.

## Data contracts and exports

- Only gate-passing glbs are exported under `public/models/` with stage-independent names and are registered in `models[]` of the type catalog with `lod`, `path`, `triangles`, `sha256`, `source`, and Blender version.
- Blender sources live under `blender/`; unpassed intermediate stages are not published to the runtime.
- Placement adjustments made in Blender are written back to the placement JSON, and the next round starts from that JSON.
- Blockout exports remain available as LOD1 or distant-proxy candidates and are kept even after later stages pass.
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
| Milestone umbrella | #66 | All sections | Acceptance baseline and open questions recorded |

## Open questions

- Who approves changes to the shared elevation and water datum, and how are their records stored and versioned?
- What assumed water-surface level, hill heights, and datum should freeze the first shared base?
- When do textures start relative to confirmation of the ink-wash 3D art direction?
- What chunk size, distance tiers, and numeric performance budgets apply, and which values the pilot fixes?
- Which models need hero detail, and what triggers the separate branch?
- Whether blockout low-poly glbs enter the runtime as LOD1 directly or stay reference-only until a type asset is registered?
