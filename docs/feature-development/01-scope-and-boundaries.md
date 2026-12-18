# Functional Scope and Extension Boundaries

English | [中文](01-scope-and-boundaries.zh.md)

This document defines the responsibilities, delivery scope and non-goals of feature development in stage 1, "roaming and simple interactions." It also records the minimum extension boundaries needed by other directions. This revision updates the scope for the first roaming journey the user confirmed. Detailed requirements and acceptance are in the [stage 1 functional specification](03-stage1-functional-specs.md).

## Goal and product assumptions

The stage 1 user outcome: open the app to a loading page, choose Roaming on the Start page and enter the Grand View Garden main scene; enter a courtyard or room sub-scene by walking into a door or clicking the road list; click characters for simple dialogue and objects for descriptions; walk into a door to return to the main scene; pause and end the visit back to the Start page. Loading and failure both give clear feedback.

Current assumptions, not yet validated by user research: the Start page should make the Roaming entry clear; interaction prompts must be understandable and must not interrupt roaming; mistakes or load failures must be recoverable. These assumptions guide priority and are not established user conclusions.

## Confirmed first roaming journey

1. After entering the app, show the loading page first.
2. When loading finishes, show the Start page with multiple entry buttons such as Roaming, RPG and Animation; only Roaming is usable now, and the other buttons are clearly disabled or state that they are not yet available.
3. Clicking Roaming enters the Grand View Garden main scene (the "big map"), where WASD moves the player.
4. In the main scene, walking into a doorway trigger area ("door collision") enters a courtyard sub-scene such as Yihong Courtyard or Xiaoxiang Lodge.
5. The roaming UI has a road list; clicking an entry enters the matching courtyard or interior sub-scene directly.
6. In a courtyard/room sub-scene (the "small map"), WASD movement works and clicking a character opens dialogue; dialogue can be simple for now and does not wait for the final script.
7. A sub-scene can contain multiple characters, for example Lin Daiyu and Zijuan in Xiaoxiang Lodge.
8. Walking into a doorway trigger area ("door collision") in a sub-scene returns to the Grand View Garden main scene.
9. Each sub-scene can contain clickable objects, for example ornaments in Grandmother Jia's room; clicking them shows a description.

The user's "big map" and "small map" are recorded in this set as the "Grand View Garden main scene" and "courtyard/room sub-scene"; "small map" is not the HUD mini-map. Example names describe the target experience; the complete first-batch list and counts are still to be confirmed in FD-D01.

## Development 3D environment (functional sandbox)

The user has confirmed that feature development precedes 3D level design. Stage 1 scope therefore includes a **functional sandbox** that feature development designs and builds itself: using the least primitive geometry and placeholder content, before production models and level design, it lets the Start page, roaming, doorway and road-list travel, character dialogue and object descriptions actually run and pass acceptance. The detailed design, minimum scenes, development approach and limits are in [functional sandbox design and development](06-dev-sandbox.md).

- The functional sandbox is a feature-development deliverable; it waits for no Blender work, production model or level design, and uses the same world runtime and content contracts as production content.
- It is a testOnly verification asset: visibly marked in the UI, with records kept in BlockoutFixtureSet, never entering the formal narrative catalogue and never representing the final scene list, dimensions or art.
- When production models, scenes and reviewed text are complete, switch the whole package to a complete production content package under the same contract (never mixing it with testOnly records) and rerun the same acceptance script; the functional sandbox remains a separate regression fixture.

## What feature development owns

| Area | What stage 1 must cover |
| --- | --- |
| Entry and Start page | Show the loading page and then the Start page with multiple entries such as Roaming, RPG and Animation; only Roaming is enterable and the other entries are clearly unavailable or not yet available; ending a visit returns to the Start page |
| Scene and content loading | Read validated content packages and scene data, load 3D assets, manage switching, returns and disposal between the Grand View Garden main scene and courtyard/room sub-scenes; provide loading states, error messages and retry |
| First-person roaming | WASD movement and mouse view in the main scene and sub-scenes; collision inside walkable areas, sliding along walls, recovery from going out of bounds; stop moving when keys are released or focus is lost |
| Functional sandbox | A runnable 3D verification environment built by feature development with primitive geometry and placeholder content (Grand View Garden main scene plus example courtyard/room sub-scenes); covers every capability in this table and is clearly marked testOnly; see the [design document](06-dev-sandbox.md) |
| Simple interactions | In courtyard/room sub-scenes, target characters and objects with a mouse click or keyboard focus; clicking a character opens simple dialogue and clicking an object shows a description; enter and leave main and sub-scenes through doors or road list clicks |
| Interface and input | Loading page, Start page button states, road list, interaction prompt, information panel, dialogue panel, pause and help; only one input context at a time; keyboard-operable UI with visible focus |
| Basic settings and local state | Adjust mouse sensitivity, pause and resume, restore defaults; settings stay in the browser locally; provide a reset or restore entry |
| Quality and verification | Repeatable automated tests and manual acceptance; target environment and performance baseline; readable feedback for no WebGL, missing assets, corrupted local settings and other failure paths |

## Boundaries of stage 1

**In scope:**

