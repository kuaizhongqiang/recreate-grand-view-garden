# Web Interface

English | [中文](README.zh.md)

The `src/` tree contains the Vite application for the default Stage 1 first-person functional verification environment, two retained visual previews (the landscape-only UI mockup and the provisional shader preview), and a developer measurement preview selected by `?preview=measure`. The Stage 1 environment proves roaming and simple interactions with primitive geometry and `testOnly` placeholder content; it is not final art, formal scene content, a Windows wrapper, or a production game. The mockup and shader preview remain reviewable proposals for visual direction, information hierarchy, and interaction patterns; the measurement preview is developer tooling for loading glb artifacts and recording baseline metrics.

## File map

| Path | Responsibility |
| --- | --- |
| `src/main.ts` | Entry point that selects the default Stage 1 app, the mockup for `?preview=mockup`, the lazy-loaded shader preview for `?preview=shader`, or the lazy-loaded developer measurement preview for `?preview=measure`. |
| `src/stage1/main.ts` | Stage 1 entry that imports the Stage 1 stylesheet and exposes `mountStage1App`. |
| `src/stage1/app/controller.ts` | App coordinator: loading and Start flow, scene switching, interaction dispatch, panels, retry and error handling, and resource disposal. |
| `src/stage1/content/` | `types.ts`, `validate.ts`, and `loader.ts`: content contract types, validation with error locations, and asynchronous package loading with stale-request cancellation. |
| `public/content/dev-sandbox/world.json` | `testOnly` content package for the main sandbox and three sub-scenes: primitive layout, anchors, interactions, placeholder dialogue, props, and the road list. |
| `src/stage1/world/` | `blockout.ts`, `collision.ts`, and `interaction.ts`: primitive geometry builder, collision and out-of-bounds recovery, and interaction focus and trigger evaluation. |
| `src/stage1/input/input.ts` | First-person keyboard movement, pointer-lock mouse look, input contexts, and control guide data. |
| `src/stage1/settings/settings.ts` | Versioned local-storage settings for mouse sensitivity (`gvg.stage1.settings`), with defaults, recovery, and reset. |
| `src/stage1/ui/` | `view.ts` and `stage1.css`: DOM screens and panels, the visible test-environment marker, accessible focus states, and token-driven styles. |
| `src/shader-preview/` | Standalone Three.js preview: query helper, palettes, cel-tone and shadow-map GLSL, screen-space composite, procedural world, controls, and token-driven styles. |
| `src/measure/` | Developer measurement preview (`?preview=measure&manifest=<url>`): query helper, pure streaming/LOD/manifest rules, Three.js glTF measurement scene, and token-driven styles; it loads a manifest of terrain and courtyard glb units, applies the baseline streaming tiers, records renderer and frame metrics plus per-view and per-unit placement instance counts, scatter draw calls, and scatter triangles from instanced meshes and `scatter`-named nodes (structural meshes excluded), and reconciles optional manifest `instances` metadata against observed values. |
| `src/ui/app.ts` | Retained mockup: four-route renderer, review controls, theme switch, token sheet, and layer sheet. |
| `src/ui/router.js` | Plain JavaScript hash router with JSDoc types and route aliases. |
| `src/ui/icons.ts` | Single Lucide icon rendering entry point using named imports. |
| `src/ui/content.ts` | Provisional place, hotspot, dialogue, and function labels. |
| `src/styles/tokens.css` | Shared semantic tokens and complete `dark` / `light` theme blocks. |
| `src/styles/mockup.css` | Landscape desktop layout and component styles driven by tokens. |
| `src/viewport.js` | Empty Three.js viewport retained for later 3D integration; the mockup does not mount it. |

## Stage 1 flow and module boundaries

The default entry runs the Stage 1 functional verification environment without any preview query. `?preview=mockup` selects the retained UI mockup, `?preview=shader` lazy-loads the provisional shader preview, and `?preview=measure&manifest=<url>` lazy-loads the developer measurement preview. The four entries stay independent, and the mockup hash routes are not Stage 1 routes.

