# Validation, Policy, and Browser Verification Tooling

English | [中文](README.zh.md)

The `scripts/` directory contains the dependency-free Node.js validators and tests that keep documentation, governance, UI assets, and Stage 1 content contracts consistent, plus local browser harnesses that verify the built Stage 1 environment. Validators and their Node tests run locally through npm and in the required Repository Gate jobs; the browser harnesses are local checks and are not part of required CI.

## Scripts

| Path | Purpose |
| --- | --- |
| `scripts/bilingual-docs.mjs` | Discover in-scope human docs; validate language switchers, links, structural parity, and generated consistency records. |
| `scripts/check-bilingual-docs.mjs` | CLI for checking, listing, and recording bilingual pairs. |
| `scripts/repository-policy.mjs` | Validate required files, locked dependencies, workflow pins, emoji bans, layered agent handbooks, skill pointers, and UI assets. |
| `scripts/check-repository-policy.mjs` | CLI entry point for the repository policy check. |
| `scripts/asset-data.mjs` | Dependency-free JSON Schema subset validator and cross-record checks for asset catalogs, the code registry, collation output, placement seeds, courtyard-local and garden-frame coordinates, evidence pointers, and opening fit rules. |
| `scripts/check-asset-data.mjs` | CLI entry point for the asset data check used by `npm run check` and `npm run check:assets`. |
| `scripts/extract-asset-evidence.mjs` | Search the pinned corpus by courtyard aliases, section hints, and item keywords; writes collation candidates and the collation report. |
| `scripts/build-asset-catalog.mjs` | Merge textual candidates and v0.5 courtyard objects into the asset catalog and allocate immutable business codes in the code registry. |
| `scripts/seed-asset-placements.mjs` | Convert v0.5 courtyard furniture, trees, rocks, planted areas, and bamboo points into per-scene placement seeds and the placement coverage report. |
| `scripts/tests/` | Node test suites for bilingual docs, repository policy, asset data contracts and failure paths, UI tokens and artwork metadata, documentation captures, and Stage 1 content, input, world, settings, UI, and integration behavior. |
| `scripts/e2e/stage1-e2e.mjs` | Main Stage 1 browser acceptance walkthrough from the default entry: loading, Start, roaming, doorway and road-list travel, placeholder dialogue and inspection, settings, pause, return, and end journey. |
| `scripts/e2e/stage1-reliability.mjs` | Local reliability harness for content and travel failures, retries, repeated travel and input cleanup, corrupt or unavailable settings storage, WebGL failure, and memory trends. |
| `scripts/e2e/stage1-accessibility.mjs` | Local keyboard and accessibility harness: focus order and restoration, dialog semantics, reduced motion, accessible names and states, and layout checks at `1280x720`, `1440x900`, and `1920x1080`. |
| `scripts/e2e/static-smoke.mjs` | Build smoke for the domain root and a `/garden` subpath: relative asset and content URLs, the Stage 1 entry, and the retained mockup and shader previews. |
| `scripts/e2e/stage1-perf.mjs` | Hardware-WebGL performance baseline: startup samples, frame timing, scene-switch timing, and memory and resource trends at `1920x1080`. |
| `scripts/e2e/asset-measure.mjs` | Hardware-WebGL glTF measurement harness for `?preview=measure`: loads a unit and LOD manifest, applies the streaming tiers and courtyard hysteresis, and records `renderer.info` metrics, per-view and per-unit `instanceCount`, `scatterDrawCalls`, and `scatterTriangles` (placement instances only, from instanced meshes and `scatter`-named nodes; structural meshes excluded), texture estimates, glb sizes, courtyard LOD0 export-set sizes, and frame samples at `1920x1080`; it reconciles manifest `instances` declarations against observed values and asserts the reference machine, frame-rate floor, aggregate, per-unit, terrain shared texture, courtyard instance and placement-triangle, export-set, and model-size budgets, and manifest provenance; it distinguishes flow (`measurementOk`), budget (`budgetOk`), and `baselineEvidence`, and reports missing #97, #99, and #101 artifacts while `--fixture` runs an ephemeral self-test with structural and scatter fixture meshes under `test-results/`. |
| `scripts/e2e/static-server.mjs` | Dependency-free local static server for `dist/`, optionally beneath a URL prefix or with extra mounts; shared by the smoke, Stage 1, and measurement harnesses. |
| `scripts/e2e/browser.mjs` | Shared launcher for an installed desktop Edge or Chrome, with `GVG_BROWSER_PATH` override and explicit software-WebGL opt-in. |
| `scripts/e2e/checks.mjs` | Shared reliability and accessibility harness for CLI parsing, scenarios, diagnostics, JSON reports, and failure captures. |
| `scripts/e2e/stage1-captures.mjs` | Optional documentation-capture helper for the registered Stage 1 screenshots and their asset manifest entries; it is not a verification suite. |

