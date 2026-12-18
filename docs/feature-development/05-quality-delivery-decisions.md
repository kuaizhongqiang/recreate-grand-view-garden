# Quality, Delivery and Decisions

English | [中文](05-quality-delivery-decisions.zh.md)

This document sets out the quality baseline, verification methods, delivery milestones, work packages, risks and open decisions for stage 1, "roaming and simple interactions." All thresholds and arrangements are proposals for review; no dates or person-day estimates are given here.

## Quality baseline (proposal)

| ID | Proposed baseline | Verification method |
| --- | --- | --- |
| FD-NFR-01 | Supported environment: the latest two major versions of desktop Chrome and Edge on Windows with WebGL 2; the reference machine is set by FD-D03. Mobile, touch, Firefox and Safari are not promised; when no WebGL context can be created, show a clear explanation. | Run the startup and acceptance script across the target matrix; record browser, version, window and device; inspect the fallback message. |
| FD-NFR-02 | Performance and loading: reviewed at 1920×1080 on the reference machine; target 60 FPS for roaming with a floor of 30 FPS, without average FPS hiding sustained stutter; start with a 5-second initial target for time to interact and freeze budgets after M1 measurement; waiting must be visible. | Record frame time, time to interact and memory trend after scene switches; compare each version with the baseline and explain regressions. |
| FD-NFR-03 | Accessibility: the Start page, road list, menus, information, dialogue and pause surfaces are keyboard reachable and operable with visible semantic focus; colour is never the only cue; respect reduced-motion preference; stage 1 dialogue has no countdown. | Do a keyboard walkthrough: choose Roaming on the Start page, use the road list, complete dialogue, close all panels, pause and restore settings; check focus order, contrast and reduced-motion. |
| FD-NFR-04 | Reliability and data: failures are recoverable with cause and next step; corrupt or unwritable local settings do not block the session; repeated scene switches leave no residual rendering, listeners or stale input; failed loads can be retried. | Test and record missing assets, bad data, disabled or corrupt local storage and rapid repeated switches. |
| FD-NFR-05 | Privacy and security: stage 1 loads no analytics or telemetry by default, collects no personal data and has no accounts; no secrets in the client; content executes no arbitrary code. If analytics or external requests are added later, review privacy first. | Inspect network requests and storage keys; review external resources and dependency licences; confirm no new secret or third-party script. |
| FD-NFR-06 | Maintainability and verification: pure logic has unit tests, content validation has both accept and reject cases, and critical paths have repeatable browser acceptance; each new dependency states its purpose, licence and maintenance rationale. | Check test inventory and PR evidence; pass `npm test`, `npm run check` and `npm run build`; failure paths have matching tests. |

## Verification layers and evidence

| Layer | Coverage | Minimum requirement |
| --- | --- | --- |
| Unit tests | Input state, focus selection logic, pure movement and collision functions, serialization and so on | Every new pure logic has success and failure cases; reuse the existing Node test tooling. |
| Contract tests | Validation of content packages and settings structures | Every schema or validation rule has valid and rejected samples; error messages locate the file and record. |
| Browser integration acceptance | Loading and Start pages, pointer lock, WASD movement, character and object clicks, door and road list round trips, settings after refresh | Stage 1 has at least one repeatable end-to-end acceptance path; the automation tool is chosen in a work package and its dependency explained. |
| Manual acceptance and experience review | Visual readability, camera comfort, accessibility, actual frame rate | Record environment, build version, steps and results; never settle for "it looks fine." |
| Performance and resources | Frame time, loading, memory trend and resource disposal | Set an initial baseline in the functional sandbox at M1 and compare at M2; re-measure with production content; anomalies or regressions get a diagnosis and resolution. |
| Delivery build smoke | The final static build starts, loads assets and completes the entry flow at its configured deployment base path | Run the startup and loading part of the acceptance script from the actual build artifact, not just the dev server, and record the base path and result. |

## Definition of done

Work is complete only when all of the following hold:

- The requirement ID and acceptance signal are explicit and can be verified in the supported environment.
- New logic has matching automated tests, content or schema changes have accept and reject cases, and critical paths have integration acceptance.
- Applicable edges such as loading, failure, empty states, focus, keyboard and reduced motion are implemented and verified.
- Data contracts, documentation and `.i18n.yaml` records are updated together, or the change explicitly states that documentation is unaffected.
- No known defect blocks the main flow, and performance and quality baselines have no unexplained regression.
- Required local and CI checks pass on the PR, with actual commands and evidence retained.

## Milestones

