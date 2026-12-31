# Asset production prerequisite decisions

English | [中文](asset-prerequisite-decisions.zh.md)

This document records the decisions that clear the blockers and data gaps tracked in the prerequisite milestone before 3D asset production starts. The decisions for #102 and #107 were set by the maintainer; the remaining decisions were resolved through repository evidence and analysis. Where a rule is an assumption not stated in the v0.5 package, it is marked as an assumption and is written into the relevant gate record. This document adds no models, textures, or production data and does not change the [asset production pipeline planning baseline](asset-production-pipeline.md).

## Decision summary

| Issue | Decision | Basis |
| --- | --- | --- |
| #102 Interim art direction | Keep using the current `?preview=shader` placeholder materials for now; the formal art-direction decision is deferred | Maintainer decision |
| #106 White-model assumptions | Use v0.5 courtyard data geometry plus the assumption rules below for roofs, storeys, facade detail, brackets, and interiors | Evidence in v0.5 data and execution plan |
| #107 Water and waterfront | Follow the v0.5 authoritative data; record the schematic gaps in the base manifest; do not change v0.5 | Maintainer decision |
| #108 Garden legacy items | Defer placeholder buildings; accept the chapter 23 deviation and partial adjacency edges as recorded | v0.5 finalization record and adjacency comparison |
| #109 Type dimensions | Apply the category default dimension and proportion rules with named exceptions | Catalog nominal sizes and v0.5 data |
| #110 Evidence coverage | Accept the v0.5 `fill` basis as the default design supplement; keep evidence grades; no new collation batch now | v0.5 finalization record and collation report |
| #111 Instancing and instance budget | Add an instance-count budget under existing caps; keep Y1 bamboo per record in JSON and batch it at export and runtime | Performance budgets and Y1 placement data |
| #112 Unreferenced types and Y15/Y16 | Keep the 109 referenced types in production scope; the 25 unreferenced types stay `proposed`; Y15 and Y16 are structural-only | Catalog, placements, coverage report, and v0.5 data |

## Interim art direction (#102)

- The formal art-direction decision and the material and texture specification remain open; a later decision will revisit them.
- Interim decision: production keeps using the current provisional `?preview=shader` materials — three-tone cel materials with large-scale pigment wash, PCSS-style soft directional shadows, a restrained outline, and the layered handmade-paper composite described in the [shader preview guide](shader-preview.md) — as the recorded interim ink-wash 3D and cel-shaded direction.
- Scope: textures-stage work and the Y2 pilot textures step may proceed only with these placeholder materials; final texture art, atlas layout, and material count limits are not fixed by this record. Existing performance budgets, including courtyard LOD0 ≤ 24 MiB and LOD1 ≤ 8 MiB texture memory, stay unchanged.
- Any change to the formal direction is recorded in a follow-up decision record with paired bilingual documentation.

## White-model assumptions (#106)

The v0.5 finalization record leaves roofs, elevations and sections, facade details, interior furnishings, the main hall district's large-style proportions and brackets, and storey elevations of ground-floor-only drawings open. The white-model stage uses the v0.5 courtyard data geometry as the primary dimensions and the following assumptions; each courtyard's white-model gate record lists the assumptions and any waiver.