## Commands

Run these from the repository root:

```text
npm test
npm run check
npm run check:docs
npm run check:repo
npm run check:assets
npm run assets:extract
npm run assets:catalog
npm run assets:placements
npm run i18n:record -- README.md
npm run build
```

`npm test` runs every Node test, including the checked-in policy and corpus assertions and the Stage 1 unit and contract suites. `npm run check` combines TypeScript, bilingual documentation, repository policy, and asset data checks. `npm run i18n:record -- <source.md>` regenerates only the named pair record after both language files are updated. Required CI runs the locked install, `node --test`, the production build, and the full check in `repository-policy`, plus the documentation check in `bilingual-docs`.

## Browser verification

These commands build `dist/` first and run the matching harness against a locally served build:

```text
npm run test:e2e
npm run test:reliability
npm run test:a11y
npm run test:smoke
npm run test:perf
npm run test:measure
```

Prerequisites are Node.js 22.12 or newer and a locally installed desktop Microsoft Edge or Google Chrome on Windows. `playwright-core` is a development-only Apache-2.0 dependency maintained as part of Playwright; it drives the installed browser through its executable path, does not download a browser, adds no runtime or bundle code, and collects no telemetry. Edge is the default: pass `-- --browser=chrome` for example to `npm run test:e2e` to select Chrome, or set `GVG_BROWSER_PATH` to another installed executable. The `stage1-perf.mjs` harness also accepts `--samples=1` through `--samples=10`. The `asset-measure.mjs` harness accepts `--manifest=<url-path>` under `dist/` (default `/measurement/manifest.json`), `--fixture` for an ephemeral self-test, and `--sample-ms=<ms>`; it writes `test-results/asset-measure-report.json`, and without a manifest it records the missing #97, #99, and #101 artifacts. Manifest units may declare optional `instances` metadata (`count`, `scatterDrawCalls`, `scatterTriangles`), which the parser validates; when present it must equal the observed value and a mismatch fails the instance-match assertion, otherwise observed values are authoritative. The preview observes `instanceCount`, `scatterDrawCalls`, and `scatterTriangles` only from instanced meshes (`EXT_mesh_gpu_instancing` / Three.js `InstancedMesh`) and meshes under nodes whose names contain `scatter` (case-insensitive); structural meshes contribute zero. The per-type ≤ 400 instance cap and placement-list counts are owned by the courtyard placement and set-dressing write-back report; the measurement report records per-unit observed values as cross-check evidence. In artifact mode, `passed` requires all flow assertions, hardware WebGL, reference-machine match, aggregate frame budgets (triangles, draw calls, texture memory), the terrain shared texture set ≤ 64 MiB, per-unit triangle, draw-call (mesh/material-group estimate), and texture budgets, courtyard LOD0/LOD1 per-scene instance caps ≤ 400 and LOD0 placement triangle sum ≤ 24,000 from `scatterTriangles`, courtyard LOD0 export-set size ≤ 40 MiB, single glb size ≤ 8 MiB, the frame-rate floor (`avgFps >= 30` and `p95Ms <= 33.33`), and manifest `baseVersion`/`sourceRevision` provenance; `measurementOk` covers the runnable flow only, `budgetOk` covers budget assertions only (including glb and export-set size), and `baselineEvidence` is true only for an artifact-mode PASS with both. Fixture mode PASS is a self-test only and never baseline evidence. Fixture models are generated only under `test-results/` and are never committed or reported as baseline performance evidence.

