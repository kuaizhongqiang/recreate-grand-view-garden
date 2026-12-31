# Data and Content Contracts

English | [中文](04-content-contracts.zh.md)

Feature development does not hard-code scenes, interactions or dialogue. This document proposes the content format, identifier rules, state boundaries and validation requirements for stage 1, "roaming and simple interactions," as the interface between development and the literature, modelling and script workstreams. It is a conceptual contract, not a final JSON Schema. Before implementation, actual fields, schemas and positive and negative tests must be reviewed and checked in together.

## Single sources of truth

| Data | Sole source | How the runtime uses it |
| --- | --- | --- |
| Formal narrative entities, locations, events, scenes and anchors | The existing [narrative data model](../data-model.md) schema and empty template, plus narrative catalogue entries added later after review | The catalogue is empty today; production content references catalogue records only by stable ID, never copies source facts or treats a display name as an ID |
| Narrative entities and anchors of the stage 1 functional sandbox (testOnly) | A separate BlockoutFixtureSet inside the sandbox content package: filled in the same narrative-schema entity shapes and ID format and marked testOnly | Referenced only by SceneRecord and DialogueDefinition in the same sandbox package; not formal narrative records and never entered in the formal catalogue |
| Editable and runtime models | Repository Blender source files and glTF binary export convention | Load reviewed model assets; record provenance and changes under repository rules |
| Scene layout, doorways and road list, character and object placement, inspect information and stage 1 dialogue | Versioned content package | After validation drives scenes, click targeting, doorway triggers, prompts and UI; executes no code from content |
| Settings and local state | User's browser local storage | Stores only a few serializable fields; not part of the content package |

## Stage 1 content package

A content package is the data unit stage 1 can load and validate as a whole, carrying its own version. The following records and minimum responsibilities must be covered; field names and nesting are settled before implementation.

| Record | Minimum content | Consumer | First needed |
| --- | --- | --- | --- |
| WorldManifest | schemaVersion, worldId, contentVersion, entrySceneId, scene list | App entry and loader | Stage 1 |
| SceneRecord | Reference to narrative Scene ID; scene kind (Grand View Garden main scene or courtyard/room sub-scene) and linked parent/child scenes; model or geometry resources (glTF for production content, development-side primitive descriptions for the functional sandbox); spawn and return anchors; walkable and blocker information; doorway trigger areas; character and object placement and interaction bindings; optional scene environment settings | Scene runtime, collision, loader | Stage 1 |
| InteractionDefinition | ID, anchorId, action kind, trigger mode (click or entering a trigger area), prompt text or text key, target reference | Interaction system, UI | Stage 1 |
| InfoDefinition | ID, title, description text, optional source reference | Inspect information panel | Stage 1 |
| DialogueDefinition | ID, speaker Character ID, ordered lines or short replies | Dialogue UI | Stage 1 |
| RoadListEntry | ID, display name, target Scene ID and arrival anchor, order or grouping, enabled state | Road list UI, scene switching | Stage 1 |
| BlockoutFixtureSet (testOnly packages only) | testOnly marker; Character, Location, Scene, Anchor and other placeholder records in the narrative schema entity shapes; same prefixes and ID format (for example character-blockout-guide) | Content validator, loader, functional sandbox acceptance | Stage 1 |

The functional sandbox (FD-P1-13) uses the testOnly content package in this section: besides the placeholder narrative records above, it carries development-side primitive layout descriptions (floors, walls, door frames, placeholder bodies and so on). This geometry is only for functional verification, not a production art asset format; whether geometry comes from primitives or later glTF, the runtime loads it through the same SceneRecord and anchor, collision, interaction and road list contracts.

Stage 1 dialogue only needs to show the speaker name, advance in order and end or close; simple or placeholder text is allowed without waiting for the final script, and there are no conditional branches or quest effects. One sub-scene may contain multiple interactable characters; a character's dialogue may use placeholder text first and be replaced later by the script workstream. Records needed by later directions, such as timelines and quests, extend this through new types and versioned schemas; this version does not define their fields.

## Stage 1 action vocabulary

| Action kind | Behaviour | Target reference |
| --- | --- | --- |
| inspect | After clicking an interactable object, open the information panel and suspend roaming input; restore on close | InfoDefinition ID |
| talk | After clicking a character, open simple dialogue showing the speaker name and simple or placeholder text, and suspend roaming input; restore on completion or close | DialogueDefinition ID |
| travel | After walking into a doorway trigger area (door collision) or clicking a road list entry, load the target scene and arrive at the specified anchor; show loading state and errors | Scene ID and anchor |

Action kinds are a runtime allowlist. Adding or changing an action requires schema, validator, UI behaviour and test updates; content fields cannot inject arbitrary functions, code or request URLs. Stage 1 needs no condition or effect language; if one arrives later, it extends the same validated exit.

## Identifier and reference rules

- Keep the narrative catalogue prefixes and format: character-, location-, event-, scene-, anchor- and so on; runtime adds world-, interaction-, info-, dialogue- and roadlist- prefixes.
- Runtime IDs use lowercase ASCII and hyphens, contain no display name or path; they are unique within a content package, and cross-record references must resolve.
- Display names may change; IDs do not change because of renaming. An ID must never point to a different object; retired records stay and are never reused.
- References use IDs only. Prompts, speakers, place names and descriptions come from their records without rewriting the authoritative source.
- Narrative references in production content resolve only to the reviewed narrative catalogue; a blockout package may resolve only testOnly placeholder records in the BlockoutFixtureSet in the same package, and must not reference catalogue records or mix with production content. Cutover from the functional sandbox to production content is package-level: use a complete production content package, never mix testOnly and production records in one package, and keep the original functional sandbox as a separate fixture.
- Chinese content text and program UI copy are kept separate; a full localisation design is outside stage 1.

