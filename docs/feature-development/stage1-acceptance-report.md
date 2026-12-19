# Stage 1 Acceptance Report: Functional Verification Environment

English | [中文](stage1-acceptance-report.zh.md)

> Conclusion: Software acceptance for FD-M1 and FD-M2 passes on the `testOnly` functional verification environment. FD-P1-01 through FD-P1-13 and FD-NFR-01 through FD-NFR-06 all have reproducible evidence, with no known blocking defect. Formal art, production scenes, the final script, and Stages 2–4 have not been delivered. The formal-content switch regression was not executed; its trigger is recorded below. A machine-readable summary of the samples is in [stage1-evidence.json](stage1-evidence.json).

## Environment and verified build

| Item | Record |
| --- | --- |
| Acceptance date | 2026-12-19 |
| Verified implementation commit | `9c1c0f7adfce3f1e2e899ea5830d2396835cb2ed` |
| Operating system | Microsoft Windows 10 Pro, version 10.0.19045, 64-bit |
| Processor and memory | 12th Gen Intel Core i5-12490F (6 cores, 12 threads), 63.84 GiB memory |
| Graphics device | NVIDIA GeForce RTX 3060, driver 32.0.16.1062; WebGL 2 uses the hardware GPU through ANGLE D3D11 |
| Browsers | Microsoft Edge 159.0.4402.55; Google Chrome 159.0.8154.58 (new headless mode, Chromium engine) |
| Viewport | Acceptance and performance baseline: 1920×1080, devicePixelRatio 1; accessibility and layout also tested 1280×720, 1440×900, 1920×1080 |
| Runtime | Node.js v24.14.0; `package.json` requires `>=22.12.0` |
| Static output | `npm run build` emits 23 files, 3,659,885 bytes; core scripts `assets/index-DbR46b1b.js`, `assets/main-DYGwMjbC.js`, `assets/three.module-B_TAHMv6.js` |
| Content version | `contentVersion 0.1.0` of `world-dev-sandbox`, 4 scenes, all `testOnly` placeholder content |

## Entry points and boundaries

- The default entry opens the Stage 1 first-person functional verification environment: loading → Start → Grand View Garden main scene → Xiaoxiang Lodge, Grandmother Jia's room, and Yihong Courtyard sub-scenes. The Start page and persistent HUD both show `功能验证环境 · 非正式内容`; the `RPG` and `动画` buttons are native disabled buttons with visible 尚未开放 text.
- `?preview=mockup#/start` retains the original UI mockup, and `?preview=shader` retains the provisional shader preview; both are separate from the default entry. The static build uses relative `base: './'`, and the content loader resolves against `document.baseURI`; root hosting and the `/garden/` subpath were both tested.
- Content, input, collision, interaction, UI, and scene switching are driven by general modules in `src/stage1/` and `public/content/dev-sandbox/world.json`; gameplay and presentation code does not hard-code sandbox character, room, or dialogue IDs. The [functional specification](03-stage1-functional-specs.md), [data contracts](04-content-contracts.md), [quality baseline](05-quality-delivery-decisions.md), and [sandbox design](06-dev-sandbox.md) are the basis of this acceptance.

## Requirement coverage