| Topic | White-model rule | Source or exception |
| --- | --- | --- |
| Basic dimensions | Use courtyard data fields directly: `columns[].h` and `columns[].d`, `walls[].h` and `walls[].t`, platform `z` and `rect`, `steps`, `openings[]` (`x`, `y`, `w`, `h`, `sill`, `axis`), and Y1 `floors`, `path`, `rail`, `bamboo` | v0.5 courtyard data; §2 module table of the execution plan (eave column height 2.9 m, small rooms and corridors 2.5 m, courtyard wall 2.8 m, low wall 1.6 m, upper eave overhang 0.9 m) |
| Roof placeholder | Build one simplified double-slope roof volume per building above the column top: ridge rise = 0.25 × the short plan side, capped at 2.5 m; eave overhang 0.9 m. Roof forms and materials are not modelled at white model | Assumption. v0.5 leaves roof forms open (for example Y10 roof form, Y16 plan shape and roof); Y11 thatch, Y2/Y3/Y13 卷棚, and Y17 泥鳅脊 use the same simplified silhouette without material |
| Storeys | Two-storey buildings use existing data heights: Y9 大观楼 uses column `h = 6.8` and the two wing pavilions 缀锦阁 and 含芳阁 use `h = 5.8` as full-height columns; Y6 缀锦楼 follows the execution plan value of two storeys, 9.4 m wide, 6 m deep, total height about 7.5 m, with the upper storey band and top roof inside that total height | v0.5 Y9 data (`D2` columns and platform names); execution plan §4 Y6 and Y9 |
| Main hall district brackets | Model the Y9 structural data as given: `P1` archway columns `h = 9`, `D1` main hall columns `h = 4.2`, `D2` tower columns `h = 6.8` and `h = 5.8`, `Z2` corridor columns `h = 2.5`, platforms, walls, and openings. Do not model bracket sets or large-style proportions; record a gate waiver for them | v0.5 Y9 data; finalization record says large-style proportions and brackets were not rechecked |
| Door, window, and railing detail | Cut wall openings to match `openings` and the wall thickness; add no door or window leafs, lattice bars, or decorative railings. Build `gallery`, `rail`, `path`, `steps`, `bridges`, `water`, and Y1 `floors` as simple geometry from data where present | Baseline white-model gate; courtyard data fields |
| Interior furnishings | White-model shells contain no interior partitions or furniture; interior objects come only from placement lists and type assets; room-level interior modelling is outside the white-model stage | [Asset data model](asset-data-model.md); pipeline baseline |
| Gate records | Every white-model gate record writes down its roof and storey assumptions and any waiver; the Y2 white-model walkthrough stays at the #99 pilot gate | Pipeline baseline; finalization record |

## Water and waterfront (#107)

- Decision: follow the v0.5 authoritative data. Do not modify the Y11, Y13, or Y1 courtyard data or layout, and do not add water geometry outside v0.5 in Blockout or white-model stages.
- Recorded gaps from the v0.5 finalization record: roads, water systems, and garden scenery remain schematic; the waterside faces of Y11 芦雪广 and Y13 凹晶溪馆 do not face the water; the channel inside Y1 潇湘馆 is not connected to the garden water system.
- Handling: when #97 generates `baseVersion: 1`, its `blender/base/base.json` gaps notes record these three items and the schematic state. Base datum (`z = 0.00 m`), water surface (`z = -0.40 m`), pond bed (`z = -1.20 m`), and the 2 m shoreline blend stay unchanged; any later correction that changes datum, water level, or shoreline uses the base change record `blender/base/changes/<baseVersion>.json`, while corrections that do not affect them stay local to the terrain or courtyard stage and are recorded in gate evidence.
- The schematic state alone is not a Blockout or white-model gate failure; seam and terrain reports record the gaps as open until they are corrected.
- Checks: the terrain and seam report records (a) the Y11 and Y13 waterside face orientation relative to the water polygons and (b) the Y1 channel endpoints relative to the whole-garden water polygons, each marked as a known gap or resolved.

## Garden legacy items (#108)

The following items outside the main courtyard shells are settled as follows.

| Item | Disposition | Basis |
| --- | --- | --- |
| 榆荫堂、舡坞、玉皇庙与达摩庵、东北角楼、薛姨妈新居 | No Blockout, white-model, or terrain geometry in this milestone; listed as named deferred items here and in the #97 base manifest gaps notes; no coordinates or shapes are invented; revisit only with new v0.5-equivalent or maintainer-approved data | Execution plan §4 lists name-only buildings; finalization record says they are placeholders or names only |
| Chapter 23 route (黛玉回潇湘馆路过梨香院墙角 versus current 梨香院 and 花冢 positions) | Accepted as a recorded narrative-geography deviation; no v0.5 data change; left as a note for future narrative or route work | Finalization record |
| E08 蘅芜苑—大观楼 road (121 m), E10 沁芳闸—怡红院 road (299 m), E36 秋爽斋—沁芳亭 road (158 m) | Accepted as partially satisfied per v0.5; Blockout, white model, and terrain do not reroute; any later change follows the v0.5 authority change process | Adjacency edge comparison v0.5 |
| Ground and water outside courtyard walls in courtyard data | Replaced by the whole-garden terrain under the baseline `local_core` rule; no additional action | Pipeline baseline and v0.5 handoff notes |
| White-model walkthrough | Remains in the #99 Y2 pilot gate | Pipeline baseline |