| Milestone | Goal | Exit proof |
| --- | --- | --- |
| FD-M0 Planning baseline | Review the stage 1 documents, including the functional sandbox design, answer the P1 questions needed before starting, freeze the Must scope. | Review comments resolved; scope, acceptance baseline and sandbox v0 topology confirmed; open questions decided or explicitly deferred. Merging documents alone does not automatically pass M0. |
| FD-M1 Walkable vertical slice | In the development-owned functional sandbox, walk the first roaming journey: loading page → Start page (non-roaming entries unavailable) → roam the main scene → enter Xiaoxiang by both doorway and road list and click Lin Daiyu and Zijuan → after returning enter Jiamu room by road list and click an ornament → then enter Yihong by road list and return → pause and leave to the Start page. | Demonstrate the complete route in the reference environment; core logic and basic failure paths tested; first performance and loading baseline recorded. |
| FD-M2 Stage 1 complete | Finish all FD-P1 Must requirements and the quality requirements and pass acceptance in the reviewed functional sandbox; rerun the same script as a regression after production content replaces it. | Acceptance script passes; automated tests, accessibility walkthrough, performance and failure-path evidence complete; docs and contracts synced; no blocking defects. |

The three later directions have no milestones in this version. Their scope, requirements and acceptance are confirmed when separately initiated.

## Stage 1 work packages (proposal)

| ID | Work package | Main output | Depends on |
| --- | --- | --- | --- |
| FD-WP-01 | Decision closure and acceptance baseline | Close decisions needed for M0; set reference environment, first-batch example scope and the functional sandbox v0 topology and placeholder scope (see 06); confirm Must scope | None |
| FD-WP-02 | App shell and runtime skeleton | Stage 1 default application entry separate from the prototype (loads the functional sandbox); loading page, Start page and entry-button states, render loop, resizing, loading and top-level error shell | FD-WP-01 |
| FD-WP-03 | First-person input and camera | Keyboard movement, mouse view, pointer lock, input contexts, sensitivity setting hook-up | FD-WP-02 |
| FD-WP-04 | Movement, collision and boundary recovery | Walkable and blocker constraints, wall sliding, out-of-bounds recovery, matching unit tests | FD-WP-03 |
| FD-WP-05 | Content package loading and validation | Stage 1 schema, validator and loader (including fields and allowed-kind validation for functional-sandbox primitive layout descriptions), error locations and valid/invalid samples | FD-WP-01 |
| FD-WP-06 | Scene lifecycle and switching | Main-scene and courtyard/room sub-scene activation, spawn and return anchors, doorway trigger areas and road list targets, resource disposal, travel switching and loading states | FD-WP-02, FD-WP-05 |
| FD-WP-07 | Interaction runtime | Click and keyboard-focus targeting, prompts, inspect, talk and travel dispatch, one-shot doorway triggers and tests | FD-WP-03, FD-WP-05, FD-WP-06 |
| FD-WP-08 | Presentation and input contexts | Loading page, Start page and entry-button states, road list, prompt, information, dialogue, pause, help and settings surfaces; focus and keyboard operation | FD-WP-03, FD-WP-07 |
| FD-WP-09 | Local settings and recovery | Versioned settings storage, defaults and reset, corruption and unwritable handling | FD-WP-08 |
| FD-WP-10 | Acceptance and quality evidence | Run the end-to-end script in the FD-WP-12 functional sandbox; record accessibility, performance and failure-path results and produce the final acceptance report | FD-WP-01 to FD-WP-09, FD-WP-12 |
| FD-WP-11 | Static build and deployment base-path smoke | Reproducible static build artifact; relative base-path configuration; script and evidence that opens the built artifact and passes a startup smoke check | FD-WP-02, FD-WP-05, FD-WP-10 |
| FD-WP-12 | Functional sandbox design and build | Development-side primitive builder and layout data; Grand View Garden main scene plus Yihong, Xiaoxiang and Jiamu room test sub-scenes; placeholder characters, ornaments, doorways, road list, temporary placeholder records and a visible testOnly marker; alignment tests of layout against walkable areas, blockers, doorway triggers and anchors; see [functional sandbox design and development](06-dev-sandbox.md) | FD-WP-01, FD-WP-02, FD-WP-05, FD-WP-06 |

Work packages are inputs for splitting implementation issues and estimation; this version creates no child issues for them and commits to no dates.

## Risk register