- Loading page → Start page (multiple entries such as Roaming, RPG and Animation; only Roaming is usable now) → Grand View Garden main scene; enter courtyard/room sub-scenes through doorway trigger areas or the road list and return through doors, forming a repeatable roaming loop.
- The Grand View Garden main scene and the three example courtyard/room sub-scenes defined in 06 (Yihong, Xiaoxiang and Jiamu room); the main scene and sub-scenes all support first-person walking with WASD, view rotation and basic collision; seamless large maps or complex terrain systems are not required.
- In a courtyard/room sub-scene, clicking a character opens simple or placeholder dialogue (one sub-scene may contain multiple interactable characters), and clicking an object shows a description; no waiting for the final script, no conditional branches or quest effects.
- Doorway trigger areas and road list entries share one validatable travel boundary; action types stay bounded and extensible, without requiring a general scripting language.
- Feature development precedes formal 3D level design: feature development designs, builds and maintains the functional sandbox (see [design and development](06-dev-sandbox.md)) and runs the whole journey on primitive geometry and placeholder content; Yihong Courtyard, Xiaoxiang Lodge, Lin Daiyu, Zijuan and the ornaments in Grandmother Jia's room are first-batch examples, not a final complete list or art specification.
- The functional sandbox, blockout and temporary sample content must be visibly marked testOnly; they never enter the formal narrative catalogue and never impersonate production scenes or literature conclusions.

**Outside stage 1 (unless separately reviewed):**

- Combat, character progression, equipment, economy, crafting, quest journals and achievements; complex dialogue with conditional branches and quest progression.
- Shot sequences, cutscenes, acting drivers, video capture and export.
- Multiplayer, accounts, cloud saves, leaderboards, communities, user-generated content, content moderation and other online capabilities.
- Crowds and autonomous NPC behaviour, complex physics, climbing, swimming, jumping, vehicles and other means of movement.
- Final art and rendering direction, literature review conclusions, complete script prose and the final content list; stage 1 uses the functional sandbox, simple dialogue and placeholder content to verify the flow.
- Mobile and touch-first adaptation, a native Windows shell, full accessibility certification; these need separate decisions and acceptance. Stage 1 still implements the basic accessibility in the quality document.
- User analytics or telemetry; if later needed, decide separately and review privacy.

## Extension boundaries for later directions

| Later direction | Boundary left by stage 1 only | Not done in this version |
| --- | --- | --- |
| Simple RPG quests | Stage 1 interaction actions already share one dispatch exit; validated conditions and effects and mutable progress in versioned persistent data may be added later; UI is not hard-wired to one plot | No dialogue branches, quest state machine, objective types or item system are defined |
| Animation and video | Time-dependent systems receive an injected clock; rendering and simulation are separate so a later layer can take over the camera; characters, locations and shot targets use stable IDs | No timeline data, playback runtime, capture approach or output specification is defined |
| Open Red Chamber world | Stable IDs, versioned content packages, clear scene lifecycle and resource disposal; accounts and networking are not assumed by default | No network synchronisation, multiplayer, user creation or open-world boundary is discussed |

These "extension spaces" keep boundaries clean; they do not promise that those capabilities exist or are scheduled. Before any later direction starts, it needs its own requirements and architecture review; the data contracts may then change, with migration impact stated.

## Adjacent workstreams and handoffs

| Workstream | What it delivers to feature development | What feature development delivers from it | What feature development does not decide |
| --- | --- | --- | --- |
| 0 Literature review | Sourced stable IDs for Location, Character, Event, Scene and related records, with reviewed display names | Reference and validate those IDs at runtime without copying or rewriting source facts | Which chapters, characters and locations enter the first version; whether a literary interpretation is right |
| 1 3D modelling and level design | Production glTF binary models, production scene layout, walkable and collision information, anchors | Loading and display, movement and collision, interaction binding, scene lifecycle | Shapes, materials, dimensions and the final scene list of production scenes; the functional sandbox's primitive dimensions, layout, materials and anchors are decided by feature development under 06 and marked testOnly |
| 3 Scriptwriting (RPG and video) | Reviewed dialogue text and later script content | The interface and flow for simple dialogue in stage 1; data-driven content later by contract | Story quality, plot choices and shot art |

The functional sandbox still needs minimum placeholder records such as Scene, Anchor and Character. Feature development drafts them under the content contract inside a separate BlockoutFixtureSet carried by that verification package, using the narrative-schema entity shapes and ID format and clearly marked testOnly or blockout. Only the same verification package may reference them; they are used only for testing, do not enter the formal narrative catalogue and do not represent literature review conclusions. Production records still come from the source workstreams above.

Feature development precedes 3D level design, so it does not wait for modelling or level design: it builds the functional sandbox under this document and [functional sandbox design and development](06-dev-sandbox.md) first and completes stage 1 functional acceptance on it. When production models, scenes and reviewed text are complete, switch the whole package to complete production content and rerun the regression; never mix testOnly and production records in one package.

## Overall proof that stage 1 is complete

- In the confirmed reference environment, using the development-owned functional sandbox, the acceptance script can be completed from the loading page and Start page into the main scene and a courtyard/room sub-scene, then back, ending the visit and re-entering; every stage 1 Must requirement and quality baseline has evidence.
- The functional sandbox and later blockout packages use the same content contract; swapping in another conforming content package, including later production assets, does not require runtime code changes.
- No later-direction features are implemented; extension boundaries and open decisions are recorded and proposals are not presented as approved scope.
