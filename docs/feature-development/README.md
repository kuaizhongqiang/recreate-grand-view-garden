# Feature Development Planning Overview

English | [中文](README.zh.md)

This documentation set is the planning proposal for main task 2, "feature development." It currently covers only stage 1, "roaming and simple interactions": visitors enter the 3D Grand View Garden, walk, look around and perform simple interactions. The other three directions keep extension space only; this set does not design their features in detail. Literature review, 3D modelling and level design, and scriptwriting belong to their own workstreams; this set defines only the handoff interfaces.

> Status: proposal, pending review. Unless marked "confirmed," the thresholds, structures, identifiers and recommendations in this set are proposals for review, not approved implementation scope or a schedule.

> Implementation status: the Stage 1 `testOnly` first-person functional verification environment is implemented as the default web entry, with loading, Start, a main sandbox, three sub-scenes, movement and collision, doorway and road-list travel, placeholder dialogue and inspection, pause, help, settings, and retry/error states. It is covered by Node unit and contract tests and local browser acceptance, reliability, accessibility, static-smoke, and performance harnesses (`npm test`, `npm run test:e2e`, `npm run test:reliability`, `npm run test:a11y`, `npm run test:smoke`, `npm run test:perf`). Formal 3D art, runtime level implementation, script, and production content have not started; the v0.5 garden plan package under `docs/garden-plan/v0.5/` finalizes garden layout and coordinates but is not yet assembled into the runtime; Stage 2-4 remain extension boundaries only with no implementation. This factual note does not approve the proposals below.

## Confirmed direction and current scope

- The product is a 3D web recreation of Grand View Garden from *Dream of the Red Chamber*: first build the scene, then extend the experience in stages on the same scene base.
- The directions named by the user are roaming and simple interactions, simple RPG quests, animation and video production, and an open Red Chamber world. This round clarified that **only stage 1, "roaming and simple interactions," is planned now**; the other directions get extension space only.
- Earlier discussions recorded that the first roaming version uses first-person walking; neither the demonstration area nor the final art is locked by feature development, so simple planes and boxes will prove the interactions first; the web comes first, and Windows packaging will be evaluated only after the web works.
- The first roaming journey confirmed by the user this round: loading page → Start page (multiple entries such as Roaming, RPG and Animation; only Roaming is usable now) → roaming the Grand View Garden main scene with WASD → entering a courtyard/room sub-scene by walking into a door or clicking the road list → clicking characters for simple dialogue and objects for descriptions → walking into a door to return to the main scene.
- First-batch examples include Yihong Courtyard, Xiaoxiang Lodge (with Lin Daiyu and Zijuan) and ornaments in Grandmother Jia's room; they are first-batch content examples, not the final complete list. Dialogue may use simple or placeholder text for now without waiting for the final script.
- The user further confirmed that **feature development precedes 3D level design**: feature development needs and owns a minimal 3D "functional sandbox" that uses a few primitive shapes and placeholder content so the journeys above can actually run, be demonstrated and be accepted before production models and level design arrive. Its design and development are in [functional sandbox design and development](06-dev-sandbox.md).
- Repository facts: the Vite + TypeScript + JavaScript + CSS + HTML and Three.js scaffold, UI prototype, shader preview, 120-chapter literature corpus and empty narrative schema exist. The Stage 1 `testOnly` functional verification environment is now implemented as the default entry and covered by local test and browser evidence. The v0.5 garden plan package under `docs/garden-plan/v0.5/` finalizes garden layout, courtyard coordinates, and adjacency edges; formal 3D art, runtime level implementation, script, and production content have not started, Stage 2-4 remain extension boundaries only, and the overall roadmap and remaining final planning decisions remain open.

## What this documentation answers

| Document | Question it answers |
| --- | --- |
| [Scope and extension boundaries](01-scope-and-boundaries.md) | What does feature development own in stage 1? What is out of scope? What boundaries remain for later directions? |
| [Functional architecture](02-architecture.md) | What makes up the stage 1 runtime? How do modules divide responsibility, and where are the extension points? |
| [Stage 1 functional specification](03-stage1-functional-specs.md) | Which testable requirements exist in stage 1? What counts as done? |
| [Data and content contracts](04-content-contracts.md) | How does development receive the results of literature review, modelling and scripts? How are IDs, versions, saves and validation defined? |
| [Quality, delivery and decisions](05-quality-delivery-decisions.md) | What are the quality bar, verification methods, milestones, work packages, risks and open decisions? |
| [Functional sandbox design and development](06-dev-sandbox.md) | What minimal 3D environment does development build and use to run and accept features before formal level design? How is it built and how far does it go? |
| [Stage 1 acceptance report](stage1-acceptance-report.md) | What software acceptance evidence covers the implemented Stage 1 functional verification environment, and what remains outside it? |

## Core positions

1. Make one walkable garden work end to end first; do not pre-build a complete RPG, animation system or open world in stage 1.
2. Prove an end-to-end vertical slice first, then expand content and polish.
3. Drive scenes, interactions and dialogue with versioned content rather than hard-coding them.
4. Leave data, module and state boundaries for later directions without building systems nobody uses yet.
5. Give every Must requirement a demonstrable, reviewable acceptance signal instead of substituting dates or verbal "done."
6. Feature development precedes 3D level design: run the code in a development-owned minimal functional sandbox without waiting for production models; mark the sandbox testOnly and never let it pose as a production scene.

## Where the four directions sit in this version

| Direction | Treatment in this version |
| --- | --- |
| Stage 1 Roaming and simple interactions | The full planning subject of this set: scope, architecture, specification, contracts, quality and delivery |
| Stage 2 Simple RPG quests | Only extension boundaries in scope and architecture; no feature design and no implementation milestone |
| Stage 3 Animation and video | The same: extension boundaries only, no feature design and no implementation milestone |
| Stage 4 Open Red Chamber world | Extension boundaries only; what "open" means is unconfirmed, so it does not enter design |

## Document status and change

- Status terms: "confirmed" means a constraint stated by the user or verified in the repository; "proposal" means a recommendation in this document; "open" means a question for the user or reviewers.
- Requirement, decision and milestone identifiers stay stable within this set so issues and acceptance records can refer to them.
- This set is not a development commitment before review. After review, a change to scope or acceptance criteria must use an issue and PR to state the affected items, update both languages and regenerate the records.

## Related items

- Repository delivery and review process: [contributing](../../CONTRIBUTING.md) and [governance](../../GOVERNANCE.md).
- Planning-document index: [documentation index](../README.md).
- GitHub tracking: [stage 1 milestone-level tracking issue #29](https://github.com/kuaizhongqiang/recreate-grand-view-garden/issues/29) (proposal, pending review) and [functional sandbox documentation issue #33](https://github.com/kuaizhongqiang/recreate-grand-view-garden/issues/33).
