# Functional Architecture and Extension Points

English | [中文](02-architecture.zh.md)

This document proposes the client architecture for stage 1, "roaming and simple interactions." It describes each layer's responsibility, dependency direction, key design rules and where later directions can attach. Module names are working names for discussion; they do not lock final file names or class signatures. Implementation may change after review, but cross-layer responsibilities and content boundaries must remain explicit.

## Design constraints

- Use the repository's confirmed Vite, TypeScript (keeping the existing JavaScript configuration), CSS, HTML and Three.js; introduce no backend and no runtime framework for stage 1.
- Target desktop landscape browsers first, with keyboard and mouse input; first-person walking is the recorded direction. Supported browsers and reference hardware are decided by FD-D03.
- Scenes, anchors, interactions and text come from versioned content packages; production content uses the reviewed narrative-catalogue stable IDs, while blockout packages use their own BlockoutFixtureSet and testOnly placeholder records; the runtime does not copy a second set of same-named IDs.
- Text and menus use HTML/CSS DOM surfaces while the 3D image lives in the canvas; reuse the design tokens and accessibility practices of the UI prototype, but do not treat the prototype as the final UI specification.
- Any new runtime dependency needs a clear purpose, licence and maintenance rationale and a separate issue review. Stage 1 does not adopt a general game engine, state-management library or physics engine.

## Layered structure

```text
DOM presentation: prompts, information, dialogue, pause, settings
        |
App coordinator: startup, loading lifecycle, input context, errors
        |
World runtime: scene, anchors, interactions, first-person player, collision
        |
Core services: clock, input, assets, state, settings, validation
        |
Versioned content packages and reviewed runtime assets
```

| Layer | Main responsibility | It explicitly does not do |
| --- | --- | --- |
| DOM presentation | Render interaction prompts, information, dialogue, pause and settings; manage focus and keyboard operation | Hold the truth of world state, move the player directly or reach into renderer internals |
| App coordinator | Startup, loading flow, errors and retry, switching input context, wiring services | Implement collision, rendering details or specific interaction rules |
| World runtime | Scene activation and disposal, anchor and interaction binding, first-person movement and collision, camera view | Touch the DOM or pull unvalidated data directly from the network |
| Core services | Clock, input, asset loading, state store, local settings, content validation | Decide later product rules such as plot, quests or shots |
| Versioned content package | Provide validated data, scene assets and references | Contain executable code or mutate the runtime |

## Main runtime flow

1. The app entry obtains the content package and startup configuration to load.
2. Before loading, validate the schema, ID references and required asset declarations; on failure report an error with the file path and record ID.
3. Create the render and update loop, first show the loading page and load the startup assets; when ready show the Start page, and on failure give a readable reason and retry.
4. The Start page offers multiple entries such as Roaming, RPG and Animation; only Roaming currently enters loading and starts the world, while the other buttons are disabled or state that they are not yet available and dispatch no unimplemented feature.
5. When roaming loading completes, activate the Grand View Garden main scene: resolve the spawn anchor, place the player, register collision, doorway trigger areas and road list entries; after entering a courtyard/room sub-scene, register the character and object interactions defined for that scene.
6. Each frame reads input for the active input context, updates movement and collision with the frame delta from the clock, renders the scene and syncs a presentation snapshot; door trigger areas are evaluated only in the world context, and each transition fires only once.
7. Clicking a character or object in a sub-scene, clicking a road list entry, or walking into a doorway trigger area only issues a bounded talk, inspect or travel action; the app coordinator handles information, dialogue, loading and scene switching.
8. Starting travel enters the loading context: stop movement and interaction, release pointer lock and the current interaction, release the old scene's geometry, materials, textures and listeners, then load the target scene; success returns to world, while failure stays on a readable error surface with retry or return. The return anchor must be valid and must not immediately trigger the doorway again.

## Key modules (working names)

| Module | Stage 1 responsibility | Space kept for later |
| --- | --- | --- |
| App shell and loading | Loading page, Start page and entry-button states, top-level errors and retry, page-unload cleanup; only Roaming is currently enabled | When a later direction is added, connect its button to an independently reviewed entry; this version builds no plugin registry |
| Scene runtime | Activate and dispose the Grand View Garden main scene and courtyard/room sub-scenes; bind spawn, return, doorway trigger and road list targets, plus character and object anchors inside courtyard/room sub-scenes | Scene records may gain fields or content types later, but must be versioned and validated |
| First-person controller | Movement, view, collision and recovery at boundaries | Time is injectable for repeatable tests and future camera takeover |
| Interaction system | In courtyard/room sub-scenes, hit characters and objects by mouse click or keyboard focus, evaluate doorway trigger areas and execute the inspect, talk and travel actions | Click interactions and doorway triggers share one bounded dispatch exit that later behaviour can extend with validation |
| Content loading and validation | Parse content packages, check references, report errors and supply the testOnly samples needed by the functional sandbox | New content types arrive as separate data files and validator extensions |
| Presentation | Loading page, Start page and disabled/not-yet-available button feedback, road list, prompts, information, dialogue, pause, help, settings; keyboard focus and visible state | New panels may be added later, but components must not hard-code a specific plot |
| Session state and settings | Hold the current interaction context, temporary presentation state and serializable settings | Persisted structure carries schemaVersion; further progress fields may be added later |

## Key design rules

### Separate scenes, session and persistent state

