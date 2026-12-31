# Development

English | [中文](development.zh.md)

This guide covers the default Stage 1 first-person functional verification environment, the retained UI mockup and shader preview entries, local verification, and the role of Blender in agent-assisted modeling. It does not define final scene content, final art direction, or an approved planning baseline.

## Prerequisites

- Node.js 22.12 or newer and npm.
- Git; the GitHub CLI is optional for issue and pull request work.
- Browser verification suites need a locally installed desktop Microsoft Edge or Google Chrome on Windows. Playwright Core is a dev-only dependency and does not download a browser; set `GVG_BROWSER_PATH` to select another installed executable.
- On Windows, the asset-data test fixture copies repository data with a recursive helper instead of `fs.cpSync` to avoid a Node 24.14.0 native crash on Chinese-named paths; `npm test` requires no preload workaround.
- Blender is required only for 3D asset production. The production baseline is Blender 5.3.1, which generated exports and pipeline scripts must record. Live agent control also needs an agent host configured with the Blender MCP tools and the add-on socket running.

## Install and run

Install the versions locked in `package-lock.json`, then start the Vite development server:

```text
npm ci
npm run dev
```

Vite prints the local URL to open in a browser; the default entry runs the Stage 1 functional verification environment described below. Typecheck, build, and preview the production bundle with:

```text
npm run typecheck
npm run build
npm run preview
```

`npm run build` runs the TypeScript check before Vite writes to `dist/`. Vite uses relative `base: './'`, so the static output works at the domain root and beneath a subpath. Start with `npm ci` for reproducible installs; run `npm install` only when intentionally changing dependencies, and commit the updated `package-lock.json`.

## Current web entry and previews

