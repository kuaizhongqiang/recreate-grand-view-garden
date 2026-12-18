# Functional Sandbox Design and Development

English | [中文](06-dev-sandbox.zh.md)

Feature development comes before formal 3D level design. Stage 1 needs a 3D environment that feature development builds itself with the least geometry possible, so the Start page, roaming, doorway/road list travel, character dialogue and object descriptions can actually run through the real browser rendering, input, collision and loading flows. This document gives the design, development approach, acceptance and limits of that **functional sandbox**. It is the design basis for FD-P1-13 in the [stage 1 functional specification](03-stage1-functional-specs.md); it is not a production scene design or art specification.

> Status: pending review with the stage 1 planning set. The v0 four-scene topology and named placeholder elements proposed here are the **proposed default baseline** for this review round and do not wait for FD-D01; FD-D01 decides only the first-batch list of production content. If M0 changes this environment, FD-P1-10, FD-P1-13 and the work packages must be updated together. Dimensions, counts, names and implementation options are suggested starting points.

## Purpose and position

- Feature development does not wait for modelling or level design: before production models, scenes and the complete script arrive, it uses a runnable 3D environment to verify features.
- Feature development designs, builds and maintains this environment as a stage 1 deliverable; it is not work that the 3D modelling or level-design workstream does for development.
- It uses the same world runtime, input, collision, loading, interactions, UI and content-ID contracts as production content; it does not add a separate fake runtime just for demos.
- It is explicitly testOnly: the UI shows a visible test-environment marker, its records stay in BlockoutFixtureSet, it never enters the formal narrative catalogue and it does not impersonate the real garden layout, building dimensions, art or literature conclusions.
- It is also a repeatable regression fixture. When production models, scenes and text are complete, switch the whole package to a complete production content package under the same contract and rerun the acceptance script; never mix it with testOnly records, and keep the functional sandbox as a separate test fixture.

## Design principles

- **Minimum sufficient:** build only the geometry and routes needed to verify features; do not chase a complete garden, true proportions, every location, art style or atmosphere.
- **Primitive geometry only:** floors, walls, door frames, blocks, columns and similar shapes are generated in code; no imported models, textures, extra fonts or audio, no character rigs or animation, and no new dependencies.
- **Same path:** input, collision, interactions, loading and UI use the stage 1 implementation; block geometry is only a testOnly representation loaded as content.
- **Data-driven:** scenes, anchors, interactions, dialogue, object descriptions and the road list use the versioned content contract; the geometry builder reads development layout data and does not hard-code copy in UI components.
- **Repeatable and recognisable:** layouts, coordinates and IDs are stable and can be rebuilt and tested by script; materials use plain high-contrast colours, and name labels plus a "functional sandbox · non-production" marker are clearly visible.

## Minimum scene composition

The proposed v0 default topology is **one Grand View Garden main scene plus three example sub-scenes**: Yihong verifies door and road list round trips, Xiaoxiang Lodge verifies multiple-character dialogue, and Grandmother Jia's room verifies object descriptions; all three verify entry from the main scene and return through a doorway. Scene names and dimensions exist only for development verification; they imply no final scene list, geographic placement, architectural fact or art specification.

```text
app launch -> loading page -> Start page
                                  | click Roaming (enabled)
                                  v
                    Grand View Garden main test scene
                    | door collision OR road list
          +---------------+-----------------+---------------+
          v               v                 v
   [Yihong test]   [Xiaoxiang test]   [Jiamu room test]
          |               |                 |
          +-------- return door (walk in) ---+
                                  |
                                  v
                       Grand View Garden main test scene
```

| Scene (suggested working name) | Verification responsibility | Minimum layout and placeholders |
| --- | --- | --- |
| Grand View Garden main scene (sandbox home) | Entered from the Start page Roaming button after loading; WASD, basic collision; three doorway trigger areas; clickable road list | Flat rectangular ground about 32×24 m with perimeter blockers; three labelled simple doorway openings on one side (Yihong, Xiaoxiang, Jiamu room); spawn near the entrance facing the doors; no characters or objects required |
| Yihong test sub-scene | Door and multi-destination road list round trips; returning to the main scene | A single rectangular room or courtyard module about 8×6 m with only a return doorway and an entry spawn; no characters or objects required |
| Xiaoxiang test sub-scene | Several clickable characters in one sub-scene; simple dialogue | A room or courtyard module about 12×9 m with a return doorway; two placeholder character markers, Lin Daiyu and Zijuan, each with a name label, separately clickable and with 2–3 lines explicitly marked as placeholder dialogue |
| Jiamu room test sub-scene | Clickable objects inside a sub-scene with descriptions | A room about 8×6 m with a return doorway; two furnishing placeholders (for example a plain vase-shaped and a box-shaped stand-in), each with a name and placeholder description and separately clickable |

These dimensions are adjustable development starting points, not historical measurements. All sub-scenes share one primitive-geometry template and differ only in labels, positions and interactions supplied by content data.

## Placeholder content and interactions

