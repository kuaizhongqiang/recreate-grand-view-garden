# Asset production prerequisite decisions

English | [中文](asset-prerequisite-decisions.zh.md)

This document records the decisions that clear the blockers and data gaps tracked in the prerequisite milestone before 3D asset production starts. The decisions for #102 and #107 were set by the maintainer; the remaining decisions were resolved through repository evidence and analysis. Where a rule is an assumption not stated in the v0.5 package, it is marked as an assumption and is written into the relevant gate record. This document adds no models, textures, or production data and refines the [asset production pipeline planning baseline](asset-production-pipeline.md) through the decisions recorded here without replacing it.

## Decision summary

| Issue | Decision | Basis |
| --- | --- | --- |
| #102 Interim art direction | Keep using the current `?preview=shader` placeholder materials only for interim placeholder handoffs; the textures gate stays closed until the formal art-direction decision and material and texture specification are recorded | Maintainer decision |
| #106 White-model assumptions | Use v0.5 courtyard data geometry plus the assumption rules below for roofs, storeys, facade detail, brackets, and interiors | Evidence in v0.5 data and execution plan |
| #107 Water and waterfront | Follow the v0.5 authoritative data; record the schematic gaps in the base manifest and gate reports; assign each gap a responsible stage and measurable check; do not change v0.5 | Maintainer decision |
| #108 Garden legacy items | Defer placeholder buildings; accept the chapter 23 deviation and partial adjacency edges as recorded | v0.5 finalization record and adjacency comparison |
| #109 Type dimensions | Apply per-instance v0.5 data first, catalog nominal sizes as the type base, and category defaults with named exceptions only as fallback | Catalog nominal sizes and v0.5 data |
| #110 Evidence coverage | Accept the v0.5 `fill` basis as the default design supplement; keep evidence grades and publish the low-evidence inventories; no new collation batch now | v0.5 finalization record and collation report |
| #111 Instancing and instance budget | Use 400 instances per scene unit and per type at LOD0 with a 24,000-triangle scene sum for placement instances; keep Y1 bamboo per record in JSON and batch it at export and runtime | Performance budgets and Y1 placement data |
| #112 Unreferenced types and Y15/Y16 | Keep the 109 referenced types in production scope; the 25 unreferenced types stay `proposed`; Y15 and Y16 are structural-only | Catalog, placements, coverage report, and v0.5 data |

## Interim art direction (#102)

- The formal art-direction decision and the material and texture specification remain open; a later decision will revisit them.
- Interim decision: production keeps using the current provisional `?preview=shader` materials — three-tone cel materials with large-scale pigment wash, PCSS-style soft directional shadows, a restrained outline, and the layered handmade-paper composite described in the [shader preview guide](shader-preview.md) — as the recorded interim ink-wash 3D and cel-shaded direction for placeholder work only.
- Scope and gate meaning: placeholder materials may be used only for white-model placeholders and an interim material handoff (UV layout checks, material slots, placeholder assignment); they do not constitute a textures-stage or Y2 pilot textures-step pass, and the textures gate stays closed until the formal ink-wash 3D and cel-shaded art-direction decision and the material and texture specification are recorded. Final texture art, atlas layout, material count limits, and final material handoff remain unfixed by this record. Existing performance budgets, including courtyard LOD0 ≤ 24 MiB and LOD1 ≤ 8 MiB texture memory, stay unchanged.
- Any change to the formal direction or the material and texture specification is recorded in a follow-up decision record with paired bilingual documentation.

## White-model assumptions (#106)

The v0.5 finalization record leaves roofs, elevations and sections, facade details, interior furnishings, the main hall district's large-style proportions and brackets, and storey elevations of ground-floor-only drawings open. The white-model stage uses the v0.5 courtyard data geometry as the primary dimensions and the following assumptions; each courtyard's white-model gate record lists the assumptions and any waiver.

