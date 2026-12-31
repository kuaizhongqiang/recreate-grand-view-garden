# Validation scripts agents handbook

This directory-level handbook owns rules for repository automation, local browser verification harnesses, and their tests. Read the [root agent handbook](../AGENTS.md) first; its non-negotiable rules still apply. The human-facing local guide is [scripts/README.md](README.md). The documentation contract is owned by [docs/AGENTS.md](../docs/AGENTS.md#bilingual-documentation), and contributor workflow lives in [CONTRIBUTING.md](../CONTRIBUTING.md).

## Validator responsibilities

- `bilingual-docs.mjs` discovers in-scope human documents, validates sibling files, language switchers, structural parity, localized links, and generated consistency records. In-scope sources are the root governance documents, every `README.md` at any depth, and every Markdown document under `docs/`.
- `repository-policy.mjs` validates required files, locked dependencies, workflow pinning, emoji bans, all root and directory-level `AGENTS.md` handbooks, skill pointers, web scaffold files, and required UI assets.
- `check-bilingual-docs.mjs` and `check-repository-policy.mjs` are the CLI entry points used by `npm run check` and CI. Keep their exported helpers usable by tests and by each other.
- `scripts/tests/` contains the Node test suite. It includes repository-level policy checks, bilingual-validator unit and failure-path tests, UI/design-token tests, asset data schema, registry, collation, placement, and failure-path tests, and Stage 1 content contract, input, world, settings, UI, and integration tests.
- Asset data validation lives in `asset-data.mjs` with CLI entry point `check-asset-data.mjs`. The checked-in data under `data/assets/` is generated in order by `extract-asset-evidence.mjs`, `build-asset-catalog.mjs`, and `seed-asset-placements.mjs`; tests assert deterministic regeneration and exercise rejected inputs (dangling `assetId`, `text` without `sourceRefs`, coordinates outside `local_core`, duplicate IDs, missing `frame`, incomplete `fill` evidence, missing quotes, registry corruption, and incomplete opening fit rules). Do not hand-edit generated asset data or registry codes that are already referenced; regenerate through the scripts or add new codes only.

## Browser verification harnesses

- `scripts/e2e/stage1-e2e.mjs` is the main Stage 1 acceptance walkthrough from the default entry: loading, Start, roaming, doorway and road-list travel, dialogue and inspection, settings, pause, return, and end journey. It writes a JSON report and best-effort failure captures under `test-results/`.
- `scripts/e2e/stage1-reliability.mjs` covers failure paths and recovery: missing or unreadable content and retry, travel failure, repeated travel and input cleanup, corrupt or unavailable settings storage, WebGL failure, and memory trends.
- `scripts/e2e/stage1-accessibility.mjs` covers keyboard operability, focus order and restoration, dialog semantics, reduced-motion behavior, accessible names and states, and layout checks at `1280x720`, `1440x900`, and `1920x1080`.
- `scripts/e2e/static-smoke.mjs` serves the built `dist/` at the domain root and beneath the `/garden` prefix, checks relative asset and content URLs, and opens the Stage 1 entry plus the retained mockup and shader previews.
- `scripts/e2e/stage1-perf.mjs` collects loading, frame-time, scene-switch, and memory baselines at `1920x1080` and requires hardware WebGL; it refuses to run when `GVG_E2E_SOFTWARE=1` is set. Accepts `--samples=1` through `--samples=10`.
- `scripts/e2e/asset-measure.mjs` drives `?preview=measure` against a unit/LOD manifest at `1920x1080` on hardware WebGL, checks streaming and courtyard hysteresis against the baseline rules, and records `renderer.info` metrics, texture estimates, glb sizes, courtyard LOD0 export-set sizes, and frame samples in `test-results/asset-measure-report.json`. Placement instance and scatter counts come only from instanced meshes (`EXT_mesh_gpu_instancing` / `InstancedMesh`) and `scatter`-named nodes; structural meshes are excluded, and manifest `instances` declarations are reconciled against observed values. Without `--fixture`, a missing manifest reports the #97, #99, and #101 artifacts as missing dependencies; `--fixture` generates ephemeral glb fixtures with both structural and scatter meshes under `test-results/` for self-testing and never commits or reports them as baseline evidence.
- `scripts/e2e/static-server.mjs`, `scripts/e2e/browser.mjs`, and `scripts/e2e/checks.mjs` are shared helpers for the prefixed local static server, optional extra URL mounts, installed-browser launch, CLI parsing, scenario reporting, diagnostics, and failure artifacts. Reuse them instead of duplicating harness plumbing.
- `scripts/e2e/stage1-captures.mjs` is an optional documentation-capture helper for the registered Stage 1 screenshots and manifest entries. Run it only as part of a scoped documentation-asset change; do not treat its output as test evidence.

The browser suites run from the repository root:

```text
npm run test:e2e
npm run test:reliability
npm run test:a11y
npm run test:smoke
npm run test:perf
npm run test:measure
```

Each `test:*` script builds `dist/` first and then runs the matching harness against the built files. They require Node.js 22.12.0 or newer and a locally installed desktop Microsoft Edge or Google Chrome on Windows. `playwright-core` is a development-only Apache-2.0 dependency used to drive that browser; it does not download a browser or add runtime code. Edge is the default; pass `-- --browser=chrome` to select Chrome (or use `GVG_E2E_BROWSER` where a helper reads it), or set `GVG_BROWSER_PATH` to another installed executable. Reports, screenshots, and HTML failure captures go under gitignored `test-results/`. These suites are local checks and are not part of required CI.

### Browser harness rules

1. Prefer deterministic condition waits on application state, DOM conditions, or events over fixed sleeps. Use a bounded delay only where a documented transient state must be observed and no condition is available.
2. Hardware WebGL is the default. `GVG_E2E_SOFTWARE=1` is an explicit software-WebGL opt-in for non-performance harnesses; `stage1-perf.mjs` must remain hardware-only, and software measurements must never be reported as hardware performance evidence.
3. Tests must not write application content or production data. Keep browser storage isolated to temporary contexts, and never mutate checked-in content, settings fixtures, or documentation captures from a harness.
4. Do not call real services, use credentials, add accounts, or make external network requests from tests. Local `dist/` and the shared loopback static server are the only application origin.
5. Never commit `test-results/` artifacts, add downloaded browsers, hide failures with retries, or weaken assertions to make a run pass. Fix the product or harness root cause.
6. Keep the `--browser=edge|chrome` contract, report names, exit codes, and shared helpers consistent when adding or changing harnesses. A failed check must exit non-zero after writing its diagnostics.

## Changing validators

1. Start from the failing behavior or the new contract. Add a test that passes for valid input and a test that fails for the rejected case before changing the implementation.
2. Fix the validator at the root cause. Never weaken, skip, rename, or delete a check to make a change pass. Never suppress errors by special-casing a repository path unless the contract explicitly excludes it.
3. Keep nested `AGENTS.md` files legal and English-only, while `.agents/` remains pointer-only skill stubs. A skill pointer may target any repository `AGENTS.md` but must resolve to an existing file and an existing H2 anchor.
4. Treat every directory-level `README.md` as human documentation: it needs `.md`, `.zh.md`, and generated `.i18n.yaml` siblings. Do not add an exception that lets a local README bypass the pair.
5. Use Node.js built-ins and the existing scripts' style. Helpers are plain ESM modules; do not add dependencies for a validator change.
6. When a validation contract changes, update [docs/AGENTS.md](../docs/AGENTS.md), [CONTRIBUTING.md](../CONTRIBUTING.md), [docs/i18n/README.md](../docs/i18n/README.md), and the affected bilingual records in the same change.
7. Keep tests isolated in temporary directories or copies of the repository. Never mutate the live working tree from a test, and never invoke GitHub mutations from tests.

## Local verification

Run these from the repository root:

```text
npm test
npm run check
npm run build
```

`npm test` runs all Node tests, including the checked-in repository policy and bilingual corpus tests. `npm run check` runs TypeScript, bilingual documentation, and repository policy checks. `npm run build` runs typechecking and writes the production bundle. Report only commands actually executed. CI runs the locked install, the test suite, the build, and the full check in the `repository-policy` job, and runs the bilingual check in the `bilingual-docs` job.

The asset-data test fixture copies repository data with a recursive `readdirSync`/`copyFileSync` helper instead of `fs.cpSync`, because Node 24.14.0 on Windows crashes natively when `fs.cpSync` copies Chinese-named paths. Do not reintroduce `fs.cpSync` there or require an uncommitted preload workaround; `npm test` must pass on Windows with Node 22.12 or newer, including Node 24.14.0.

Run the relevant `npm run test:*` browser suites when changing Stage 1 runtime code or the harnesses. They are local checks: CI does not install browsers or run them. Report the browser channel, WebGL mode, result, and the report path from `test-results/` for each suite actually run.
