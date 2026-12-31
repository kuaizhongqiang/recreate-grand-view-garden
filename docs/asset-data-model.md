# Asset data model (proposal)

English | [中文](asset-data-model.zh.md)

This proposal describes how the project could record three-dimensional asset data before any formal asset content is authored. It is a proposal rather than an approved content plan: the schema files, identifiers, and field names used here are unconfirmed and are tracked by the asset data milestone. Narrative facts stay in the [literature corpus and narrative data model](data-model.md); this document covers items, their placement, and the evidence behind both.

## Layers

| Layer | Scope | Main contents |
| --- | --- | --- |
| Type catalog | What a kind of thing is and which files it exports | `id`, `code`, `category`, `name`, nominal size, opening fit rules, evidence, model entries |
| Placement list | Where one instance sits and on what evidence | `assetId`, host location, position, rotation, evidence, status |
| Scene assembly | Which courtyard data and placement lists build one runtime scene | scene ID, frame, courtyard data file, placement references |

The type and placement layers are separate files so one type can be reused across courtyards. Structural shell geometry such as walls, column grids, floors, and terraces stays in the v0.5 courtyard data and is not duplicated in either asset file. Scene assembly references the courtyard data in the [garden plan v0.5](garden-plan/README.md) and the placement lists, and keeps links to the narrative catalog through existing asset key fields.

## Identifiers and codes

- A stable ID uses lowercase ASCII kebab-case with an `asset-` or `placement-` prefix; display names may change without changing the ID.
- A business code such as `窗01-02-05a` is the human-facing classification code assigned through a controlled registry; it may contain Chinese characters.
- The code answers which class an item belongs to and the ID answers which recorded entry; a type may carry both.

## Evidence

Every type and every placement carries an evidence block with one `kind` value:

- `text` is asserted by the imported corpus and points to `SourceRef` entries with chapter, paragraph range, and a short quote.
- `inferred` is implied by a passage or carried over from another courtyard, with the reasoning recorded.
- `fill` has no textual basis and records which reference was consulted.

No record may omit its evidence, and a fact without a source must not be recorded as `text`. Source references reuse the `SourceRef` shape already defined in the narrative catalog.

## Models and LOD

- Each model entry lists the exported glb path under `public/models/`, triangle count, checksum, source `.blend`, and Blender version.
- LOD belongs to the type, so a window type may carry two levels while a wall or a window frame carries one.
- Only exports enter the runtime; editable `.blend` sources stay under `blender/` and follow the Blender handbook.

## Coordinates and assembly

- Units are metres; courtyard-local axes are x east, y north, z up, and the runtime converts to (x, z, -y).
- Every placement file states its `frame` as courtyard-local or garden; courtyard-local coordinates plus the courtyard offset give garden coordinates.
- Windows are mapped through an opening fit rule keyed by opening name and size against the courtyard `openings` array, so window positions have a single source.

## Validation

JSON Schema 2020-12 is the proposed validation form beside the existing schema, with loader tests under `scripts/tests/`. Failure cases cover a dangling `assetId`, a `text` record without `sourceRefs`, coordinates outside `local_core`, duplicate IDs, and a placement file without `frame`. Documentation follows the [bilingual documentation contract](i18n/README.md).

## Open questions

- Whether placement lists are one file per courtyard or one file for the whole garden.
- Whether windows are mapped through opening fit rules or listed directly as placements.
- Whether the first schema version is a standalone file or an extension of the narrative-catalog schema.