| Topic | White-model rule | Source or exception |
| --- | --- | --- |
| Basic dimensions | Use courtyard data fields directly: `columns[].h` and `columns[].d`, `walls[].h` and `walls[].t`, platform `z` and `rect`, `steps`, `openings[]` (`x`, `y`, `w`, `h`, `sill`, `axis`), and Y1 `floors`, `path`, `rail`, `bamboo` | v0.5 courtyard data; §2 module table of the execution plan (eave column height 2.9 m, small rooms and corridors 2.5 m, courtyard wall 2.8 m, low wall 1.6 m, upper eave overhang 0.9 m) |
| Roof placeholder | Build one simplified double-slope roof volume per building above the column top: ridge rise = 0.25 × the short plan side, capped at 2.5 m; eave overhang 0.9 m. Roof forms and materials are not modelled at white model | Assumption. v0.5 leaves roof forms open (for example Y10 roof form, Y16 plan shape and roof, and Y2 roof form, which is not specified in v0.5); Y11 thatch, Y3/Y13 卷棚, and Y17 泥鳅脊 use the same simplified silhouette without material |
| Storeys | Two-storey buildings use existing data heights: Y9 大观楼 uses column `h = 6.8` and the two wing pavilions 缀锦阁 and 含芳阁 use `h = 5.8` as full-height columns; Y6 缀锦楼 follows the execution plan value of two storeys, 9.4 m wide, 6 m deep, total height about 7.5 m, with the upper storey band and top roof inside that total height | v0.5 Y9 data (`D2` columns and platform names); execution plan §4 Y6 and Y9 |
| Main hall district brackets | Model the Y9 structural data as given: `P1` archway columns `h = 9`, `D1` main hall columns `h = 4.2`, `D2` tower columns `h = 6.8` and `h = 5.8`, `Z2` corridor columns `h = 2.5`, platforms, walls, and openings. Do not model bracket sets or large-style proportions; record a gate waiver for them | v0.5 Y9 data; finalization record says large-style proportions and brackets were not rechecked |
| Door, window, and railing detail | Cut wall openings to match `openings` and the wall thickness; add no door or window leafs, lattice bars, or decorative railings. Build `gallery`, `rail`, `path`, `steps`, `bridges`, `water`, and Y1 `floors` as simple geometry from data where present | Baseline white-model gate; courtyard data fields |
| Interior furnishings | White-model shells contain no interior partitions or furniture; interior objects come only from placement lists and type assets; room-level interior modelling is outside the white-model stage | [Asset data model](asset-data-model.md); pipeline baseline |
| Gate records | Every white-model gate record writes down its roof and storey assumptions and any waiver; the Y2 white-model walkthrough stays at the #99 pilot gate | Pipeline baseline; finalization record |

## Water and waterfront (#107)

- Decision: follow the v0.5 authoritative data. Do not modify the Y11, Y13, or Y1 courtyard data or layout, and do not add water geometry outside v0.5 in Blockout or white-model stages.
- Recorded gaps from the v0.5 finalization record: roads, water systems, and garden scenery remain schematic; the waterside faces of Y11 芦雪广 and Y13 凹晶溪馆 do not face the water; the channel inside Y1 潇湘馆 is not connected to the garden water system.
- Handling and responsible stages: when #97 generates `baseVersion: 1`, its `blender/base/base.json` gaps notes must record these three items, the schematic state of roads, water, and garden scenery, and the deferred named buildings from #108; this is a required acceptance condition for #97. Base datum (`z = 0.00 m`), water surface (`z = -0.40 m`), pond bed (`z = -1.20 m`), and the 2 m shoreline blend stay unchanged; the garden-frame placement lower bound follows the pond bed (`z = -1.20 m`) so water-surface and underwater set-dressing entries are representable. Any later correction that changes datum, water level, or shoreline uses the base change record `blender/base/changes/<baseVersion>.json`. Corrections that do not affect the three values require new v0.5-equivalent or maintainer-approved data recorded before the responsible stage reruns its gates; local courtyard edits to orientation or openings are not an allowed resolution path. The schematic state alone is not a Blockout or white-model gate failure; seam and terrain reports record each gap as open until its check passes.

| Gap | Responsible stage | Handling | Record and check |
| --- | --- | --- | --- |
| Y11 芦雪广 waterside face | Y11 courtyard stage (white-model and placement gates) records the check; corrections wait for new v0.5-equivalent or maintainer-approved data | Keep v0.5 data and layout unchanged; do not adjust orientation or openings locally. The item stays a known gap until new v0.5-equivalent or maintainer-approved data changes the facade or water geometry; any change to datum, water level, or shoreline also needs the base change record | Y11 gate evidence and terrain/seam report field `gaps.Y11_waterside_face`; check below |
| Y13 凹晶溪馆 waterside face | Y13 courtyard stage (white-model and placement gates) records the check; Terrain stage owns any water connection | Keep v0.5 data and layout unchanged; do not adjust orientation or openings locally. The item stays a known gap until new v0.5-equivalent or maintainer-approved data, or a terrain-stage connection authorized by the base change record when shoreline or water changes | Y13 gate evidence and terrain/seam report field `gaps.Y13_waterside_face`; check below |
| Y1 潇湘馆 channel | Terrain stage, reported in the terrain and seam report | Keep v0.5 Y1 data and layout unchanged; connect the channel to the whole-garden water polygons in terrain and water geometry; if the correction changes datum, water level, or shoreline, add the base change record | Terrain/seam report field `gaps.Y1_channel`; check below |