## Type dimensions and proportions (#109)

The 42 window and door types use `fit` rules from `openings`. The remaining 92 types use the category defaults below; all such defaults are assumption-level design values until a white-model gate confirms them. No catalog schema field is added by this record; a field addition would need a separate schema review.

| Category (count) | Footprint | Default height and named exceptions |
| --- | --- | --- |
| 家具 (7) | Circle of diameter `2r` from `radius`, or its bounding square | Default `2r`; exceptions: 圆桌椅 and 石桌石凳 0.75 m, 石凳, 竹墩, and 青板石凳 0.45 m, 围屏 1.8 m, 香案 0.9 m |
| 植物 (39) | Diameter `2r` where `radius` exists; the given rectangle where `width` and `depth` exist; `radius` plus rectangle where both exist | Default `max(2r, 2.5 m)`; note-only plants default to radius 1.0 m and height 2.5 m; exceptions: 秋菊盆花 0.6 m, 芍药 0.6 m, 香草 0.6 m, 异草藤萝 2.8 m, 芭蕉 3.5 m with a 10 × 10 m bed |
| 山石 (11) | Diameter `2r` where `radius` exists; circle of radius equal to `height` where only `height` exists | Default `2r` with a 1.0 m minimum; height-only exceptions: 翠嶂 and 插天大山石 use radius 0.75 × height; 山石 uses its given radius 1.8 m and height 2.2 m |
| 器物 (24) | Diameter `2r` | Default `2r` with a 0.5 m minimum; note-only utensils default to radius 0.5 m and height 1.5 m; exceptions: 拴马桩 1.6 m, 晾衣竿 2.2 m, 酒幌竿 3.0 m, 钓竿架 2.0 m |
| 构件 (9) | The given `width` and `depth` rectangle where present; diameter `2r` where `radius` exists | 宝相花架 and 蔷薇架 2.8 m, 藤架 2.8 m, 盆景架 0.8 m; note-only references: 槿篱 10 × 0.4 × 1.6 m, 竹牖 1.2 × 0.15 × 1.2 m, 玉石牌坊 12 × 2 × 9 m, 石桥 16 × 4 × 1.5 m, 竹桥 6 × 1.5 × 0.8 m |
| 园圃 (2) | The given `width` and `depth` rectangle | 分畦菜田 0.3 m, 鸡鸭鹅栏 1.0 m |