The default entry runs the Stage 1 first-person functional verification environment under `src/stage1/`. Its flow is loading screen -> Start (Roaming enabled; RPG and Animation disabled as not yet available) -> first-person main sandbox -> three sub-scenes (Yihong Courtyard, Xiaoxiang Lodge with Lin Daiyu and Zijuan placeholder dialogues, and Grandmother Jia's room with two placeholder props) via a doorway or the road list -> return to the main sandbox. It includes WASD and mouse pointer-lock movement, collision and out-of-bounds recovery, info and dialogue panels, pause, help, settings, end journey, retry and error states, resource disposal, and mouse sensitivity persisted under the local-storage key `gvg.stage1.settings`. All Stage 1 geometry, labels, dialogue, and props are `testOnly` placeholders with the visible `功能验证环境 · 非正式内容` marker; formal art, level design, script, and production content have not started.

`?preview=mockup#/start` selects the retained interactive, landscape-only UI mockup proposed for the HTML and Windows shells, with four hash routes, the requested interface components, and complete dark and light themes; its hash routes and `?theme=` overrides still work under that preview. `?preview=shader` lazy-loads a separate provisional Three.js shader preview with procedural sky, clouds, terrain, vegetation, a simple pavilion, props, and water. It is a material review blockout, not a production garden or final scene. `?preview=measure&manifest=<url-path>` lazy-loads a developer measurement preview that loads terrain and courtyard glb units from a manifest, applies the baseline streaming tiers, and records renderer metrics, frame metrics, per-view and per-unit placement instance counts, scatter draw calls, and scatter triangles from instanced meshes and `scatter`-named nodes (structural meshes are excluded), with optional manifest `instances` metadata reconciled against observed values; it is developer tooling, not production content. `src/viewport.js` remains retained and unused. Mockup values, place labels, and dialogue are review proposals, not a settled design specification.

| Path | Role |
| --- | --- |
| `index.html` | HTML shell for the default Stage 1 entry and previews |
| `src/main.ts` | Entry point; mounts the Stage 1 app by default, the mockup for `?preview=mockup`, the lazy-loaded shader preview for `?preview=shader`, or the lazy-loaded measurement preview for `?preview=measure` |
| `src/stage1/main.ts` | Stage 1 entry importing the Stage 1 stylesheet and exporting `mountStage1App` |
| `src/stage1/app/controller.ts` | App coordinator: loading and Start flow, scene switching, interaction dispatch, panels, retry and error handling, settings wiring, and resource disposal |
| `src/stage1/content/` | Content contract types, validator with error locations, and asynchronous package loader |
| `src/stage1/world/` | Primitive blockout geometry builder, collision and out-of-bounds recovery, and interaction focus and trigger evaluation |
| `src/stage1/input/input.ts` | First-person keyboard movement, pointer-lock look, input contexts, and control guide |
| `src/stage1/settings/settings.ts` | Versioned mouse-sensitivity settings under `gvg.stage1.settings`, with defaults, recovery, and reset |
| `src/stage1/ui/` | DOM view, visible test-environment marker, accessible states, and Stage 1 styles |
| `public/content/dev-sandbox/world.json` | `testOnly` content package for the main sandbox and three sub-scenes |
| `src/ui/app.ts` | Retained mockup: four-route renderer, review controls, and theme interactions |
| `src/ui/router.js` | Plain JavaScript hash router, checked through JSDoc |
| `src/ui/icons.ts` | Lucide named icon imports and SVG icon renderer |
| `src/ui/content.ts` | Provisional place, hotspot, dialogue, and function content |
| `src/styles/tokens.css` | Shared design tokens and complete dark and light theme blocks |
| `src/styles/mockup.css` | Landscape desktop mockup component styles |
| `src/styles.css` | Style entry point importing tokens and mockup styles |
| `src/viewport.js` | Retained empty Three.js viewport setup, checked through JSDoc |
| `src/shader-preview/` | Standalone Three.js preview: query helper, palettes, cel-tone and shadow-map GLSL, screen-space composite, procedural world, controls, and styles |
| `src/measure/` | Developer measurement preview: query helper, pure streaming/LOD/manifest rules, Three.js glTF measurement scene, and styles |
| `scripts/e2e/` | Browser harnesses for Stage 1 acceptance, reliability, accessibility, static-build smoke, performance, and glTF measurement, plus shared static-server and browser helpers |
| `scripts/tests/` | Node unit and contract tests for the validators, UI mockup, literature corpus, and Stage 1 modules |
| `data/literature/hongloumeng/` | Pinned 120-chapter corpus, chapter records, and provenance manifest |
| `data/schema/` | Narrative catalog schema, asset catalog and placement schemas, and the empty narrative template |
| `data/assets/` | Asset catalog, code registry, per-scene placement seeds, collation candidates and reports |
| `scripts/asset-data.mjs` | Dependency-free asset schema and cross-record validator shared by the check CLI and tests |
| `scripts/import-hongloumeng.mjs` | Deterministic importer for the pinned upstream corpus |
| `vite.config.ts` | Vite build configuration |
| `tsconfig.json` | TypeScript and JavaScript typechecking configuration |
| `public/images/ui/` | Generated illustrations and `manifest.json` provenance records |
| `blender/` | Reserved location for editable Blender source assets |
| `public/models/` | Reserved location for runtime model exports served by Vite |

TypeScript also checks the plain JavaScript router and viewport because `tsconfig.json` enables `allowJs` and `checkJs`. Keep new plain JavaScript modules typed with JSDoc rather than disabling those checks.

The Stage 1 environment loads and validates `public/content/dev-sandbox/world.json` through `src/stage1/content/` before building each scene in code. The package uses only `testOnly` blockout primitives and placeholder records, and the UI keeps the visible `功能验证环境 · 非正式内容` marker. `src/stage1/app/controller.ts` orchestrates the runtime while `world/`, `input/`, `settings/`, and `ui/` keep their responsibilities separate.

The pinned literature corpus and schema live under `data/`; the [literature data guide](data-model.md) documents import commands, provenance, and schema boundaries. They are reference data and are not bundled into the Stage 1 environment or the previews.

The [shader preview guide](shader-preview.md) describes `?preview=shader`, its procedural contents, controls, and verification limits. The preview is lazy-loaded, so the default Stage 1 entry and the mockup do not download the separate shader preview chunk.

## Dependencies

| Package | Kind | Purpose | License |
| --- | --- | --- | --- |
| `three` | runtime | Three.js runtime for the Stage 1 functional verification environment, the provisional shader preview, and later scene integration | MIT |
| `lucide` | runtime | Single-source vector interface icons through tree-shaken named imports | ISC |
| `vite` | development | Development server and production bundling | MIT |
| `typescript` | development | TypeScript and JSDoc typechecking | Apache-2.0 |
| `@types/three` | development | TypeScript declarations for Three.js | MIT |
| `playwright-core` | development | Drives an installed desktop Edge or Chrome for local Stage 1 browser verification; not bundled and no browser download | Apache-2.0 |

Exact resolved versions are recorded in `package.json` and `package-lock.json`. Add a dependency only with a clear need, license, and maintenance rationale in the pull request; do not add a large package for a small feature.

`playwright-core` is development-only and is used only by the local browser suites; it has no telemetry and does not download a browser. Those suites drive the locally installed system browser and are not part of required CI.

The generated illustrations are static WebP files. Their prompts, model, modes, checksums, and license are recorded in `public/images/ui/manifest.json`; no image-generation client or API key is part of the runtime, build, or repository.

## Verification

```text
npm test
npm run check
npm run build
```

`npm test` runs the Node unit and contract test suite, including validator, asset data, content contract, input, collision, settings, UI, and integration tests. `npm run check` runs the TypeScript check, bilingual documentation check, repository policy check, and asset data check. `npm run build` typechecks before Vite writes the production bundle with relative `base: './'`. CI installs the locked dependencies, runs the Node tests, verifies the build, and runs the full check in the `repository-policy` job; the `bilingual-docs` job runs only the documentation check. The browser suites below are local checks and are not part of required CI.

### Browser verification suites

These commands build `dist/` and drive it through a local static server:

```text
npm run test:e2e
npm run test:reliability
npm run test:a11y
npm run test:smoke
npm run test:perf
npm run test:measure
```

`npm run test:e2e` runs the main Stage 1 journey. The others cover failure paths and recovery, keyboard accessibility, static-build smoke at the domain root and a configured subpath, loading, frame-time, and memory baselines, and the measurement preview. The suites require a desktop Microsoft Edge or Google Chrome installation on Windows; Playwright Core is a dev-only dependency and no browser is downloaded. Edge is the default; pass `-- --browser=chrome` to `npm run test:e2e` to select Chrome, or set `GVG_BROWSER_PATH` to another installed executable. Hardware WebGL is the default; set `GVG_E2E_SOFTWARE=1` to opt in to software WebGL for non-performance suites. The performance baseline requires hardware WebGL and refuses software mode. `npm run test:measure` targets `dist/measurement/manifest.json` (or `--manifest=<url-path>`) and writes `test-results/asset-measure-report.json`; missing #97, #99, and #101 artifacts are listed as missing dependencies, and `--fixture` self-tests with ephemeral structural and scatter fixtures under `test-results/` that are not baseline evidence. In artifact mode, the report's `passed` requires hardware WebGL, reference-machine match, aggregate frame budgets, the terrain shared texture set ≤ 64 MiB, per-unit triangle, draw-call (mesh/material-group estimate), and texture budgets, courtyard LOD0/LOD1 per-scene instance caps ≤ 400 and the LOD0 placement triangle sum ≤ 24,000, courtyard LOD0 export-set size ≤ 40 MiB, single glb size ≤ 8 MiB, the 30 FPS / p95 33.33 ms frame-rate floor, non-empty `baseVersion` and `sourceRevision`, clean flow assertions, and observed placement metrics matching any manifest `instances` declaration; `measurementOk` records only the runnable flow, `budgetOk` records only budget assertions including glb and export-set size, and `baselineEvidence` is true only for an artifact-mode PASS with both. The per-type ≤ 400 instance cap and placement-list counts belong to the courtyard placement and set-dressing write-back report. Reports and failure captures are written to gitignored `test-results/` and must not be committed. Performance results measured in the functional sandbox are a baseline, not a promise for production content.

## Current limits

- Stage 1 geometry, labels, dialogue, and props are `testOnly` placeholders shown with the `功能验证环境 · 非正式内容` marker; they are not final art, level design, script, or production content.
- The static build uses relative `base: './'`; the local browser smoke check covers serving `dist/` from the domain root and a configured subpath. No deployment target or hosting configuration is chosen.
- Mockup values, labels, and dialogue remain review proposals; the shader preview is a provisional material study, not final art direction.
- There is no Windows wrapper, backend, account system, analytics, or published release.

## Blender modeling workflow

Blender is the agent-facing intermediary for 3D modeling. The repository skill entry [`.agents/skills/blender-modeling/SKILL.md`](../.agents/skills/blender-modeling/SKILL.md) is a pointer to the directory-level [blender/AGENTS.md](../blender/AGENTS.md), which contains the complete [Blender modeling rules](../blender/AGENTS.md#blender-modeling). For pipeline stages, gates, and artifact paths, the [`.agents/skills/asset-production-pipeline/SKILL.md`](../.agents/skills/asset-production-pipeline/SKILL.md) skill entry is a pointer to the same handbook's [asset production pipeline section](../blender/AGENTS.md#asset-production-pipeline). The human-facing workspace overview is [blender/README.md](../blender/README.md).

The working convention is to keep editable `.blend` sources and any reproducible modeling scripts under `blender/`, then publish reviewed runtime exports as glTF 2.0 binary (`.glb`) under `public/models/`. This is a scaffold convention, not an approved asset list or final art specification.

Before changing a model, inspect the live scene and take a visual baseline. Make scoped edits in Blender, check geometry and framing with scene data and rendered views, save the source, and verify the exported model before reporting completion. Live agent sessions use the `mcp__blender__*` tools when available; paid generators require explicit approval. The core rules live in [blender/AGENTS.md](../blender/AGENTS.md#blender-modeling), not in the pointer skill. Do not commit test models or scene content as part of scaffold maintenance.