Hardware WebGL is the default. Set `GVG_E2E_SOFTWARE=1` to opt in to software WebGL for non-performance checks; the performance baseline refuses to run in software mode because its numbers must come from a hardware renderer. Reports, screenshots, and HTML failure captures are written under gitignored `test-results/`; never commit them. The browser suites are local checks and are not part of required CI, which runs only Node checks and the build.

## What is checked

- Bilingual pairs: the root governance documents, every `README.md` at any depth, and every Markdown file under `docs/` must exist as `.md`, `.zh.md`, and `.i18n.yaml` with mirrored structure and matching hashes.
- Layered handbooks: every `AGENTS.md` at any depth must be valid English prose, with Chinese allowed only inside inline code or fenced examples. `.agents/` may contain only pointer-only skill stubs whose targets resolve to an existing handbook H2.
- Repository policy: required files, MIT metadata, dependency and build scripts, workflow action pins, read-only workflow permissions, and no-emoji rules must remain intact.
- UI integrity: tests verify route definitions, theme-token parity, token usage, manifest checksums, prompt provenance, and theme variants.
- Asset data inventory: tests validate the two asset schemas, code registry grammar, uniqueness and required keys, collation candidates, separate text and inferred evidence, ambiguous and doubtful items, placement seeds against `local_core` and known scenes, optional garden-frame placements against the master plan `boundary` and scene cores, fill reference paths and JSON pointers, evidence pointers and quotes for catalog and placements, model export path and source conventions with matching LOD suffixes, `lodSwitchDistance` bounds, opening fit coverage, and generator determinism, with failure cases for each rejected path.
- Stage 1 contracts and logic: the Node suites validate the content package and cross-record alignment, input contexts and movement mapping, collision and out-of-bounds recovery, settings defaults and recovery, UI view models, and integration paths.
- Browser suites: local Playwright Core runs cover the main Stage 1 acceptance journey, failure and recovery paths, keyboard accessibility, static-build smoke at the domain root and the `/garden` subpath for Stage 1 and the retained previews, loading, frame-time, and memory baselines, and the measurement preview with streaming tiers, LOD transitions, metrics, per-view and per-unit instance/scatter counts excluding structural meshes, manifest declaration reconciliation, frame samples, and baseline gate assertions (plus missing-artifact reporting).

## Changing checks

- Add both a passing case and a failing case for every new validator behavior.
- Fix a failing gate at its root cause; never delete a test, weaken a validator, or suppress an error for a specific path.
- Keep tests isolated in temporary directories or repository copies so they never mutate the working tree.
- Keep browser harnesses local: never commit `test-results/` artifacts, download or commit a browser, mutate application content, call real services, or use credentials.
- Prefer deterministic waits on state or DOM conditions to fixed sleeps; treat hardware WebGL as the default and software WebGL as an explicit opt-in; keep the performance harness hardware-only.
- Reuse shared harness plumbing in `scripts/e2e/`; when report names, options, or prerequisites change, update these guides in the same change.
- Update the [documentation contract](../docs/AGENTS.md) and contributor guidance in the same change when the contract changes.

## Related guides

- [Contributing guide](../CONTRIBUTING.md): change workflow, commit format, and review expectations.
- [Documentation contract](../docs/i18n/README.md): the full three-file pairing rules.
- [Development guide](../docs/development.md): local setup, dependencies, and verification.
- [Web interface guide](../src/README.md): default Stage 1 entry, module map, retained previews, and local test commands.
- [scripts/AGENTS.md](AGENTS.md): agent-facing rules for validator maintenance.
