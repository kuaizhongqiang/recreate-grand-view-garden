# Development

English | [中文](development.zh.md)

This guide covers the current web UI mockup, the provisional shader preview, local verification, and the role of Blender in agent-assisted modeling. It does not define final scene content, final art direction, or an approved planning baseline.

## Prerequisites

- Node.js 22.12 or newer and npm.
- Git; the GitHub CLI is optional for issue and pull request work.
- Blender is required only for modeling. The exporter baseline was smoke-tested locally with Blender 5.3.0, but no single Blender version is pinned yet. Live agent control also needs an agent host configured with the Blender MCP tools and the add-on socket running.

## Install and run

Install the versions locked in `package-lock.json`, then start the Vite development server:

```text
npm ci
npm run dev
```

Vite prints the local URL to open in a browser. Typecheck, build, and preview the production bundle with:

```text
npm run typecheck
npm run build
npm run preview
```

`npm run build` runs the TypeScript check before Vite writes to `dist/`. Start with `npm ci` for reproducible installs; run `npm install` only when intentionally changing dependencies, and commit the updated `package-lock.json`.

## Current web UI

The default entry renders the interactive, landscape-only UI mockup proposed for the HTML and Windows shells, with four hash routes, the requested interface components, and complete dark and light themes. Adding `?preview=shader` lazy-loads a separate provisional Three.js shader preview with procedural sky, clouds, terrain, vegetation, a simple pavilion, props, and water. It is a material review blockout, not a playable garden or final scene; `src/viewport.js` remains retained and unused. Mockup values, place labels, and dialogue are review proposals, not a settled design specification.

| Path | Role |
| --- | --- |
| `index.html` | HTML shell for the UI mockup |
| `src/main.ts` | TypeScript entry point; mounts the mockup or lazy-loads the shader preview |
| `src/ui/app.ts` | Four-route renderer, review controls, and theme interactions |
| `src/ui/router.js` | Plain JavaScript hash router, checked through JSDoc |
| `src/ui/icons.ts` | Lucide named icon imports and SVG icon renderer |
| `src/ui/content.ts` | Provisional place, hotspot, dialogue, and function content |
| `src/styles/tokens.css` | Shared design tokens and complete dark and light theme blocks |
| `src/styles/mockup.css` | Landscape desktop mockup component styles |
| `src/styles.css` | Style entry point importing tokens and mockup styles |
| `src/viewport.js` | Retained empty Three.js viewport setup, checked through JSDoc |
| `src/shader-preview/` | Standalone Three.js preview: query helper, palettes, cel-tone and shadow-map GLSL, screen-space composite, procedural world, controls, and styles |
| `data/literature/hongloumeng/` | Pinned 120-chapter corpus, chapter records, and provenance manifest |
| `data/schema/` | Proposed narrative catalog schema and empty collection template |
| `scripts/import-hongloumeng.mjs` | Deterministic importer for the pinned upstream corpus |
| `vite.config.ts` | Vite build configuration |
| `tsconfig.json` | TypeScript and JavaScript typechecking configuration |
| `public/images/ui/` | Generated illustrations and `manifest.json` provenance records |
| `blender/` | Reserved location for editable Blender source assets |
| `public/models/` | Reserved location for runtime model exports served by Vite |

TypeScript also checks the plain JavaScript router and viewport because `tsconfig.json` enables `allowJs` and `checkJs`. Keep new plain JavaScript modules typed with JSDoc rather than disabling those checks.

The pinned literature corpus and schema live under `data/`; the [literature data guide](data-model.md) documents import commands, provenance, and schema boundaries. They are reference data and are not bundled into the UI mockup.

The [shader preview guide](shader-preview.md) describes `?preview=shader`, its procedural contents, controls, and verification limits. The preview is lazy-loaded, so the default mockup does not download the Three.js scene chunk.

## Dependencies

| Package | Kind | Purpose | License |
| --- | --- | --- | --- |
| `three` | runtime | Three.js runtime for the provisional shader preview and later scene integration | MIT |
| `lucide` | runtime | Single-source vector interface icons through tree-shaken named imports | ISC |
| `vite` | development | Development server and production bundling | MIT |
| `typescript` | development | TypeScript and JSDoc typechecking | Apache-2.0 |
| `@types/three` | development | TypeScript declarations for Three.js | MIT |

Exact resolved versions are recorded in `package.json` and `package-lock.json`. Add a dependency only with a clear need, license, and maintenance rationale in the pull request; do not add a large package for a small feature.

The generated illustrations are static WebP files. Their prompts, model, modes, checksums, and license are recorded in `public/images/ui/manifest.json`; no image-generation client or API key is part of the runtime, build, or repository.

## Verification

```text
npm test
npm run check
npm run build
```

`npm test` runs the validator test suite. `npm run check` runs the TypeScript check, bilingual documentation check, and repository policy check. The production build is an additional verification step. CI installs the locked dependencies and checks the build in the `repository-policy` job.

## Blender modeling workflow

Blender is the agent-facing intermediary for 3D modeling. The repository skill entry [`.agents/skills/blender-modeling/SKILL.md`](../.agents/skills/blender-modeling/SKILL.md) is a pointer to the directory-level [blender/AGENTS.md](../blender/AGENTS.md), which contains the complete [Blender modeling rules](../blender/AGENTS.md#blender-modeling). The human-facing workspace overview is [blender/README.md](../blender/README.md).

The working convention is to keep editable `.blend` sources and any reproducible modeling scripts under `blender/`, then publish reviewed runtime exports as glTF 2.0 binary (`.glb`) under `public/models/`. This is a scaffold convention, not an approved asset list or final art specification.

Before changing a model, inspect the live scene and take a visual baseline. Make scoped edits in Blender, check geometry and framing with scene data and rendered views, save the source, and verify the exported model before reporting completion. Live agent sessions use the `mcp__blender__*` tools when available; paid generators require explicit approval. The core rules live in [blender/AGENTS.md](../blender/AGENTS.md#blender-modeling), not in the pointer skill. Do not commit test models or scene content as part of scaffold maintenance.