## Coordinates, units and anchors

- The v0.5 garden plan package fixes the garden coordinate convention: plan coordinates are in metres, x points east, y points north, and z is elevation, with the origin at the southwest corner of the 420×455 m outer frame. Local courtyard coordinates plus the offset in 总平面_数据.json give garden coordinates, and Three.js scene coordinates use (x, z, -y). The package notes 1.6 m eye height and 0.3 m character radius as plan-assembly reference; the Stage 1 runtime and production authority is `DEFAULT_MOVEMENT_CONFIG` with `eyeHeight = 1.65 m` and `playerRadius = 0.32 m`; see the [garden plan guide](../garden-plan/README.md).
- Assemble only content inside each courtyard's local_core; outside it, ground and water come from whole-garden terrain. Cut wall openings according to the door and window schedule, use the walkable field of ground to decide walkable range, and read Y1 separately because it uses floors instead of platforms. The current runtime still uses testOnly placeholder geometry and has not yet been assembled from these data.
- The existing narrative schema's SceneAnchor contains kind, position, rotationY, radius and related fields. Production anchors are derived and verified when the v0.5 courtyard data are assembled; blockout anchor coordinates remain temporary and represent neither final layout nor dimensions.
- Interaction definitions point to a scene anchor through anchorId; anchors, model, collision and walkable information must align. Loading reviews check that selected points really sit in the right places.
- A doorway trigger area is defined by a scene anchor and radius or region; walking in triggers travel. Arrival and return anchors must not sit inside a region that would immediately trigger the same door again. Road list targets must point to an enabled sub-scene and a valid anchor.
- Stage 1 may represent walkable and blocker information with simple geometry if it supports FD-P1-02 and FD-P1-03 acceptance; terrain, navigation meshes or complex physics wait for later.
- Any change to coordinates or models requires rechecking anchors and collision; do not hide data misalignment with magic offsets in code.

## Settings, local persistence and versions

- Stage 1 persists only a few serializable settings (at least mouse sensitivity). Current scene, player position, active dialogue, dialogue progress, interaction completion or other visit progress is not saved; there is no save-game feature for them. They are session state only and do not survive refresh or exit.
- The local storage envelope contains at least schemaVersion, the owning worldId, settings and updatedAt. It stores JSON data only, never DOM, renderer objects or runtime instances.
- Writes complete at stable states; a corrupted, incomplete or unknown-version record must not crash the page and needs a recoverable default or reset path. The settings page offers restore defaults.
- If storage fails, the current session remains usable with an understandable notice; cross-device or cross-browser sync is not promised.
- Any later persistent progress reuses the versioned root structure and documents migrations; do not pre-add progress fields before that stage.

## Validation and compatibility

- Pre-load validation covers duplicate IDs, unresolved references, a missing entry scene, missing required models, unknown action kinds, invalid fields and unusable spawn anchors; an invalid doorway trigger or arrival anchor, a road list pointing to a missing or disabled scene, or a missing character or object anchor must fail too; it also confirms each narrative reference resolves only to its allowed source (the formal catalogue or the testOnly fixture set in the same blockout package).
- Development-side primitive layout descriptions of the functional sandbox must validate fields, allowed primitive kinds (floor rectangles, wall segments, door frames or openings, placeholder blocks, capsules or stands, and so on), numeric and size ranges, and alignment of the geometry layout with walkable areas, blockers, doorway trigger areas and anchors; unknown fields, disallowed kinds, invalid dimensions or misalignment are rejected with the record identified.
- Errors identify file path, record ID and field; an invalid package is rejected before an operable state and gives a readable reason rather than silently skipping or leaving a blank screen.
- Validators have both passing and rejecting tests; adding a field or record type updates the schema, documentation and failure-path tests together.
- Stage 1 stays strict about undeclared fields; schemaVersion distinguishes compatibility. A meaning-changing upgrade documents migration and never silently accepts the old format.
- Record contentVersion in a build; future outputs that need reproduction must be traceable to content version and build version.

## Content handoff sequence

1. Source workstreams deliver reviewed records with stable IDs, models or text, plus provenance and licence information.
2. Development writes runtime references into the content package, runs schema and cross-reference validation, and loads it into the real scene to verify anchors.
3. Only validated and confirmed content enters the default package; the functional sandbox and other blockout samples stay recognisable and never impersonate production content.
4. To change a contract, update documentation and schema first, then validator and samples, then runtime; every change uses the same issue and PR.

The stage 1 blockout content package needs minimum placeholder records such as Scene, Anchor and Character. Feature development drafts them under this contract inside a separate BlockoutFixtureSet carried by that blockout package, using the same narrative-schema entity shapes and ID format, with the set and records clearly marked testOnly or blockout. Only the same blockout package may reference them; they are used only for stage 1 testing, do not enter the formal narrative catalogue and do not represent literature review conclusions. Production records still follow the sourced process in item 1.