| Requirement | Result | Implementation and verification evidence |
| --- | --- | --- |
| FD-P1-01 Entry, loading, and recovery | Pass | `static-smoke` verifies loading → Start → main on the default entry and `/garden/`; `stage1-e2e` verifies the loading state; `stage1-reliability` verifies missing content, retry, and return. |
| FD-P1-02 First-person movement and view | Pass | `stage1-input.test.mjs` covers WASD, pitch clamping, sensitivity, and blur cleanup; `stage1-e2e` exercises W movement, pointer-lock mouse look, and live 1.75× sensitivity; `stage1-reliability` verifies blur, hidden tab, and lock loss. |
| FD-P1-03 Collision, boundaries, and recovery | Pass | `stage1-world.test.mjs` covers direct wall hits, wall sliding, corners, boundaries, large-delta anti-tunnelling, out-of-bounds/invalid-pose recovery, and circle blockers; every bound anchor and door is standable. |
| FD-P1-04 Sub-scene interaction targeting and prompt | Pass | `stage1-world.test.mjs` covers distance, 70° facing, occlusion, single focus, and support objects; `stage1-e2e` and `stage1-accessibility` exercise visible prompts and keyboard activation for characters and props. |
| FD-P1-05 Prop inspection | Pass | `stage1-e2e` exercises the Jiamu vase showing its data-driven title and placeholder description, movement lock while open, and Escape close with recovery; `stage1-accessibility` verifies keyboard close and focus returning to the prompt. |
| FD-P1-06 Character dialogue | Pass | `stage1-e2e` exercises Lin Daiyu and Zijuan with their own names, distinct placeholder lines, line advancement/completion, and movement lock; `stage1-accessibility` completes the three-line dialogue by keyboard and verifies focus restoration. |
| FD-P1-07 Scene travel | Pass | `stage1-e2e` exercises bump-door entry to Xiaoxiang and return, road-list entry to the same sub-scene, and round trips through all three sub-scenes without immediate retrigger; `stage1-reliability` exercises a retryable travel failure and rapid repeated switching that starts only once. |
| FD-P1-08 Input contexts and UI layering | Pass | `stage1-input.test.mjs` covers exclusive contexts and stack behavior; `stage1-e2e` covers pause, help, and Escape ordering; `stage1-accessibility` covers modal Tab cycling, inert background, focus restoration, and resumed movement. |
| FD-P1-09 Pause, help, and settings | Pass | `stage1-e2e` exercises help key mappings, sensitivity 1.75 persisting across refresh, restore default, and live pointer-look scaling; `stage1-settings.test.mjs` has 46 settings cases; `stage1-reliability` covers corrupt, unknown-version, and unwritable storage. |
| FD-P1-10 Data-driven verification package | Pass | `stage1-content.test.mjs` has 27 valid/rejection cases and passes the real `world.json`; 4 scenes, 10 interactions (6 travel, 2 talk, 2 inspect), and 3 road-list entries all come from data; integration tests forbid hard-coded sandbox IDs in runtime code. |
| FD-P1-11 Exit and re-entry | Pass | `stage1-e2e` exercises ending the journey back to Start and re-entering a clean main scene with buildCount=disposeCount+1; `stage1-reliability` completes 3 UI exit/re-entry loops and confirms no rebuild while idle. |
| FD-P1-12 Entry and Start page | Pass | `stage1-e2e` and `static-smoke` verify Roaming enabled, RPG/Animation natively disabled with visible unavailable status, loading into the main scene, and clean re-entry after exit; both preview entries still load. |
| FD-P1-13 Functional verification environment | Pass | `stage1-world.test.mjs` alignment tests cover geometry, collision, doors, anchors, and interactions; `world.json`, UI labels, screenshots, and integration tests confirm all placeholder content is `testOnly` with no external models, textures, fonts, or audio; the shipped product has no third-party scripts. |
| FD-NFR-01 Supported environment | Pass (tested scope) | Edge 159 and Chrome 159 both pass all automation on Windows with hardware WebGL 2; with WebGL disabled, both browsers show a readable error and retry. Firefox, Safari, mobile, and touch are not promised. |
| FD-NFR-02 Performance and loading | Pass | Both browsers pass 30/30 performance assertions; at 1920×1080 main-scene roaming averages about 60 FPS, p95 is 16.8 ms, and there are no sampled frames over 33 ms; median first-operable time is 69/77 ms, median time to main is 274.7/282.5 ms; resource counts stay stable over 20 trips. |
| FD-NFR-03 Accessibility | Pass (baseline scope) | Both browsers pass 10 scenarios, 36 keyboard/semantic/motion/layout steps; 7 UI states at 1280×720, 1440×900, and 1920×1080 have no horizontal overflow or out-of-viewport key controls; reduced motion is respected. This is not full WCAG certification. |
| FD-NFR-04 Reliability and data | Pass | Both browsers pass 8 reliability scenarios, 25 steps: missing content, travel failure retry, rapid repeated switching, blur/hide/lock loss, corrupt/unknown/unwritable settings, WebGL unavailable, and memory/resource loops. |
| FD-NFR-05 Privacy and security | Pass | `static-smoke` and reliability scenarios confirm all requests are same-origin local static resources with no telemetry/CDN; integration tests forbid external URLs, dynamic execution, and extra storage APIs; Stage 1 persists only `gvg.stage1.settings`. |
| FD-NFR-06 Maintainability and verification | Pass | `npm test` passes 225/225; `npm run check` and `npm run build` pass; all 5 browser suites pass on Edge and Chrome; the only new dependency is dev-only `playwright-core`, whose license and rationale are below. |