Measurable checks (assumption thresholds recorded in the terrain and seam report):

- Waterside face orientation: identify the building's main facade as the exterior wall of the main platform containing the primary entrance opening (`板门`, `隔扇门`, or `正门`), with its outward normal perpendicular to the wall pointing away from the building centroid. The face is oriented toward water when the horizontal vector from the wall midpoint to the nearest point of the courtyard `water` polygon makes an angle of at most 45° with the outward normal. For Y11 the primary entrance wall is the south wall at local `y = 3` while the courtyard water polygon lies to the north, so the orientation check fails and the item remains a known gap.
- Water connection: a waterside face is connected when its midpoint is within 5 m of a whole-garden `water` polygon. For Y13 the primary entrance wall is the south wall at local `y = 7.5` and faces the courtyard water polygon, but the nearest whole-garden water polygon is about 15.4 m from the wall midpoint, so the item remains a known gap until terrain or base data is corrected.
- Y1 channel connectivity: convert the Y1 `water.line` vertices with the Y1 offset `(278, 92)` to garden coordinates (`(269, 124)`, `(269, 121)`, `(272.2, 114)`, `(272.2, 105)`, `(266.2, 101)`) and test both channel endpoints against the whole-garden `water` polygons. The channel is connected when both endpoints lie inside a water polygon or within 0.5 m of its boundary; currently the nearest endpoint is about 17.5 m from the nearest whole-garden water polygon, so it remains a known gap.
- Status transition: each item is marked `known gap` until its check passes in a recorded gate report citing new v0.5-equivalent or maintainer-approved data, or the base change record for a terrain-stage correction; local courtyard edits to orientation or openings are not an allowed resolution path. Only then is it marked `resolved`. The report names the responsible stage, the check values, and the evidence link.

## Garden legacy items (#108)

The following items outside the main courtyard shells are settled as follows.

| Item | Disposition | Basis |
| --- | --- | --- |
| 榆荫堂、舡坞、玉皇庙与达摩庵、东北角楼、薛姨妈新居 | No Blockout, white-model, or terrain geometry in this milestone; listed as named deferred items here and in the #97 base manifest gaps notes; no coordinates or shapes are invented; revisit only with new v0.5-equivalent or maintainer-approved data | Execution plan §4 lists 榆荫堂, 玉皇庙与达摩庵, and 东北角楼 as name-only buildings; the finalization record additionally lists 舡坞 and 薛姨妈新居 as placeholders or names only |
| Chapter 23 route (黛玉回潇湘馆路过梨香院墙角 versus current 梨香院 and 花冢 positions) | Accepted as a recorded narrative-geography deviation; no v0.5 data change; left as a note for future narrative or route work | Finalization record |
| E08 蘅芜苑—大观楼 road (121 m), E10 沁芳闸—怡红院 road (299 m), E36 秋爽斋—沁芳亭 road (158 m) | Accepted as partially satisfied per v0.5; Blockout, white model, and terrain do not reroute; any later change follows the v0.5 authority change process | Adjacency edge comparison v0.5 |
| Ground and water outside courtyard walls in courtyard data | Replaced by the whole-garden terrain under the baseline `local_core` rule; no additional action | Pipeline baseline and v0.5 handoff notes |
| White-model walkthrough | Remains in the #99 Y2 pilot gate | Pipeline baseline |

## Type dimensions and proportions (#109)

The 42 window and door types use `fit` rules from `openings`. The remaining 92 types use the category defaults below only as fallback when neither a per-instance v0.5 field nor a catalog `nominalSize` field provides the dimension; all such defaults are assumption-level design values until a white-model gate confirms them. No catalog schema field is added by this record; a field addition would need a separate schema review.

Precedence for a white-model instance is: (1) the per-instance v0.5 courtyard data field (`r`, `h`, `outline`, `rect`, or the tree entry `r`), which always prevails for that instance; (2) the catalog `nominalSize` as the type's base mesh dimension; (3) the category default or named exception below, used only when the higher-priority source is absent. Each dimension is resolved independently, so an instance `r` overrides the catalog radius without removing a catalog height or an instance `h`. Height resolves in this order: (a) a per-instance height field (`rocks[].h`); (b) catalog `nominalSize.height` when present; (c) a named height exception in the fallback table when its condition applies; (d) the category height default. In every height default, `r` means the per-instance `r` when that instance has one, otherwise catalog `nominalSize.radius`; note-only entries without either use their note-only defaults. Height rules never change the instance footprint.

