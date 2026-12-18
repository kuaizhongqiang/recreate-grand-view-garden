# Functional Scope and Extension Boundaries

English | [中文](01-scope-and-boundaries.zh.md)

This document defines the responsibilities, delivery scope and non-goals of feature development in stage 1, "roaming and simple interactions." It also records the minimum extension boundaries needed by other directions. Detailed requirements and acceptance are in the [stage 1 functional specification](03-stage1-functional-specs.md).

## Goal and product assumptions

The stage 1 user outcome: enter a loadable 3D Grand View Garden scene, walk, turn the view, observe the surroundings, approach an interactable object to get a prompt, complete an inspection or a simple conversation, then pause and leave; loading and failure both give clear feedback.

Current assumptions, not yet validated by user research: a visitor first wants to "walk into the garden," not to be shown a pile of menus; interaction prompts must be understandable and must not interrupt roaming; mistakes or load failures must be recoverable. These assumptions guide priority and are not established user conclusions.

## What feature development owns

| Area | What stage 1 must cover |
| --- | --- |
| Scene and content loading | Read a validated content package and scene data, load 3D assets, manage scene switching and disposal; provide loading states, error messages and retry |
| First-person roaming | Keyboard movement and mouse view; collision inside walkable areas, sliding along walls, recovery from going out of bounds; stop moving when keys are released or focus is lost |
| Simple interactions | Select one interaction focus by view and distance and show a prompt; inspect objects, advance simple dialogue and switch between scenes |
| Interface and input | Interaction prompt, information panel, dialogue panel, pause and help; only one input context at a time; keyboard-operable UI with visible focus |
| Basic settings and local state | Adjust mouse sensitivity, pause and resume, restore defaults; settings stay in the browser locally; provide a reset or restore entry |
| Quality and verification | Repeatable automated tests and manual acceptance; target environment and performance baseline; readable feedback for no WebGL, missing assets, corrupted local settings and other failure paths |

## Boundaries of stage 1

**In scope:**

- One scene that can load by itself, plus basic switching and resource cleanup between at least two scenes; express spawn points, interaction bindings and walkable areas in a content package.
- First-person walking, turning the view and basic collision; seamless large maps or complex terrain systems are not required.
- A small set of interaction actions represented by inspect, simple dialogue and scene switching; action types stay bounded, validatable and extensible, without requiring a general scripting language.
- Blockout scenes and sample content made to verify the features; they must be clearly marked as test-only and never treated as a settled location list or art specification.

**Outside stage 1 (unless separately reviewed):**

- Combat, character progression, equipment, economy, crafting, quest journals and achievements; complex dialogue with conditional branches and quest progression.
- Shot sequences, cutscenes, acting drivers, video capture and export.
- Multiplayer, accounts, cloud saves, leaderboards, communities, user-generated content, content moderation and other online capabilities.
- Crowds and autonomous NPC behaviour, complex physics, climbing, swimming, jumping, vehicles and other means of movement.
- Final scene and character content, final art and rendering direction, literature review conclusions, complete script prose.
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
| 1 3D modelling and level design | glTF binary models, scene layout, walkable and collision information, anchors | Loading and display, movement and collision, interaction binding, scene lifecycle | Shapes, materials, dimensions and the final scene list |
| 3 Scriptwriting (RPG and video) | Reviewed dialogue text and later script content | The interface and flow for simple dialogue in stage 1; data-driven content later by contract | Story quality, plot choices and shot art |

Stage 1 blockout still needs minimum placeholder records such as Scene, Anchor and Character. Feature development drafts them under the content contract inside a separate BlockoutFixtureSet carried by that blockout package, using the narrative-schema entity shapes and ID format and clearly marked testOnly or blockout. Only the same blockout package may reference them; they are used only for testing, do not enter the formal narrative catalogue and do not represent literature review conclusions. Production records still come from the source workstreams above.

## Overall proof that stage 1 is complete

- In the confirmed reference environment, the acceptance script can be completed from opening the page through ending the visit and re-entering; every stage 1 Must requirement and quality baseline has evidence.
- A blockout content package proves the core loop; swapping in another conforming content package does not require runtime code changes.
- No later-direction features are implemented; extension boundaries and open decisions are recorded and proposals are not presented as approved scope.