## Reference acceptance script results

| Step | Result | Evidence summary |
| --- | --- | --- |
| 1 Loading and Start entries | Pass | `stage1-e2e` and `static-smoke`: loading is visible, Start shows the label and three entries, and RPG/Animation are disabled. |
| 2 Main-scene WASD, collision, and bump travel | Pass | `stage1-e2e`: holding W from spawn actually enters the Xiaoxiang doorway trigger; pointer-locked mouse look changes the view. |
| 3 Xiaoxiang loading and walking | Pass | `stage1-e2e`: loading is shown during the switch, movement/interaction are ignored, and the player can move after arrival. |
| 4 Lin Daiyu and Zijuan dialogue | Pass | `stage1-e2e`: each has their own name and independent three-line placeholder dialogue; position does not change while open; keyboard completion/close and focus restoration are also covered by a11y. |
| 5 Bump-door return to main | Pass | `stage1-e2e`: holding S enters the return door; waiting at the return anchor does not retrigger it. |
| 6 Road-list entries and Xiaoxiang again | Pass | `stage1-e2e`: the three labels are correct; the road list enters the same sub-scene again and returns. |
| 7 Grandmother Jia's room and Yihong | Pass | `stage1-e2e`: the vase placeholder shows its data-driven description, closing restores movement, and Yihong can be walked and exited. |
| 8 Pause, help, sensitivity, exit/re-entry, blur and hierarchy | Pass | `stage1-e2e`: pause/help/settings, sensitivity 1.75 surviving refresh, live mouse scaling, restore default, exit to Start, and clean re-entry; `stage1-reliability`: blur/visibility/pointer-lock and Escape hierarchy. |
| 9 Required-resource failure recovery | Pass | `stage1-reliability`: blocked/missing/bad content shows a readable alert and can retry or return to Start; disabled WebGL shows a readable error; failed travel can retry. |

## Automated results

| Check | Command | Actual result |
| --- | --- | --- |
| Node unit, contract, and repository tests | `npm test` | 225 passed, 0 failed |
| Types, bilingual docs, repository policy | `npm run check` | Passed; 21 bilingual pairs consistent; repository policy passed |
| Production build | `npm run build` | Passed; 23 dist files |
| Browser end-to-end acceptance | `npm run test:e2e -- --browser=edge` and Chrome | Edge 24/24 steps, Chrome 24/24 steps; no console errors, page errors, or failed requests |
| Failure paths and resource reliability | `npm run test:reliability -- --browser=edge` and Chrome | Both browsers: 8/8 scenarios, 25/25 steps |
| Keyboard and baseline accessibility | `npm run test:a11y -- --browser=edge` and Chrome | Both browsers: 10/10 scenarios, 36/36 steps; all 3 layouts pass |
| Root and subpath static smoke | `npm run test:smoke -- --browser=edge` and Chrome | Both browsers: 29/29 steps; both `/` and `/garden/` pass |
| Performance and memory baseline | `npm run test:perf -- --browser=edge` and Chrome | Both browsers: 30/30 assertions pass |
| Intentional-failure negative control | `GVG_E2E_NEGATIVE=1 node scripts/e2e/stage1-e2e.mjs --browser=edge` | Exit code 1; reports `AssertionError` and the negative-control step at `stage1-e2e.mjs:159` |

## Performance and loading baseline

Three fresh browser contexts, shown as minimum / median / maximum in milliseconds:

| Metric | Edge 159 | Chrome 159 |
| --- | --- | --- |
| firstOperableMs (Start operable) | 68.2 / 69.0 / 69.2 | 70.5 / 77.0 / 80.4 |
| firstRoamMs (after clicking Roaming) | 271.1 / 274.7 / 285.1 | 275.3 / 282.5 / 286.7 |
| Actual goto → Start | 98.99 / 98.99 / 100.34 | 99.75 / 105.97 / 111.79 |
| Actual click → roaming | 192.81 / 195.63 / 211.18 | 189.24 / 199.3 / 202.62 |
| Actual end-to-end goto → roaming | 291.8 / 295.97 / 310.17 | 299.05 / 301.03 / 308.6 |

