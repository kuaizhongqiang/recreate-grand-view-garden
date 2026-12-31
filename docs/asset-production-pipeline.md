# Asset production pipeline (proposal)

English | [中文](asset-production-pipeline.zh.md)

This proposal describes how 3D assets for the courtyards and the garden could be produced once the [asset data model](asset-data-model.md) milestone is complete. It is a proposal rather than an approved plan: stage gates, ordering, rules, and thresholds are unconfirmed and are tracked by the production pipeline milestone. The asset data milestone is assumed complete, so production takes its type catalog, placement lists, evidence records, and code registry as input.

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

Each stage ends with a gate. Only glb exports that pass a gate enter `public/models/`; intermediate stages stay under `blender/`. Blockout is retained as a candidate for LOD1 or distant proxies instead of being discarded.

## Order of work

- Freeze the garden shared base first: one elevation datum, one water-surface level, and coarse terrain and water from the master plan data.
- Produce blockout for all 18 courtyards and the garden in one scripted batch before any courtyard reaches white-model stage.
- Run one courtyard through the whole loop from white model to performance validation to surface interface problems, pausing textures at the art-direction prerequisite.
- Then scale the proven loop to the remaining courtyards and the garden.

## Parallel work and shared resources

- The placement lists and type catalog are the contract; a courtyard writes only its own placement file and `.blend`.
- Type assets are single-writer: courtyards reference them and never keep private copies; new variants are requested for the type asset and given codes there.
- Changes to the shared base, including elevation, water surface, or shoreline, go through a write-back record with stated reasons.
- Hero models that need manual detail form a separate branch and are registered as a higher level or separate type, not interleaved into the seven-stage mainline.

## Elevation and water

- A single garden-wide elevation datum and water-surface level are authoritative before parallel courtyard work starts.
- Courtyard ground elevation is sampled from the shared base; a courtyard that needs a change records it for the base rather than setting its own value.
- The `hills` data are ellipse approximations and must be marked as assumptions when turned into coarse terrain.

## Map chunking

- The authoring unit is a courtyard plus the single garden terrain and water body; the garden is never authored in tiles.
- Runtime chunks, such as terrain grid cells and courtyard units, are derived by script from the same data for distance and frustum streaming; no one hand-cuts chunks during production.
- Seam checks run in the pilot and again in the terrain stage.

## Data contracts and exports

- Only gate-passing glbs are exported under `public/models/` with stage-independent names and registered in `models[]` of the type catalog.
- Blender sources live under `blender/`; unpassed intermediate stages are not published to the runtime.
- Placement adjustments made in Blender are written back to the placement JSON, and the next round starts from that JSON.

## Open questions

- When textures start relative to the confirmation of the ink-wash 3D art direction.
- Who approves changes to the shared elevation and water datum, and how they are recorded.
- Chunk sizes, distance tiers, and numeric performance targets.
- Which models need hero detail and what triggers the separate branch.