| Category | v0.5 per-instance field | Conversion to white-model dimensions | Precedence and exceptions |
| --- | --- | --- | --- |
| 家具 | `furniture[].r` | Circle of diameter `2r` (or its bounding square); height from the height resolution order | `r` always sets footprint; named height exceptions override the height default but do not change `r` |
| 植物 (trees) | `trees[]` entry `[name, x, y, r]` | Canopy circle of diameter `2r`; height from the height resolution order, with the height default `max(2r, 2.5 m)` using the instance `r` when present | `r` always sets canopy diameter and feeds the height formula: 芭蕉 tree entries use their instance `r` (0.9–1.3 m) for footprint and height; the 3.5 m 芭蕉 value is a reference note only and is not an asserted height when instance `r` or catalog `radius` exists |
| 植物 (plant areas) | `plant_areas[].rect` | Rectangle of width `abs(x2 - x1)` and depth `abs(y2 - y1)`; height from the height resolution order | `rect` always prevails over the catalog/default footprint: Y2 芭蕉 is 5 × 7 m and Y5 芭蕉 is 10 × 10 m; the 10 × 10 m value is not a universal default; height uses the instance `r` when present, otherwise catalog `radius` (1.3 m for 芭蕉) |
| 山石 | `rocks[]` `{ h, outline }`; furniture rock entries `r` | For `rocks[]`: footprint is the bounding box of `outline` and height is `h`; for furniture entries: circle of diameter `2r`, height from the height resolution order (catalog `nominalSize.height` supplies height when present) | `outline` and `h` always prevail: Y2 山石 is about 7 × 5 m with `h = 1.8`, Y14 山石 about 12 × 3.5 m with `h = 2.2`, Y17 翠嶂 about 16 × 6 m with `h = 4`, and Y3 插天大山石 about 12 × 6.5 m with `h = 6`; catalog 山石 radius 1.8 m and height 2.2 m fill only absent dimensions (for `placement-tb-furniture-023` with `r = 1.3` and no `h` or `outline`, footprint is `2r = 2.6 m` and height is 2.2 m); the 0.75 × height radius applies only without `outline` |
| 器物 | `furniture[].r` | Circle of diameter `2r`; height from the height resolution order | `r` always sets footprint; note-only utensils use the 0.5 m radius and 1.5 m height defaults |
| 构件 | `plant_areas[].rect` or `furniture[].r` | Rectangle from `rect` where present, otherwise circle of diameter `2r`; height from the height resolution order | `rect` and `r` always prevail: 宝相花架 and 蔷薇架 are 10.4 × 6 m from `rect`, 藤架 is 2.6–3.2 m and 盆景架 0.9 m from `r`; the reference dimensions for 槿篱, 竹牖, 玉石牌坊, 石桥, and 竹桥 are note-only fallbacks |
| 园圃 | `plant_areas[].rect` | Rectangle of width `abs(x2 - x1)` and depth `abs(y2 - y1)`; height from the height resolution order | `rect` always prevails; 分畦菜田 and 鸡鸭鹅栏 use 10 × 32 m and 6 × 4 m from Y4 |

| Category (count) | Footprint fallback | Height default and named exceptions (fallback only) |
| --- | --- | --- |
| 家具 (7) | Circle of diameter `2r` from `radius`, or its bounding square | Default `2r` using instance `r` when present, otherwise catalog `radius`; exceptions: 圆桌椅 and 石桌石凳 0.75 m, 石凳, 竹墩, and 青板石凳 0.45 m, 围屏 1.8 m, 香案 0.9 m; instance `r` (for example 石桌石凳 0.7–1.0 m) still sets the footprint |
| 植物 (39) | Diameter `2r` where `radius` exists; the given rectangle where `width` and `depth` exist; `radius` plus rectangle where both exist | Default `max(2r, 2.5 m)` using instance `r` when present, otherwise catalog `radius`; note-only plants default to radius 1.0 m and height 2.5 m; exceptions: 秋菊盆花 0.6 m, 芍药 0.6 m, 香草 0.6 m, 异草藤萝 2.8 m; 芭蕉 3.5 m is a reference note only and does not replace instance `r` or catalog `radius` in the height formula; 芭蕉 bed footprint comes from `rect` when present |
| 山石 (11) | Diameter `2r` where `radius` exists; circle of radius equal to `height` where only `height` exists | Default `2r` with a 1.0 m minimum using instance `r` when present, otherwise catalog `radius`; catalog `nominalSize.height` supplies height when present and no instance `h` exists (山石 2.2 m); height-only exception without `outline` and without `radius`: 翠嶂 and 插天大山石 use radius 0.75 × height; 山石 uses catalog radius 1.8 m and height 2.2 m for whichever dimension lacks an instance field |
| 器物 (24) | Diameter `2r` | Default `2r` with a 0.5 m minimum using instance `r` when present, otherwise catalog `radius`; note-only utensils default to radius 0.5 m and height 1.5 m; exceptions: 拴马桩 1.6 m, 晾衣竿 2.2 m, 酒幌竿 3.0 m, 钓竿架 2.0 m |
| 构件 (9) | The given `width` and `depth` rectangle where present; diameter `2r` where `radius` exists | 宝相花架 and 蔷薇架 2.8 m, 藤架 2.8 m, 盆景架 0.8 m; note-only references: 槿篱 10 × 0.4 × 1.6 m, 竹牖 1.2 × 0.15 × 1.2 m, 玉石牌坊 12 × 2 × 9 m, 石桥 16 × 4 × 1.5 m, 竹桥 6 × 1.5 × 0.8 m |
| 园圃 (2) | The given `width` and `depth` rectangle | 分畦菜田 0.3 m, 鸡鸭鹅栏 1.0 m |

