# Grand View Garden

English | [中文](README.zh.md)

**An open-source, browser-based reimagining of the Grand View Garden from *Dream of the Red Chamber*.**

Grand View Garden is building an explorable 3D interpretation of the novel's garden on a modern web stack. The default entry now runs the Stage 1 first-person functional verification environment: a minimal Three.js sandbox for proving the roaming journey and simple interactions before formal 3D art, production level implementation, or script content arrives. A retained interface prototype and a provisional shader preview remain available as separate preview entries.

## Retained reference UI prototype

The two captures below show the retained UI mockup at `?preview=mockup#/start`, not the Stage 1 functional verification environment. The mockup remains a reviewable proposal for the interface direction and is not part of the default Stage 1 entry.

Registered captures of the Stage 1 functional verification environment are listed in the [screenshot manifest](docs/assets/manifest.json).

| Retained reference UI prototype, dark theme: Xuan Ye, opening screen | Retained reference UI prototype, light theme: Chen Jian, garden map |
| --- | --- |
| ![Grand View Garden start screen in the dark Xuan Ye theme](docs/assets/start-dark.webp) | ![Interactive garden map in the light Chen Jian theme](docs/assets/mainMap-light.webp) |
| Original key art, seal typography, and primary entry points. | Place pins, contextual guidance, orientation map, and function rail in the reviewed proposal. |

## Current status

> **Current stage: the Stage 1 functional verification environment is the default entry, with the reference UI prototype and shader preview retained.** The default entry runs a first-person Three.js verification environment covering loading, Start, a main sandbox with three sub-scenes, movement, collision, doorway and road-list travel, placeholder dialogue and inspection, pause, help, settings, and retry/error states. All Stage 1 geometry, labels, dialogue, and props are `testOnly` placeholders marked `功能验证环境 · 非正式内容`. The v0.5 garden plan package in `docs/garden-plan/v0.5/` is the finalized reference for the garden master plan, courtyard layout, dimensions, courtyard coordinates, and adjacency edges, and it prevails where it conflicts with other layout documentation; formal 3D art, runtime level implementation, script, and production content have not started. The overall game roadmap, first-batch production sub-scene selection, script, and final art specification remain open; a Windows wrapper, a backend, and a published release are not in place. The retained mockup's labels, dialogue, and visual values remain review proposals.

## What is in the repository

| Area | Available today |
| --- | --- |
| Stage 1 functional environment | Default entry. Loading screen to Start (Roaming enabled; RPG and Animation disabled as not yet available), then a first-person main sandbox with three sub-scenes: Yihong Courtyard, Xiaoxiang Lodge (Lin Daiyu and Zijuan placeholder dialogues), and Grandmother Jia's room (two placeholder props). Supports WASD and mouse pointer-lock movement, collision and out-of-bounds recovery, doorway or road-list travel, info and dialogue panels, pause, help, settings, end journey, retry/error states, resource disposal, and a persisted mouse sensitivity setting (`gvg.stage1.settings`). |
| Verification tooling | Node unit and contract tests (`npm test`) plus local browser harnesses for Stage 1 acceptance, reliability, accessibility, static-build smoke, and performance (`npm run test:e2e`, `npm run test:reliability`, `npm run test:a11y`, `npm run test:smoke`, `npm run test:perf`). Browser suites use Playwright Core to drive an installed desktop Edge or Chrome, are not part of required CI, and write to gitignored `test-results/`. |
| Interactive prototype (retained) | Retained reference preview at `?preview=mockup#/start`: four hash routes, seven named components, selectable places and hotspots, keyboard dialogue responses, and a landscape desktop layout reviewed at `1280x720`, `1440x900`, and `1920x1080`. |
| Shader preview (retained) | A provisional cel-shaded WebGL study at `?preview=shader`, led by three-tone colour blocks with large-scale pigment wash, soft-filtered directional cast and received shadows and a layered handmade-paper finish, with a blue-to-warm sky, two-tone ridges, a waterside pavilion, bamboo, a lotus pond, rocks and stepping stones, three palettes, camera presets, and live wind, wave, cloud, shadow, ink-line and paper controls. |
| Design system | Two complete themes sharing one semantic token surface, with live token and layer review sheets. |
| Artwork | Seven original AI-assisted illustrations: three scenes in both themes plus one character portrait, each registered with prompt, model, license, dimensions, and checksum. |
| Literature data | A 120-chapter traditional-script corpus with checksums, plus a proposed JSON Schema and empty template for narrative data. No character, event, or location records are filled in. |
| 3D foundation | Vite + TypeScript + JavaScript + CSS + HTML with Three.js. The default entry runs the Stage 1 Three.js environment; the mockup and shader preview remain separate preview entries. `src/viewport.js` is retained unused. |
| Modeling | Blender inspection, modeling, export, and provenance conventions documented for agent-assisted work. No `.blend` sources or `.glb` models have been committed yet. |
| Garden plan (v0.5, finalized) | Imported v0.5 final package under `docs/garden-plan/v0.5/`: master plan drawings and data, 18 courtyard drawing/data sets, manuscript, and generation scripts. It is authoritative for garden layout, coordinates, and adjacency edges but is not yet wired into the Three.js runtime. See the [garden plan guide](docs/garden-plan/README.md). |
| Planning | The Stage 1 planning set lives under `docs/feature-development/`. The v0.5 package finalizes garden layout and coordinates; the overall game roadmap, first-batch production sub-scene selection, script, and final art specification remain open. |

## Quick start

Node.js 22.12 or newer, npm, and Git are required. Clone the repository and start the development server:

```text
git clone https://github.com/kuaizhongqiang/recreate-grand-view-garden.git
cd recreate-grand-view-garden
npm ci
npm run dev
```

Open the local URL printed by Vite in a landscape desktop viewport. The default entry is the Stage 1 functional verification environment: wait for loading, choose `漫游` on the Start screen, and use pointer lock, WASD, and the on-screen road list. The retained UI mockup is at `?preview=mockup#/start`; its theme and hash routes still work, for example `?preview=mockup&theme=light#/mainMap`. The provisional shader preview remains at `?preview=shader`.

Run local verification:

```text
npm test
npm run check
npm run build
npm run preview
npm run test:e2e
npm run test:reliability
npm run test:a11y
npm run test:smoke
npm run test:perf
```

The browser suites build `dist/` and drive it through a local static server. They require a desktop Microsoft Edge or Google Chrome installation on Windows; Playwright Core is a dev-only dependency and does not download a browser. Pass `-- --browser=chrome` to `npm run test:e2e` (Edge is the default), or set `GVG_BROWSER_PATH` to an installed browser executable. Hardware WebGL is the default; set `GVG_E2E_SOFTWARE=1` to opt in to software WebGL for non-performance suites. The performance baseline requires hardware WebGL. The suites are local checks and are not part of required CI; their reports and failure captures go to gitignored `test-results/`.

## Repository map

| Path | Responsibility |
| --- | --- |
| `src/` | Vite application code for the default Stage 1 runtime, the retained UI mockup and shader preview, theme tokens, icons, and interactions. See the [web interface guide](src/README.md). |
| `src/stage1/` | Default Stage 1 first-person verification environment: app controller, content contract and loader, primitive world, input, settings, and DOM/UI view. |
| `src/styles/` | Semantic design tokens, complete dark and light theme blocks, and token-driven mockup styles. |
| `public/content/dev-sandbox/` | `testOnly` Stage 1 content package: main sandbox and three sub-scenes with placeholder anchors, props, dialogue, and road list. Validated on load. |
| `scripts/` | Dependency-free Node.js validators and tests for documentation, policy, and content contracts, plus browser verification harnesses under `scripts/e2e/`. See the [validation and browser tooling guide](scripts/README.md). |
| `scripts/e2e/` | Playwright Core harnesses for Stage 1 acceptance, reliability, accessibility, static-build smoke, and performance, and shared static-server and browser helpers. |
| `data/` | Pinned literature corpus and the proposed narrative catalog schema. See the [literature data guide](docs/data-model.md). |
| `public/images/ui/` | Generated illustrations, their provenance manifest, and the [artwork guide](public/images/ui/README.md). |
| `docs/` | Product, UI, development, and bilingual documentation guides, indexed by the [documentation index](docs/README.md); the Stage 1 planning set lives under `docs/feature-development/`. |
| `docs/garden-plan/v0.5/` | Finalized v0.5 garden plan package with paired bilingual guide and documents, drawings, courtyard data, and generation scripts. See the [garden plan guide](docs/garden-plan/README.md). |
| `blender/` | Reserved workspace for editable sources and reproducible modeling scripts. See the [Blender guide](blender/README.md). |
| `public/models/` | Reserved runtime location for reviewed model exports served by Vite; it currently contains only a placeholder. |
| `.github/` | Repository Gate workflow, pull request template, issue forms, code owners, and Dependabot configuration. |

## Engineering standards

A credible open-source project needs more than a polished screen. The repository treats visual quality, licensing, and reproducibility as testable requirements:

- **Reproducible builds.** Node.js requirements are declared in `package.json`, dependencies are locked in `package-lock.json`, and setup starts with `npm ci`.
- **Required review gates.** Every pull request runs `bilingual-docs` and `repository-policy`; the policy job installs locked dependencies, runs the Node test suite, builds the app, and runs the full check. `main` is protected and accepts squash merges only. Browser suites are local checks and are not part of the required gates.
- **Testable Stage 1 flows.** The Stage 1 verification environment is covered by Node unit and contract tests and by local Playwright Core suites for acceptance, reliability, accessibility, static-build smoke, and performance. Tests do not edit application content or call real services, and artifacts stay under gitignored `test-results/`.
- **Token-driven visual system.** Both themes expose the same semantic tokens, referenced tokens must be defined, and component styling must not introduce raw colour literals.
- **Traceable assets and dependencies.** The project uses the MIT License, ISC-licensed Lucide icons, and a development-only Apache-2.0 Playwright Core dependency that drives installed browsers without downloading one; workflow actions are pinned to full commit SHAs, and artwork, prompts, dimensions, and checksums are recorded in the [UI artwork manifest](public/images/ui/manifest.json) and [README screenshot manifest](docs/assets/manifest.json).
- **Documentation for people and agents.** Human guides are maintained as English, Chinese, and a generated consistency record. AI agents start at [AGENTS.md](AGENTS.md) and then follow the directory-level handbook for each area they touch.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [GOVERNANCE.md](GOVERNANCE.md) before opening a change. If you use an AI coding agent, point it to [AGENTS.md](AGENTS.md) first so it can load the applicable local handbook. Formal project content must not contain emoji; interface icons use the locked, ISC-licensed Lucide library. Report security issues privately as described in [SECURITY.md](SECURITY.md).

## License

This project is released under the [MIT License](LICENSE), copyright `kuaizhongqiang`. The `LICENSE` file keeps the standard English legal text without translation or alteration; if any explanation conflicts with it, `LICENSE` controls. Third-party notices and asset provenance are recorded in the relevant manifests and guides.

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