| ID | Risk | Mitigation | Signal to watch |
| --- | --- | --- | --- |
| FD-R01 | Scope expands into a full RPG, animation system or open world | Execute only FD-P1 Must requirements; record new ideas as open questions and promote only after review | Later-direction implementation appears in an issue or PR; large requests lack IDs |
| FD-R02 | Mismatch among models, anchors, collision and coordinates; a door or road list target points to the wrong scene | Put the coordinate convention in the Manifest; mark blockout as temporary; review loading and cross-check doors, return anchors and road list targets in validation | Interaction points sit inside walls; prompts do not match models; a door switch lands in the wrong place; repeated magic offsets |
| FD-R03 | Assets or rendering cause stutter and slow loading | Collect a baseline at M1; budget per scene; fix hotspots before expanding content | Frame rate stays below baseline; loading or memory rises monotonically |
| FD-R04 | First-person motion discomfort or awkward input | Adjustable sensitivity, pause available, avoid forced camera shake, do a keyboard walkthrough | Experience feedback reports discomfort or pointer-lock and focus confusion |
| FD-R05 | Final models and scripts are not ready and block development | Advance first with the development-owned functional sandbox and placeholder content; decouple through contract tests and production-content replacement | Work packages wait on art or level design, or runtime hard-codes sample data |
| FD-R06 | Mistaking the prototype or shader preview for the production base, or abstracting too early | Separate the production entry; implement only boundaries stage 1 needs; review abstractions again | Changing the prototype regresses real features; unused engine systems appear |
| FD-R07 | Stuck input state, falling through bounds or residual scenes | One input context; blur cleanup; tests for repeated switching and failure paths | Movement continues after key release; old visuals or listeners remain after switching |
| FD-R08 | Corrupt local settings or unavailable storage blocks entry | Versioned envelope, defaults, reset entry and failure notices; do not promise progress saving for P1 | Front end throws storage errors; blank page after clearing browser data |
| FD-R09 | Start page placeholder entries appear available, or doors or the road list retrigger and bounce between scenes | Clearly disable or mark non-roaming buttons and test them; add a one-shot latch to doorway triggers and validate that arrival anchors sit outside trigger areas | Clicking RPG or Animation leads to a blank page; a doorway transition immediately bounces back or repeats |
| FD-R10 | The functional sandbox is mistaken for production scene design, or too much art and layout effort goes into it | Use primitive geometry only, keep the visible testOnly marker and boundary statement; never list the sandbox as a final scene and do not chase art or historical layout for it | The sandbox waits for production art or repeated effort goes into making it "look like the garden", or it is used to present final scenes |

## Closed decisions

| ID | Decision | Basis and impact |
| --- | --- | --- |
| FD-D02 | Stage 1 interactions are clicking characters for simple dialogue and objects for descriptions in courtyard/room sub-scenes, and entering or leaving scenes through doors or the road list; other interactions wait for later. | Confirmed by the user's clarification on 2026-12-18; [scope and extension boundaries](01-scope-and-boundaries.md) and FD-P1-04 to FD-P1-07 and FD-P1-12 were updated accordingly; no longer an open question. |
| FD-D06 | This plan uses the development-owned functional sandbox (primitive geometry and simple or placeholder content) as the default stage 1 running and acceptance content; when production models and level design arrive, switch the whole package to complete production content and rerun the same script as a regression. | Derived from the user's explicit requirement that feature development precedes 3D level design and needs a minimal 3D environment for actual running (2026-12-18); see FD-P1-10, FD-P1-13 and [functional sandbox design and development](06-dev-sandbox.md) for the proposal; no longer an open question. |

## Open decisions

| ID | Question | Suggested default | Needed by |
| --- | --- | --- | --- |
| FD-D01 | Which courtyard/room sub-scenes, characters and inspectable objects open in the first batch of production content? | Use the user's examples — Yihong Courtyard, Xiaoxiang Lodge (Lin Daiyu, Zijuan) and ornaments in Grandmother Jia's room — as first-batch examples; confirm the final list and counts at M0. This decision covers production content only and does not block the proposed default sandbox v0 topology in 06 | M0 |
| FD-D03 | Which browsers and reference hardware are supported? | Latest two major desktop Chrome and Edge on Windows, WebGL 2; record the reference machine at M0 | M0 |
| FD-D04 | What language is used first for UI and content? | Chinese first, with copy in replaceable positions; no full multilingual commitment yet | M0 |
| FD-D05 | Does stage 1 need music, voice or ambient audio? | Not a Must; adding audio needs scope and asset licensing and must not block the core loop | M0 |
| FD-D07 | Which local data does stage 1 save? | Settings only (at least mouse sensitivity); do not promise position, interaction progress or cross-device sync | M0 |
| FD-D08 | How are the production entry, existing UI prototype and shader preview separated? | A separate production entry; prototype and preview stay as references and their routes do not become final product routes | M1 |
| FD-D09 | Are analytics or telemetry allowed? | Disabled in stage 1; a later need gets its own privacy review | M0 |
| FD-D10 | Where and under what path is the static stage 1 output deployed? | Build a relative-path static site; decide the host by M2 | M2 |

Product definitions for later directions are not part of this round of decisions; initiate them separately when raised. After a decision is made, update this table with its basis, impact and what remains open.