- **Start page:** the Roaming button is usable; RPG, Animation and any other buttons are visible but disabled or say "not yet available"; clicking them enters no blank page or non-existent feature. Reuse existing UI tokens; this environment does not explore new art.
- **Doorways:** represented by simple door frames, floor markers and trigger areas; walking into a trigger area is the "door collision" that fires travel. A doorway is not a sealed decorative wall; trigger areas, arrival anchors and return anchors follow the content contract and are checked during validation.
- **Road list:** shown in the main scene as a clickable DOM list of three entries — Yihong, Xiaoxiang and Jiamu room; clicking any entry uses the same loading, switching and error handling as a doorway. v0 requires no further destinations.
- **Characters:** upright box or capsule placeholders with DOM name labels; no character art, rigs, animation, voice or autonomous movement. Clicking a character opens simple sequential dialogue read from its data; Lin Daiyu and Zijuan each have separate placeholder text that is clearly temporary, not a production script.
- **Objects:** simple geometry on stands that does not suggest the shape or value of real artefacts. Clicking opens the inspection information panel with a placeholder name (such as Ornament A and Ornament B) and placeholder description; placeholder copy is neither literature research nor final copy.
- **Status marker:** both the Start page and the persistent HUD after entering roaming show the same visible "functional sandbox · non-production" marker; loading, pause, dialogue and information surfaces use the shared stage 1 UI.

## Development approach and integration

1. **Built by feature development:** implement a lightweight development-sandbox builder that turns small declarative layout records (floor rectangles, wall segments, doorway openings, door frames, placeholder bodies and label positions) into basic Three.js geometry. It uses only the existing Three.js dependency, calls no Blender and does not wait for production model exports.
2. **Same runtime path:** the built scenes connect through WorldManifest, SceneRecord, InteractionDefinition, InfoDefinition, DialogueDefinition, RoadListEntry and BlockoutFixtureSet; walkable areas, blockers, doorway triggers and anchors must align. FD-WP-05 validator checks layout fields and allowed primitive kinds; FD-WP-12 alignment tests check layout against walkable areas, blockers, doorway triggers and anchors; mismatch fails instead of getting special character-controller offsets.
3. **The stage 1 default entry loads the sandbox:** the stage 1 static build starts from the default application entry separate from the UI prototype: loading page, then Start page; clicking Roaming loads the functional sandbox. It reuses neither prototype routes nor the temporary shader preview. Development and acceptance traverse the complete flow from this default entry; when production content arrives, switch the default content package without changing the entry. An extra test flag may exist but is not an acceptance prerequisite.
4. **Content as fixture:** placeholder records exist only in BlockoutFixtureSet and the testOnly content package; the formal narrative catalogue stays empty until sourced, reviewed records are available. Sandbox data may follow contract changes but must never silently become production content.
5. **Whole-package cutover, same shell:** when glTF production models, production scenes and reviewed text are all ready, switch to a complete production content package under the same contract; never mix testOnly and production records in one package. Rerun the acceptance script. The cutover should not require changes to input, collision, interaction, dialogue or UI components; keep the original functional sandbox as a separate testOnly fixture.

## Development order and acceptance

1. Review this document and FD-P1-13; freeze the v0 main scene, three sub-scenes, doorway and road list targets, plus the example ID, anchor and placeholder-text inventory.
2. Build the block builder, main scene and one enterable sub-scene first; prove loading, WASD, basic collision and doorway return; then connect the other two sub-scenes. Characters and objects can be placeholders in the same batch, but functional acceptance follows the whole main journey.
3. Connect the road list, two clickable characters, clickable ornaments and simple dialogue/information panels; run the complete [stage 1 reference acceptance script](03-stage1-functional-specs.md).
4. Record first-operable time, frame-time and memory baselines under the quality baseline. Those numbers are the functional sandbox baseline, not a performance promise for the final large scene.
5. When the contract changes, update sandbox data and tests together. When production content is complete, run the whole-package cutover regression and keep the original sandbox as a separate regression fixture.

**Delivery acceptance:** in a fresh browser session, only development primitives and placeholder content are needed to complete the whole main journey under FD-P1-13 and the reference acceptance script; all placeholder markers are visible; there are no non-project assets and no runtime special cases; data validation, one-shot doorway triggers and return-anchor checks pass.

## Limits and handoff to later work

The functional sandbox proves that features actually run; it does not prove the following:

- Final art, cel-shaded/ink-wash style, lighting, materials, camera presentation or atmosphere.
- The real layout, building proportions and dimensions, literary or historical accuracy, or final scene list of Grand View Garden.
- Compatibility and performance of the production glTF, texture and animation pipeline; those need separate acceptance when production assets arrive.
- Complex terrain, navigation meshes, crowds, character rigs and animation, production dialogue or characterisation.
- Frame rate, memory and loading budgets for the final large garden; M1 measurements in the sandbox are only a starting point and must be re-measured with production content.

The formal modelling and level-design workstreams remain responsible for final scenes. The functional sandbox only lets feature development run ahead and remains as a test asset afterwards. Without review, its proportions, labels or furniture must not be presented as settled planning conclusions.