- Content definitions are read-only: scenes, anchors, interactions and text do not change at runtime.
- Session state lives only in the current page: current scene, player position, active dialogue and input context belong to the runtime and are not promised to survive a reload.
- Persistent settings hold only a few serializable fields such as mouse sensitivity; they use local storage with a schemaVersion and fall back to defaults if corrupted.
- Local UI state such as hover, focus and animation stays in the DOM and never enters world state or persistence.

### Entry, doorways and road list

- The Roaming entry on the Start page works with the loading page and loading context; buttons for other directions only show unavailable or not-yet-available states and never navigate to an empty route or unfinished feature.
- Walking into a doorway trigger area ("door collision") and clicking a road list entry both call the same travel target: destination scene and arrival anchor; both share loading state, old scene disposal, errors and retry.
- Doorway trigger areas are evaluated only in the world context; evaluation stops once loading begins, and the next evaluation happens only after the target scene is active and the world conditions hold again.
- The arrival anchor must not sit inside a doorway trigger that would fire immediately; main-to-sub-scene, sub-scene-to-main and road list entries all check this rule.
- Road list entries come from versioned content data and list only enabled, resolvable destinations; clicking an entry enters the corresponding sub-scene through the normal loading flow.

### One input context at a time

- Input contexts are world, ui, paused and loading; only the active context receives its input.
- Opening information, dialogue or pause releases pointer lock and stops movement; closing returns to the previous context.
- Starting a travel switch enters loading: stop movement and interaction and release pointer lock; success enters the new scene in the world context, while failure stays on an error surface that can retry or return.
- Losing window focus, hiding the tab or losing pointer lock stops movement so keys cannot get stuck.
- Keyboard focus stays in the active DOM control; Escape closes the topmost surface first, then handles pause or exit.

### Keep DOM UI separate from the canvas

- Text, menus, focus and supporting information live in the DOM, not painted into the canvas.
- An interaction prompt may be positioned to follow a 3D target but remains a readable DOM node; keyboard users must be able to complete dialogue, close panels and pause.
- The UI reuses the tokens and semantics of the existing UI prototype; temporary places, dialogue and numbers in the prototype are not final content.
- When no WebGL context can be created, show a clear fallback explanation rather than an empty canvas.

### Content-driven, bounded rules

- Interaction action kinds come only from the declared allowlist; content runs no arbitrary JavaScript, uses no eval and downloads no executable logic.
- Unknown action kinds fail validation rather than being silently ignored.
- Stage 1 defines no condition or effect language; if one is needed later, it must extend through the same validated dispatch exit rather than embed code in content.
- Data and reference rules are in the [data and content contracts](04-content-contracts.md).

### Time, presentation and resource cleanup

- The app coordinator drives the update loop and passes a clock and frame delta to systems; world updates never read the wall clock directly. Randomness, when needed, uses an explicit seed for repeatable tests.
- Simulation and rendering are separate: updates produce state, rendering reads it; scene disposal releases geometry, materials, textures and event listeners.
- State changes go through explicit methods or commands, never arbitrary global events that mutate one another.

### Recoverable failures, no speculative abstraction

- Startup failure, missing assets and validation failure must give a readable message and a next step such as retry or return.
- Stage 1 builds no generic plugin system, ECS, quest engine, timeline engine or network layer; write direct, testable modules first and extract an abstraction once a second real consumer exists.
- Documenting extension interfaces and stable data exits is allowed, but empty interface files or stub services must not pretend a capability already exists.

## Relationship to existing repository content

- The existing UI prototype remains a review and design reference; the stage 1 default application entry is separate from prototype routes so prototype URLs do not become final product routes. That default entry loads the functional sandbox; when production content arrives, switch the default content package without changing the entry. FD-WP-02 owns the implementation.
- The temporary shader preview is only a rendering experiment; it is neither the stage 1 runtime base nor the final art specification.
- The runtime references scene, anchor, character and other IDs from the existing narrative catalogue schema; this documentation set does not edit that schema, and new runtime contracts get their own review before implementation.
- Runtime models follow the repository's Blender to glTF binary convention, with asset paths and references recorded by the content package.
- Feature development precedes formal 3D level design, so development builds a testOnly functional sandbox from primitive geometry under [functional sandbox design and development](06-dev-sandbox.md). It uses the same world runtime, input, collision, interactions, loading and UI, not a separate demo-only runtime; geometry may come from a development-owned primitive builder, but gameplay code never branches on "is this the sandbox". It does not replace the production glTF asset pipeline: production assets later arrive through the same contract and a regression rerun.

## Attachment points for later directions

| Direction | Boundary kept by stage 1 | Not implemented in this version |
| --- | --- | --- |
| Simple RPG quests | Interaction activation uses a common exit; conditions and effects are extensible; progress fields can enter a versioned save; UI does not depend on a specific plot | Dialogue branches, quest state, objective types, inventory or rewards |
| Animation and video | Clock is injectable, simulation and rendering are separate, the camera has its own control entry, and characters and scenes use stable IDs | Timeline schema, playback runtime, video capture or export |
| Open Red Chamber world | Stable IDs, content package boundaries, scene lifecycle and releasable resources; accounts or servers are not assumed | Network synchronisation, multiplayer, user content, moderation or operations |

## Alternatives not adopted

- A separate app for each direction: it would duplicate scene, input, UI and art and break continuity, so it is not adopted.
- Building a generic plugin platform or general game engine first: there is no second real consumer and the complexity and verification cost are too high; defer until a real need is reviewed.
- Server-side progress saving or multiplayer in stage 1: beyond this stage's goal, so not adopted.
- Putting state in the DOM or implicit module-level globals: hard to test and prone to leaks, so not adopted.