Worked expected values (assumption-level, asserted by `scripts/tests/asset-data.test.mjs`):

- `placement-tb-furniture-023` (`asset-rock-008` 山石, Y12 `furniture[22]` with `r = 1.3`, no `h` or `outline`): footprint circle diameter `2 × 1.3 = 2.6 m`; height `2.2 m` from catalog `nominalSize.height`; the catalog radius 1.8 m does not override instance `r`.
- Y1 梨树 `["梨树",-8.5,25,2]` and `["梨树",-9.8,22,1.5]` (`asset-plant-013`, catalog `radius = 2`, no `nominalSize.height`): footprints `4.0 m` and `3.0 m`; heights `max(2r, 2.5 m)` = `4.0 m` and `3.0 m`, using each instance `r` rather than catalog radius 2 m.
- Y1 芭蕉 `["芭蕉",-2.2,28.5,1.3]` and `["芭蕉",0.6,29.6,1.1]` (`asset-plant-037`, catalog `radius = 1.3`): footprints `2.6 m` and `2.2 m`; heights `2.6 m` and `2.5 m`; the 3.5 m reference is not used.

- Assumption labelling: each type white model records its default dimensions and source in the source `.blend` notes and pull-request provenance, and every white-model gate record lists the dimensions not taken directly from v0.5 data.
- The structural entries in the 构件 row (玉石牌坊, 石桥, 竹桥, 槿篱) are reference defaults only; their production disposition is in the unreferenced types section (#112).

White-model dimension gate check:

- Measure the world-space axis-aligned bounding box (x/y footprint and z height) of each placed white-model instance, or of the representative type mesh multiplied by its instance scale, and compare it with the expected value from the highest-priority source in the precedence order above.
- Tolerances: ±0.05 m for dimensions taken from `r`, `h`, `rect`, or catalog/default values, and ±0.10 m for bounding boxes derived from `outline`; a difference beyond tolerance fails the gate unless a waiver with reason is recorded.
- Record every checked instance in the white-model gate record with instance ID, `assetId`, source field or default reference, expected footprint and height, measured footprint and height, delta, pass or fail, and any waiver; list every dimension not taken directly from v0.5 data.
- Do not silently change the catalog schema or v0.5 data to make a check pass; a new catalog field or validator change is a separate reviewed proposal.

## Evidence coverage (#110)

- Decision: accept `fill` based on v0.5 design data as the default basis for production, because the finalization record states that the original text gives only relationships and a few forms while dimensions, elevations, coordinates, paving, and most plants and furnishings are design supplements. Evidence kinds, validation rules, and `status: proposed` entries stay unchanged.
- Rule: a type or placement is recorded as `text` only with validated corpus quotes; `inferred` needs reasoning; `fill` keeps its workspace reference into v0.5 data. No `fill` record is upgraded to `text` or `inferred` without new evidence that passes the validator.

| Item | Count | Disposition |
| --- | --- | --- |
| Catalog basis | fill 100, text 17, inferred 17 (134 types) | Kept as is; fill is the default production basis |
| Collation entries | 41 entries (text 18, inferred 23) across 12 of 19 courtyards | Kept as is; no new collation batch in this milestone |
| Zero-entry courtyards | Y6, Y7, JY, Y13, Y14, Y16, Y18 (7) | Recorded as low-evidence inventory; future collation needs a separate proposal |
| Doubtful and ambiguous hits | 28 doubtful entries, 14 ambiguous hits | Remain not `text`; no automatic promotion; full lists below |
| Seeded placements | 515 placements, all `fill` | Accepted; fill provenance points to v0.5 data |
| Text types without placements | 9 of the 17 text types | Scope disposition is in the unreferenced types section (#112); the hero trigger's text-evidence arm applies only to placed types under the baseline |

### Evidence inventory appendix (#110)

The inventories below mirror `data/assets/collation-report.json` and `data/assets/catalog.json`; if they diverge, the JSON files are authoritative and this appendix is corrected in the same change. All doubtful and ambiguous hits keep their current non-`text` status with no automatic promotion; any promotion needs new validated evidence through the validator.

Doubtful entries (28):

| Courtyard | Name | First hit | Disposition |
| --- | --- | --- | --- |
| JY | 桂花 | chapter-005 p30 | Keep non-text; no automatic promotion |
| TB | 桂花 | chapter-005 p30 | Keep non-text; no automatic promotion |
| Y1 | 梨花 | chapter-007 p7 | Keep non-text; no automatic promotion |
| Y1 | 翠竹 | chapter-027 p15 | Keep non-text; no automatic promotion |
| Y1 | 芭蕉 | chapter-001 p21 | Keep non-text; no automatic promotion |
| Y10 | 桂花 | chapter-005 p30 | Keep non-text; no automatic promotion |
| Y10 | 竹橋 | chapter-038 p3 | Keep non-text; no automatic promotion |
| Y13 | 桂花 | chapter-005 p30 | Keep non-text; no automatic promotion |
| Y14 | 石凳 | chapter-062 p22 | Keep non-text; no automatic promotion |
| Y14 | 芍藥 | chapter-017 p17 | Keep non-text; no automatic promotion |
| Y15 | 柳 | chapter-018 p10 | Keep non-text; no automatic promotion |
| Y2 | 山石 | chapter-002 p13 | Keep non-text; no automatic promotion |
| Y2 | 碧桃 | chapter-063 p7 | Keep non-text; no automatic promotion |
| Y2 | 芭蕉 | chapter-001 p21 | Keep non-text; no automatic promotion |
| Y2 | 薔薇 | chapter-017 p17 | Keep non-text; no automatic promotion |
| Y2 | 金魚 | chapter-026 p11 | Keep non-text; no automatic promotion |
| Y3 | 杜若 | chapter-017 p20 | Keep non-text; no automatic promotion |
| Y3 | 異草 | chapter-005 p67 | Keep non-text; no automatic promotion |
| Y3 | 菊花 | chapter-011 p3 | Keep non-text; no automatic promotion |
| Y3 | 藤蘿 | chapter-017 p3 | Keep non-text; no automatic promotion |
| Y4 | 杏花 | chapter-058 p8 | Keep non-text; no automatic promotion |
| Y4 | 桑 | chapter-009 p5 | Keep non-text; no automatic promotion |
| Y4 | 榆 | chapter-018 p78 | Keep non-text; no automatic promotion |
| Y4 | 槿 | chapter-049 p19 | Keep non-text; no automatic promotion |
| Y4 | 轆轤 | chapter-082 p7 | Keep non-text; no automatic promotion |
| Y5 | 芭蕉 | chapter-001 p21 | Keep non-text; no automatic promotion |
| Y8 | 紅梅 | chapter-050 p94 | Keep non-text; no automatic promotion |
| Y9 | 玉石牌坊 | chapter-001 p19 | Keep non-text; no automatic promotion |

Ambiguous hits (14):

| Courtyard | Name | Chapter/paragraph | Ambiguous scenes | Disposition |
| --- | --- | --- | --- | --- |
| JY | 桂花 | chapter-075 p8 | JY, TB | Keep non-text; no automatic promotion |
| Y1 | 梨花 | chapter-018 p22 | Y1, Y10, Y2, Y3, Y4, Y6, Y7, Y9 | Keep non-text; no automatic promotion |
| Y1 | 翠竹 | chapter-023 p9 | Y1, Y2 | Keep non-text; no automatic promotion |
| Y1 | 翠竹 | chapter-037 p8 | Y1, Y10, Y6 | Keep non-text; no automatic promotion |
| Y1 | 翠竹 | chapter-108 p7 | Y1, Y2 | Keep non-text; no automatic promotion |
| Y1 | 芭蕉 | chapter-018 p58 | Y1, Y2, Y3 | Keep non-text; no automatic promotion |
| Y1 | 芭蕉 | chapter-037 p8 | Y1, Y10, Y6 | Keep non-text; no automatic promotion |
| Y10 | 竹橋 | chapter-049 p19 | Y10, Y11, Y15, Y5 | Keep non-text; no automatic promotion |
| Y14 | 芍藥 | chapter-062 p8 | Y14, Y15 | Keep non-text; no automatic promotion |
| Y2 | 寶相 | chapter-056 p6 | Y2, Y3, Y4 | Keep non-text; no automatic promotion |
| Y2 | 芭蕉 | chapter-018 p58 | Y1, Y2, Y3 | Keep non-text; no automatic promotion |
| Y2 | 芭蕉 | chapter-036 p5 | Y10, Y2 | Keep non-text; no automatic promotion |
| Y2 | 薔薇 | chapter-056 p6 | Y2, Y3, Y4 | Keep non-text; no automatic promotion |
| Y8 | 紅梅 | chapter-049 p18 | Y11, Y4, Y8 | Keep non-text; no automatic promotion |

Fill-based catalog types (100):

| Category | Count | Types |
| --- | --- | --- |
| 窗 | 6 | 槛窗、后窗、四面槅窗 ×2、月洞窗 直径1.5、碧纱支摘窗 |
| 门 | 36 | 小门楼院门、山门(常闭)、正门、跨院门、院门、院门 双扇板门、东角门、临水侧门、后园门、后门 ×4、小门、西角门、通园内门、篱门 ×2、过街门(东)、过街门“穿云/度月”、明间隔扇门 四扇、槅扇门、隔扇门 ×7、碧纱橱门、隔断门、下房单扇门、单扇门、板门、禅堂门、退步单扇门 |
| 家具 | 7 | 圆桌椅、石凳、石桌石凳、竹墩、青板石凳、围屏、香案 |
| 植物 | 16 | 垂柳、未命名乔木、松、枣树、桂树、桃树、梨树、玉兰、石榴、竹丛、腊梅、青松、秋菊盆花、芍药、香草、异草藤萝 |
| 山石 | 9 | 太湖石、石笋、置石、东门外山坡、大主山支脉、山坡、山怀坡地、插天大山石、背后山坡 |
| 构件 | 4 | 宝相花架、盆景架、蔷薇架、藤架 |
| 器物 | 20 | 大水缸、太平缸、水井、水缸、泔水桶、鱼缸、拴马桩、晾衣竿、柴垛、石狮(东)、石狮(西)、石磨、石香炉、茶炉、辘轳架、酒幌竿、钓竿架、铜鹤、鸡食槽、鼎炉 |
| 园圃 | 2 | 分畦菜田、鸡鸭鹅栏 |

Low-evidence types and zero-entry courtyards:

| Item | Inventory | Disposition |
| --- | --- | --- |
| Zero-entry courtyards (7) | Y6, Y7, JY, Y13, Y14, Y16, Y18 | Keep as low-evidence inventory; future collation needs a separate proposal; no new collation batch in this milestone |
| Text types without placements (9) | 杏花, 菊花, 蔷薇, 翠竹, 芦苇, 槿篱, 竹牖, 玉石牌坊, 竹桥 | Scope disposition is in the unreferenced types section (#112); the hero trigger's text-evidence arm applies only to placed types; no new seeds in this milestone |
| Fill-based types (100) | Listed in the fill-based table above | Kept as the default production basis; fill provenance points to v0.5 data; no automatic promotion to `text` or `inferred` |

## Instancing and instance budget (#111)

This section records the budget review decision for instance counts under the existing performance caps; the frame, per-unit, texture, and glb budgets stay unchanged.

Review reason and derivation:

- 400 per scene unit = the seeded maximum of 328 placements (Y1) plus 72 reserve slots (about 22%) for set-dressing write-back; set-dressing scatter instances are written back as individual placement records and count toward the same 400 cap and the 24,000-triangle scene sum.
- 400 per asset type replaces the earlier 320: 320 left only 1 slot above Y1's 319 bamboo instances; 400 equals the per-scene cap, leaves Y1 81 bamboo slots, and adds no batch beyond the scene cap.
- 24,000 triangles per scene = 400 instances × 60 triangles; it leaves at least 36,000 triangles of the 60,000 courtyard LOD0 cap for structural geometry. 64 instances is the high-count threshold where the 60-triangle per-instance proxy is required; the scene triangle sum applies to every LOD0 placement instance regardless of type count, so multiple types each at 64 instances or fewer cannot bypass the cap.
- The 24,000-triangle scene sum is an assumption-level allocation within the fixed 60,000 courtyard LOD0 cap; changing it requires another recorded budget review decision.

| Metric | Budget | Measurement rule |
| --- | --- | --- |
| Instance count, courtyard LOD0 | ≤ 400 instances per scene unit and ≤ 400 per asset type | Count of all placement instances in the scene unit, including set-dressing write-back; all instances of one type draw in one instanced or merged batch within the ≤ 10 draw-call cap |
| Instance count, courtyard LOD1 | ≤ 400 instances per scene unit | Scatter instances merge into one batch within the ≤ 3 draw-call cap |
| Instance count, courtyard LOD2 and LOD3 | Omitted unless merged into the courtyard batch | Within the ≤ 1 draw-call caps |
| LOD0 instance triangle sum | Sum over all LOD0 placement instances in the scene unit ≤ 24,000 triangles; types above 64 instances in a scene also keep ≤ 60 triangles per LOD0 instance | The sum applies to every type regardless of count, closing the multi-type bypass; for example 7 types × 57 instances at 100 triangles each would total 39,900 triangles and fail |
| Placement data | One JSON record per instance; no schema change | Export and runtime aggregate by `assetId` |

- Y1 case: `data/assets/placements/Y1.json` holds 328 placements, 319 of them `asset-plant-019` 竹丛 from Y1 `bamboo: 319`. The counts fit the budget (319 ≤ 400 per type, 328 ≤ 400 per scene, leaving 81 bamboo slots and 72 scene slots for set-dressing write-back), so the 319 records stay in JSON and draw as one instanced or merged batch at LOD0.
- Set dressing writes back individual instances and checks the instance counts, instance triangle sum, and scatter draw calls in its report; the performance report records per-scene instance counts, scatter draw calls, and scatter triangles. The measurement preview and `scripts/e2e/asset-measure.mjs` report `instanceCount`, `scatterDrawCalls`, and `scatterTriangles` per view and per unit; `scatterTriangles` is the placement triangle sum when exports follow the convention below.
- Export and observation convention: export placement and set-dressing instances as glTF instanced meshes (`EXT_mesh_gpu_instancing`, loaded as Three.js `InstancedMesh`) or place non-instanced placement meshes under a node whose name contains `scatter` (case-insensitive). Structural meshes stay non-instanced and must not use `scatter` in their names. The measurement preview counts `instanceCount` only from instanced meshes and scatter-named nodes, contributing `InstancedMesh.count` or 1 per scatter mesh; structural meshes contribute 0 to `instanceCount`, `scatterDrawCalls`, and `scatterTriangles`.
- Manifest metadata and budgets: manifest `instances` metadata (`count`, `scatterDrawCalls`, `scatterTriangles`) is optional and declared per unit. When present, it is the declared expectation and must equal the observed glb values; a mismatch fails the measurement instance-match assertion. When absent, observed values are authoritative. The runtime measurement harness enforces per-scene courtyard LOD0/LOD1 instance caps (≤ 400) and the LOD0 placement triangle sum (≤ 24,000) from `scatterTriangles`, aggregate frame caps, per-unit triangle/draw-call/texture caps, the terrain shared texture set (≤ 64 MiB), single glb size (≤ 8 MiB), and courtyard LOD0 export-set size (≤ 40 MiB). The per-type ≤ 400 instance cap and placement-list counts are owned by the courtyard placement and set-dressing write-back report against the placement JSON files, with the performance report recording observed per-unit values as cross-check evidence.
- Existing aggregate caps stay fixed: a frame ≤ 1,000,000 triangles, ≤ 250 draw calls, ≤ 384 MiB of texture memory, worst case 929,000 triangles, 177 draw calls, and 358 MiB.

## Unreferenced types and Y15/Y16 scope (#112)

42 window and door types map to all 259 `openings`, and 67 types appear in the 515 placements, giving 109 types connected to current data; they form the type production scope, while the order within them is set by #100. The remaining 25 non-opening types stay `proposed`, keep their codes and `assetId`s, and are not produced as type models now.

| Group | Types | Disposition |
| --- | --- | --- |
| Structural data-backed (4) | 玉石牌坊, 石桥, 竹桥, 槿篱 | Produced as structural geometry from courtyard data in Blockout and white model: 玉石牌坊 is the Y9 `P1` column group (`h = 9`, four columns at `y = 0`); 石桥 is Y15 `bridges` 石桥三港; 竹桥 is Y10 `bridges` 竹桥; 槿篱 is Y11 `walls` kind 槿篱. Not separate type models |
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