Main scene at 1920×1080 while holding W for about 4 seconds (sampled after a 500 ms settle):

| Metric | Edge 159 | Chrome 159 |
| --- | --- | --- |
| Sampled frames (delta) | 244 | 243 |
| Average frame time / average FPS | 16.6669 ms / 59.999 | 16.6672 ms / 59.998 |
| p95 frame time / p95 FPS | 16.8 ms / 59.524 | 16.8 ms / 59.524 |
| Maximum frame time / worst-frame FPS | 16.8 ms / 59.524 | 16.9 ms / 59.172 |
| Frames over 33 ms | 0 | 0 |

The 60 FPS target passes within two-decimal measurement precision; Chrome's exact 1000/60 boundary flag is false because rAF timer quantization leaves a 0.0005 ms difference, and that raw field is not hidden. The minimum acceptable 30 FPS floor passes comfortably in both browsers. Actual road-list click-to-roam wall time for Xiaoxiang: Edge 195.19 ms first, 288.65 ms after warm-up, 149.92 ms debug return; Chrome 183.69 ms, 284.28 ms, 143.11 ms respectively.

Resource trend over 20 main↔Xiaoxiang round trips, with two rAF waits after each arrival and GC before sampling:

| Metric | Edge 159 | Chrome 159 |
| --- | --- | --- |
| `renderer.info.memory` geometries / textures | Constant 17 / 0 | Constant 17 / 0 |
| Built / disposed counts (cycles 0,1,5,10,15,20) | build [1,3,11,21,31,41]; dispose [0,2,10,20,30,40] | Same |
| DOM nodes / JS event listeners | 43→43 / 44→44 | 43→43 / 44→44 |
| CDP nodes | 94→91 | 94→91 |
| Post-GC JS heap | 4,210,520→4,661,700 bytes (+451,180, +10.72%) | 4,144,880→4,876,216 bytes (+731,336, +17.64%) |

Resource and listener counts do not accumulate; the small upward post-GC heap trend is recorded as a longer-session watch item. There is no evidence of geometry, texture, DOM, or listener leakage over the 20 trips.

## Accessibility, failure paths, and privacy

### Keyboard walkthrough and layout

- Both browsers pass 10 scenarios, 36 steps: Start autofocus and Tab/Shift+Tab skipping disabled entries, Enter to roam, fully keyboard-operated pause/help/settings, and key help matching the input layer.
- The settings slider adjusts with arrow keys and updates its displayed value; restore default and close are keyboard-operable; Escape closes settings then pause and returns focus/movement correctly.
- When dialogue or item info is open, focus enters the modal, the background is `inert`, and Tab cycles only inside the modal; Escape or dialogue completion returns focus to the recreated prompt with a visible outline; there is no countdown.
- Semantic checks cover loading `role=status`, error `role=alert`, dialog `aria-modal` and title, slider label/`aria-valuetext`/`aria-describedby`, and accessible names for the road list and buttons.
- Under `prefers-reduced-motion: reduce`, animations and transitions are disabled; Start, main HUD/road list, pause, settings, help, dialogue, and info at 1280×720, 1440×900, and 1920×1080 have no horizontal scroll, all key controls stay within the viewport, and panels require no internal scroll.

### Failure paths and resource release