- Flow: the loading screen leads to Start (Roaming enabled; RPG and Animation disabled as not yet available), then to the first-person main sandbox. Yihong Courtyard, Xiaoxiang Lodge (Lin Daiyu and Zijuan placeholder dialogues), and Grandmother Jia's room (two placeholder props) are reachable by doorway or the road list and return to the main sandbox. Pause, help, settings, and end journey are available while roaming.
- Interaction and recovery: WASD movement with pointer-lock mouse look, collision and out-of-bounds recovery, information and dialogue panels, retry and error states, and resource disposal on scene switching. Mouse sensitivity is stored in local storage under `gvg.stage1.settings`.
- Content: `src/stage1/content/` validates a package before the controller uses it. Every record in `public/content/dev-sandbox/world.json` is `testOnly` placeholder data, shown with the visible `功能验证环境 · 非正式内容` marker; formal art, level design, script, and production content have not started.
- Module boundaries: `controller.ts` orchestrates startup, scene lifecycle, input contexts, UI state, and disposal; `content/` owns contracts, validation, and loading; `world/` exposes deterministic blockout, collision, and interaction logic; `input/` and `settings/` own their state; `ui/view.ts` renders the DOM from view models. Node tests in `scripts/tests/` cover the pure modules directly.

## Retained UI mockup: themes, routes, and components

The following applies to the retained mockup preview selected by `?preview=mockup`.

- Themes: `dark` (`玄夜`) and `light` (`晨笺`) restyle artwork, surfaces, typography, controls, and states together. The selection persists in local storage and accepts `?theme=dark` or `?theme=light` overrides.
- Routes: `#/start`, `#/mainMap`, `#/insideMap`, and `#/dialogMap`, with kebab-case aliases and mixed-case tolerance in the router.
- Preview entries: `?preview=mockup#/start` selects this retained mockup; `?preview=shader` lazy-loads the separate Three.js shader preview. Neither query is a mockup hash route, and the four routes above remain unchanged.
- Components: `start`, `main`, `tipsPanel`, `personDialog`, `infoFloat`, `functionFloat`, and `miniMapFloat`, exposed through `data-component`.
- Review controls: the top bar switches routes, themes, the token sheet, and component layers. It is prototype tooling, not in-world production UI.

## Run and verify

Start the development server from the repository root:

```text
npm ci
npm run dev
```

Vite prints the local URL. Open it in a landscape desktop viewport; the default entry is the Stage 1 functional verification environment. Open `?preview=mockup#/start` for the retained mockup. The mockup was reviewed at `1280x720`, `1440x900`, and `1920x1080`. Open `?preview=measure&manifest=<url-path>` with a measurement manifest for the developer measurement preview; it loads glb units and is not production content.

For deterministic checks, run:

```text
npm test
npm run check
npm run build
```

Browser verification for the Stage 1 environment builds `dist/` and runs against a locally served build:

```text
npm run test:e2e
npm run test:reliability
npm run test:a11y
npm run test:smoke
npm run test:perf
```

These commands require an installed desktop Edge or Chrome; Playwright Core is a dev-only dependency and does not download a browser. Set `GVG_BROWSER_PATH` to another installed executable, pass `-- --browser=chrome` for example to `npm run test:e2e`, and set `GVG_E2E_SOFTWARE=1` to opt in to software WebGL for non-performance suites; the performance baseline requires hardware WebGL. Reports and failure captures go to gitignored `test-results/`. These are local checks, not required CI. The asset measurement harness runs with `npm run test:measure` or `node scripts/e2e/asset-measure.mjs --fixture` for an ephemeral fixture self-test under `test-results/`; without a manifest it lists the #97, #99, and #101 artifacts as missing dependencies.

## Local rules

- Edit visual tokens in `src/styles/tokens.css`; component CSS consumes tokens and does not introduce raw colour literals.
- Keep Stage 1 content `testOnly` and visibly marked; do not present primitive geometry or placeholder dialogue as final art or script, and do not bypass content validation.
- Keep the default Stage 1 entry, the mockup preview, the shader preview, and the developer measurement preview separate; mockup hash routes are not Stage 1 routes.
- Use Lucide through named imports from `lucide`; do not replace icons with emoji or unlicensed glyphs.
- Register any added or replaced illustration in `public/images/ui/manifest.json` and keep its checksum and dimensions current.
- For agent-facing implementation rules, read [src/AGENTS.md](AGENTS.md).

## Related guides

- [Root project README](../README.md): product overview, screenshots, quick start, and repository map.
- [UI mockup guide](../docs/ui-mockup.md): routes, components, themes, review controls, and artwork provenance.
- [Shader preview guide](../docs/shader-preview.md): preview entry, scene elements, controls, code map, and verification limits.
- [Development guide](../docs/development.md): prerequisites, dependency table, verification, and Blender workflow.
- [Feature development planning overview](../docs/feature-development/README.md): the stage 1 planning set, its scope, contracts, quality expectations, and functional sandbox design.
- [Validation and browser tooling guide](../scripts/README.md): validator responsibilities, browser harnesses, prerequisites, and artifacts.
- [src/AGENTS.md](AGENTS.md): agent handbook for the web application.