- Assumption labelling: each type white model records its default dimensions and source in the source `.blend` notes and pull-request provenance, and every white-model gate record lists the dimensions not taken directly from v0.5 data.
- The structural entries in the 构件 row (玉石牌坊, 石桥, 竹桥, 槿篱) are reference defaults only; their production disposition is in the unreferenced types section (#112).

## Evidence coverage (#110)

- Decision: accept `fill` based on v0.5 design data as the default basis for production, because the finalization record states that the original text gives only relationships and a few forms while dimensions, elevations, coordinates, paving, and most plants and furnishings are design supplements. Evidence kinds, validation rules, and `status: proposed` entries stay unchanged.
- Rule: a type or placement is recorded as `text` only with validated corpus quotes; `inferred` needs reasoning; `fill` keeps its workspace reference into v0.5 data. No `fill` record is upgraded to `text` or `inferred` without new evidence that passes the validator.

| Item | Count | Disposition |
| --- | --- | --- |
| Catalog basis | fill 100, text 17, inferred 17 (134 types) | Kept as is; fill is the default production basis |
| Collation entries | 41 entries (text 18, inferred 23) across 12 of 19 courtyards | Kept as is; no new collation batch in this milestone |
| Zero-entry courtyards | Y6, Y7, JY, Y13, Y14, Y16, Y18 (7) | Recorded as low-evidence inventory; future collation needs a separate proposal |
| Doubtful and ambiguous hits | 28 doubtful entries, 14 ambiguous hits | Remain not `text`; no automatic promotion |
| Seeded placements | 515 placements, all `fill` | Accepted; fill provenance points to v0.5 data |
| Text types without placements | 9 of the 17 text types | Scope disposition is in the unreferenced types section (#112); the hero trigger's text-evidence arm applies only to placed types under the baseline |

## Instancing and instance budget (#111)

This section adds an instance-count budget under the existing performance caps as a recorded budget review decision; the frame, per-unit, texture, and glb budgets stay unchanged.

| Metric | Budget | Measurement rule |
| --- | --- | --- |
| Instance count, courtyard LOD0 | ≤ 400 instances per scene unit and ≤ 320 per asset type | Count of placement instances in the scene unit; all instances of one type draw in one instanced or merged batch within the ≤ 10 draw-call cap |
| Instance count, courtyard LOD1 | ≤ 400 instances per scene unit | Scatter instances merge into one batch within the ≤ 3 draw-call cap |
| Instance count, courtyard LOD2 and LOD3 | Omitted unless merged into the courtyard batch | Within the ≤ 1 draw-call caps |
| High-count scatter proxy | ≤ 60 triangles per LOD0 instance for types above 64 instances in a scene | Keeps 400 instances within 24,000 triangles of the 60,000 cap |
| Placement data | One JSON record per instance; no schema change | Export and runtime aggregate by `assetId` |

- Y1 case: `data/assets/placements/Y1.json` holds 328 placements, 319 of them `asset-plant-019` 竹丛 from Y1 `bamboo: 319`. The counts fit the budget (319 ≤ 320 per type, 328 ≤ 400 per scene), so the 319 records stay in JSON and draw as one instanced or merged batch at LOD0.
- Set dressing writes back individual instances and checks the instance counts and scatter draw calls in its report; the performance report records per-scene instance counts, scatter draw calls, and scatter triangles.
- Existing aggregate caps stay fixed: a frame ≤ 1,000,000 triangles, ≤ 250 draw calls, ≤ 384 MiB of texture memory, worst case 929,000 triangles, 177 draw calls, and 358 MiB.

## Unreferenced types and Y15/Y16 scope (#112)

42 window and door types map to all 259 `openings`, and 67 types appear in the 515 placements, giving 109 types connected to current data; they form the type production scope, while the order within them is set by #100. The remaining 25 non-opening types stay `proposed`, keep their codes and `assetId`s, and are not produced as type models now.

| Group | Types | Disposition |
| --- | --- | --- |
| Structural data-backed (4) | 玉石牌坊, 石桥, 竹桥, 槿篱 | Produced as structural geometry from courtyard data in Blockout and white model: 玉石牌坊 is the Y9 `P1` column group (`h = 9`, four columns at `y = 0`); 石桥 is Y15 `bridges` 石桥三港; 竹桥 is Y10 `bridges` 曲桥; 槿篱 is Y11 `walls` kind 槿篱. Not separate type models |
| Text-only structure (1) | 竹牖 | Deferred; keep `proposed`; no courtyard data geometry exists and no opening fit rule applies |
| Names already represented by placed types, plant areas, or ground names (7) | 宝相, 蔷薇, 异草, 藤萝, 桃树, 槿, 杜若 | Deferred; keep `proposed`; no new seeds: 宝相花架 and 蔷薇架 are placed structures, 异草藤萝 is a placed plant area, 桃树 is Y16 furniture outside `local_core`, 槿 is the Y11 槿篱 wall kind, and 杜若 appears only in ground names |
| Text-only plants and utensils not in v0.5 data (13) | 杏花, 柘, 桑, 榆, 梨花, 菊花, 菜花, 翠竹, 芦苇, 青芷, 桔槔, 辘轳, 酒幌 | Deferred; keep `proposed`; candidates for later data or set-dressing work |

- Y15 沁芳亭桥闸 and Y16 滴翠亭 are structural-only scenes: Y15 has the 沁芳亭 platform, 石桥三港 bridge, and two water polygons; Y16 has the 滴翠亭 platform, seven 曲桥 bridges, columns, walls, openings, and two water polygons.
- The 5 (Y15) and 4 (Y16) furniture entries outside `local_core` stay excluded under the anchor rule; no new in-core seeds and no set dressing are required by this decision. Revisit only with new v0.5-equivalent data.
- None of the 25 types is scheduled in the hero branch; the baseline hero trigger applies to placed catalog types.

## Related issues and follow-up

- This record resolves #102, #106, #107, #108, #109, #110, #111, and #112.
- Remaining prerequisite work: #105 minimal runtime glTF measurement scene, #113 garden-frame placement rule.
- Uses this record later: #97 base manifest gaps notes, #98 Blockout, #99 Y2 pilot gates, #100 shared types and hero branch, #101 runtime chunks and performance validation.