| Category | Result and evidence |
| --- | --- |
| Missing/unreadable content | Blocking `world.json` shows `role=alert` with a readable cause, retry, and return to Start; after unblocking, retry reaches Start and can enter main; return to Start from the error page and a later roam also recover. |
| Travel failure and retry | One injected build failure enters the error screen, unloads the old scene, leaves the scene ID empty and renderer geometries at 0; retry enters Yihong and returns to main. |
| Rapid repeated switching | Three concurrent travel calls return true only once; repeated road-list clicks build once with consistent state. |
| Blur, hidden tab, pointer-lock loss | While holding W, window blur or hidden visibility stops position and clears held keys, and a fresh press moves again; programmatic pointer-lock exit opens pause, and Escape returns to world. |
| Storage anomalies | Corrupt JSON, unknown schemaVersion, and throwing Storage methods all continue with default sensitivity and a readable notice; corrupt records are repaired when possible; session adjustments still work when writes fail; restore default returns to 1. |
| WebGL unavailable | Both browsers with WebGL disabled show a readable alert containing 渲染器 and a WebGL context message; retry remains a readable error without unhandled page exceptions. |
| Out-of-bounds, collision, and large deltas | `stage1-world.test.mjs` verifies recovery from out-of-bounds/invalid poses, anti-tunnelling, wall sliding, and no-input drift; build/dispose and resource counts for 20 round trips are in the table above. |
| Privacy and network | Normal-page requests are all same-origin GETs for local static resources and content JSON, with no third party, WebSocket, telemetry, cookies, or extra localStorage keys; integration tests scan source and forbid external URLs, dynamic execution, and extra storage APIs. |

The only new dependency is the dev dependency `playwright-core@1.66.1` (Apache-2.0, maintained by the Microsoft Playwright project, about 14 MB unpacked; absent from runtime and production bundles), used to drive installed Chrome/Edge without downloading a browser or collecting telemetry; `npm audit` reported 0 known vulnerabilities at install time. Runtime dependencies remain only `three` and `lucide`.

## Known limits and follow-up triggers

- Formal-content switch regression: **not executed**. Trigger: a reviewed complete formal package of models, scenes, anchors, and text becomes ready. At that point, per the [sandbox design](06-dev-sandbox.md), replace the `testOnly` package wholesale with the formal package and rerun the same acceptance script without mixing sources or changing runtime code; owner is to be determined. This trigger does not block software acceptance of the functional verification environment in this report, and it does not mean formal art or script is ready.
- Performance numbers describe only the functional verification environment in this report's hardware/software setup, not a production large-world performance promise; software WebGL is not part of the performance baseline (`stage1-perf` refuses to run with `GVG_E2E_SOFTWARE=1`).
- Accessibility scope covers keyboard, focus, baseline semantics, reduced motion, and desktop layout walkthroughs; it is not WCAG certification, a cross-platform screen-reader matrix, mobile/touch support, or gamepad support.
- Stage 1 does not persist location, dialogue, or quest progress; it persists only mouse sensitivity in `gvg.stage1.settings`; there is no account, backend, telemetry, formal release, or Windows shell.
- Post-GC JS heap rises slightly across 20 switches while DOM, listeners, geometry, textures, and scene release counts remain flat; this is recorded as a longer-session observation item and does not block this stage.

## Acceptance screenshots and evidence index

- [Start page](../assets/stage1/start.png): visible test label and disabled unavailable entries.
- [Main-scene HUD and road list](../assets/stage1/main-hud.png): persistent label and three data-driven entries.
- [Lin Daiyu placeholder dialogue in Xiaoxiang](../assets/stage1/xiaoxiang-dialogue.png): name, three-line progress, and placeholder label.
- [Jiamu vase placeholder info](../assets/stage1/jiamu-info.png): placeholder description from `InfoDefinition`.
- [Help in pause](../assets/stage1/pause-help.png): actual key mappings.
- [Settings panel](../assets/stage1/pause-settings.png): sensitivity slider and restore default.
- [Machine-readable sample summary](stage1-evidence.json): environment, suite results, performance, and raw summaries for the 20 round-trip samples.
- [Documentation index](../README.md) and [development guide](../development.md): run, test, and capture commands.

## Maintainer confirmation and conclusion

The maintainer directly requested completion of the two currently open GitHub milestones (Stage 1 · M1 and Stage 1 · M2) in this session, authorizing the repository workflow for submission, verification, pull request, and merge; this implementation has completed the automated gates and local browser acceptance. All evidence was sampled from the same source tree at `9c1c0f7adfce3f1e2e899ea5830d2396835cb2ed`; the acceptance report and machine-readable summary are submitted on that branch. The conclusion is that FD-M1 and FD-M2 pass software acceptance within the functional verification environment scope, with only the follow-up triggers and non-blocking observation items above left open.
