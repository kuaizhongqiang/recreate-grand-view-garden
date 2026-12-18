# Stage 1 Functional Specification and Acceptance

English | [中文](03-stage1-functional-specs.zh.md)

This document breaks stage 1, "roaming and simple interactions," into testable functional requirements. Each requirement has a stable identifier and a user-observable acceptance signal; identifiers exist only within this planning set and do not mean development is approved. Any quantities, distances or times are suggested starting points pending review.

## Conventions

- **Must** requirements are the stage 1 exit conditions; if one is unfinished, either complete it or explicitly narrow the scope through a decision record; do not silently downgrade it.
- Acceptance signals describe results that can be observed or reproduced; implementation detail and algorithms belong to work packages, and no particular module or library is a requirement.
- Requirements describe behaviour without locking the final scene list, building dimensions, character names or dialogue prose. Blockout content is only for verification.
- Later directions have no requirements in this document; they have only the boundaries in [scope and extension boundaries](01-scope-and-boundaries.md) and [functional architecture](02-architecture.md).

## Must functional requirements

| ID | Requirement | Acceptance signal |
| --- | --- | --- |
| FD-P1-01 | Enter, load and recover from failure: open the stage 1 app from the actual static build at its configured deployment base path and reach an operable scene; show visible status while loading; give a readable reason and retry on startup or required-asset failure. | A fresh session reaches an operable view from the final static build, not just the development server; simulating a missing required asset shows a clear error with retry; the normal path has no unhandled page exception. |
| FD-P1-02 | First-person movement and view: keyboard moves forward, backward and sideways; mouse controls view; pitch is limited without flipping; releasing keys, losing focus or losing pointer lock stops movement. | In the test scene, walk from the spawn point to the inspect and talk targets; movement stops after key release; pitch never flips; window blur leaves no residual movement. |
| FD-P1-03 | Collision, boundary and recovery: movement respects walkable areas and blockers defined by content; sliding along walls works; going out of bounds or falling returns to the last valid position. | Walking straight into a wall stops, diagonal movement slides along it; closed blockers and the outer boundary cannot be crossed; an out-of-bounds trigger returns to a valid position rather than infinite falling. |
| FD-P1-04 | Interaction focus and prompt: select only one focus by view, distance and occlusion, and show a prompt matching the action when reachable; hidden when unreachable. | Looking at a reachable target shows focus feedback and a prompt; looking away, moving out of range or being occluded hides it; at most one prompt exists, and the activated target matches the prompt. |
| FD-P1-05 | Inspect interaction: activating an inspect focus opens an information panel from content (name, description and so on); opening stops roaming input, closing restores the previous position and context. | It opens, reads and closes by keyboard and pointer; position and view do not jump after closing and movement resumes; no undefined state change occurs. |
| FD-P1-06 | Dialogue interaction: activating a talk focus opens a dialogue surface that shows the speaker and text in content order and can be advanced and ended or closed; conditional branches and quest effects are not required in this stage. | Dialogue can be completed or closed with the keyboard; movement cannot occur at the same time; after ending, the previous input context returns; reopening behaves consistently. |
| FD-P1-07 | Scene switching: a travel interaction or equivalent entry switches between at least two scenes; during the switch enter the loading context, stop movement and interaction and release pointer lock, and show a loading state; on success release old scene resources and arrive at the target spawn point defined by content; on failure keep a readable error with retry or return. | In the test content package, switch once and return; movement and interaction do not respond during the switch and no half-loaded scene becomes active; the old scene no longer renders or receives input; repeated switching does not stack listeners or leak noticeably; failure allows retry or return. |
| FD-P1-08 | Input contexts and UI flow: world, UI, paused and loading contexts exclude one another; opening information, dialogue or pause stops movement and releases pointer lock, Escape closes by layer, and closing restores focus and movement correctly. | Opening any of the three surfaces or entering the loading context stops movement; Escape closes the topmost first; closing does not trigger a hidden control below, leave stuck keys or leave invisible focus. |
| FD-P1-09 | Pause, help and basic settings: provide pause and resume, control help, mouse sensitivity adjustment and restore defaults; save settings locally and keep them after refresh. | Pause resumes and restores input; help lists the actual controls; settings persist after reload, restoring defaults resets them; clearing or corrupting local data recovers safely. |
| FD-P1-10 | Content-driven blockout acceptance package: spawn point, walkable area, collision, interaction bindings, prompts, information and dialogue come from data; provide a clearly marked blockout package containing a route from spawn to at least one inspect point and one talk point, plus a scene switch. | The script below completes the whole route; changing a conforming data entry changes one interaction target without changing runtime code; invalid references are rejected with the record identified. |
| FD-P1-11 | Exit and re-enter: choosing to end the visit from the pause surface stops updates, releases pointer lock and scene runtime resources, and shows an entry surface that can be re-entered; re-entry starts a clean session. | Pause can exit to the entry surface; after exit there is no background update or residual input; entering again starts from the defined initial state without old dialogue, old scene or duplicate listeners. |

## Reference acceptance script

The following script is for end-to-end stage 1 acceptance. It does not represent final scenes or points; the blockout content package supplies the concrete content.

1. Open the final static build at its configured base path in a fresh browser session: show loading feedback, then reach an operable first-person view with control guidance.
2. Walk with keyboard and mouse from spawn to the first inspect target: aiming shows one prompt and activation opens the information panel; closing resumes movement.
3. Reach the first dialogue target: open dialogue, show speaker and text from content, then complete or close it and restore the previous context.
4. Use a travel interaction to enter another scene and return: both switches give loading feedback, movement and interaction do not respond during them, and afterwards no old scene or reused input remains.
5. Open pause and help, adjust mouse sensitivity and refresh the page: the setting remains; restoring defaults resets it. Then end the visit from pause: return to the entry surface with no residual input and re-enter into the clean initial state. Finally check focus loss and closing order.
6. In a separate failure-path check, simulate a missing required asset or content validation failure: show a readable error with retry or return, not a blank page.

## Interaction with quality requirements

- Acceptance of every Must also satisfies the NFR requirements and definition of done in [quality, delivery and decisions](05-quality-delivery-decisions.md).
- If performance, accessibility, compatibility or a failure path breaks acceptance of any requirement above, the work is not done even if the feature "clicks."
- Once stage 1 requirements are stable, adding or materially changing scope needs new or amended numbered items and review; recorded meaning must not change quietly.

## Changing scope

- Cancelling, downgrading or deferring any Must needs an explicit decision that records the reason and impact.
- This version assigns no identifiers to later directions; they gain requirements only through separate future planning.
