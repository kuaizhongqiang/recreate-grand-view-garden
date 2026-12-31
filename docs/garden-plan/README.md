# Garden plan v0.5 (finalized)

English | [中文](README.zh.md)

This directory holds the v0.5 final garden plan package imported from the user-supplied `daguanyuan_v0.5.zip` and explains how it fits the repository.

## Imported package

- Scope: v0.5 finalization only: handoff notes, courtyard coordinate table, master plan drawings and data, manuscript, 18 courtyard drawing/data sets, and generation scripts. The v0.4 history folder from the archive was not imported.
- Layout: raw files are kept under `docs/garden-plan/v0.5/` with their original Chinese paths and names; Markdown documents are paired as English `.md`, Chinese `.zh.md`, and generated `.i18n.yaml` records.
- Manuscript: the archive's combined `文稿/文稿全文.md` had two H1 tabs; it is split into `执行方案.md` and `参照方案.md` pairs for the single-H1 rule, and the original `.docx` is kept unchanged.
- Non-Markdown files: all 69 Markdown-exempt files (SVG, PNG, JSON, DOCX, Python, shell) are byte-identical to the archive.

| Path | Contents |
| --- | --- |
| `交接说明.md` | Package entry point: reading order, three.js assembly notes, scripts, and the excluded-history note |
| `院落坐标表.md` | Garden centres, footprints, and local-to-garden offsets for 19 placements |
| `总平面/` | Final master plan SVG and PNG, `总平面_数据.json`, and `邻接边对照_v0.5.md` (43 edges) |
| `文稿/` | Execution and reference plans, finalization record, drawing proofreading record, and research design DOCX |
| `院落/` | 18 courtyard sets: positioning plan SVG, site and circulation SVG, and data JSON |
| `脚本/` | Python drawing and data generators, `pos.json`, and `run.sh` |

## Authority and provenance

- Authority: where this package conflicts with other repository documentation or assets, the v0.5 package prevails for the garden master plan, courtyard layout, dimensions, courtyard coordinates, and adjacency edges (user decision 2026-12-31). Open items recorded in the package remain open.
- Provenance: original project design material supplied by the repository owner in `daguanyuan_v0.5.zip` and released under the project MIT License; no third-party assets were added by the import.
- Repository edits: the 69 non-Markdown files are unchanged; Chinese Markdown files received the language switcher, manuscript split, the note that `历史/` was not imported, and the runtime-defaults note in the handoff notes; English files are translations.
- Scope limit: this is reference design data, not runtime content. The Stage 1 `testOnly` sandbox in `public/content/dev-sandbox/world.json` is unchanged, and no Three.js geometry has been assembled from these data yet.
- Scripts: `脚本/run.sh` documents Python dependencies (`cairosvg`, `shapely`, `pillow`) but they are not repository npm dependencies and the scripts are not run by project checks.

## Coordinates and assembly

- Plan coordinates are metres: x east, y north, z elevation, origin at the southwest corner of the 420×455 m outer frame. Add each courtyard's offset from `总平面_数据.json` to local coordinates to get garden coordinates; Three.js scene coordinates are `(x, z, -y)`. The package notes 1.6 m eye height and 0.3 m character radius as plan-assembly reference; the Stage 1 runtime uses `eyeHeight = 1.65 m` and `playerRadius = 0.32 m` (`DEFAULT_MOVEMENT_CONFIG` in `src/stage1/world/collision.ts`), which is the production runtime authority.
- Assemble only each courtyard's `local_core`; outside it, use whole-garden terrain for ground and water. Cut wall openings from the door and window schedule, use `ground.walkable` for walkable area, and read `Y1` separately because it uses `floors` instead of `platforms`.
- Within the package, `文稿/定稿记录_v0.5.md` prevails where the older manuscript differs.
