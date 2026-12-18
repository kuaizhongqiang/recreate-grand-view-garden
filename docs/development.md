# Development

English | [中文](development.zh.md)

This guide covers the minimal web scaffold and the role of Blender in agent-assisted modeling. It does not define scene content, art direction, or an approved planning baseline.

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

## Current scaffold

The page is intentionally limited to a neutral placeholder note and an empty Three.js viewport. There are no garden, architecture, character, or other scene assets, and the neutral placeholder colors are not final art direction.

| Path | Role |
| --- | --- |
| `index.html` | HTML shell and placeholder note |
| `src/main.ts` | TypeScript entry point |
| `src/viewport.js` | Plain JavaScript viewport setup, checked through JSDoc |
| `src/styles.css` | Neutral layout styles |
| `vite.config.ts` | Vite build configuration |
| `tsconfig.json` | TypeScript and JavaScript typechecking configuration |
| `blender/` | Reserved location for editable Blender source assets |
| `public/models/` | Reserved location for runtime model exports served by Vite |

TypeScript also checks the plain JavaScript file because `tsconfig.json` enables `allowJs` and `checkJs`. Keep new plain JavaScript modules typed with JSDoc rather than disabling those checks.

## Dependencies

| Package | Kind | Purpose | License |
| --- | --- | --- | --- |
| `three` | runtime | Three.js renderer for the empty viewport | MIT |
| `vite` | development | Development server and production bundling | MIT |
| `typescript` | development | TypeScript and JSDoc typechecking | Apache-2.0 |
| `@types/three` | development | TypeScript declarations for Three.js | MIT |

Exact resolved versions are recorded in `package.json` and `package-lock.json`. Add a dependency only with a clear need, license, and maintenance rationale in the pull request; do not add a large package for a small feature.

## Verification

```text
npm test
npm run check
npm run build
```

`npm test` runs the validator test suite. `npm run check` runs the TypeScript check, bilingual documentation check, and repository policy check. The production build is an additional verification step. CI installs the locked dependencies and checks the build in the `repository-policy` job.

## Blender modeling workflow

Blender is the agent-facing intermediary for 3D modeling. The repository skill entry [`.agents/skills/blender-modeling/SKILL.md`](../.agents/skills/blender-modeling/SKILL.md) is a pointer to the complete [Blender modeling rules](../AGENTS.md#blender-modeling) in `AGENTS.md`.

The working convention is to keep editable `.blend` sources and any reproducible modeling scripts under `blender/`, then publish reviewed runtime exports as glTF 2.0 binary (`.glb`) under `public/models/`. This is a scaffold convention, not an approved asset list or final art specification.

Before changing a model, inspect the live scene and take a visual baseline. Make scoped edits in Blender, check geometry and framing with scene data and rendered views, save the source, and verify the exported model before reporting completion. Live agent sessions use the `mcp__blender__*` tools when available; paid generators require explicit approval. The core rules live in [AGENTS.md](../AGENTS.md#blender-modeling), not in the pointer skill. Do not commit test models or scene content as part of scaffold maintenance.
