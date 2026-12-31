# Documentation Index

English | [中文](README.zh.md)

This index routes contributors to the project's human-facing guides. Each in-scope document is maintained as an English source, a Simplified Chinese counterpart, and a generated consistency record.

## Start here

- [Project README](../README.md): the product overview, retained prototype captures, quick start, repository map, and engineering standards.
- [Contributing](../CONTRIBUTING.md): local setup, change workflow, documentation requirements, and review process.
- [Governance](../GOVERNANCE.md): roles, branch model, merge gates, and administrator bypass policy.
- [Security](../SECURITY.md): how to report vulnerabilities privately.

## Design and implementation

- [UI mockup guide](ui-mockup.md): landscape routes, components, themes, tokens, review controls, and artwork provenance.
- [Shader preview guide](shader-preview.md): the separate `?preview=shader` scene, its three-tone cel materials with large-scale pigment wash, soft-filtered directional cast and received shadows, the restrained outline and layered handmade-paper composite pass, controls, code map, and verification limits.
- [Development guide](development.md): local commands, the Stage 1 default entry and previews, web scaffold, dependencies, browser verification, and the Blender workflow.
- [Literature corpus and narrative data model](data-model.md): pinned source, imported text structure, JSON Schema, empty template, and extension boundaries.
- [Asset data model](asset-data-model.md): implemented three-layer asset data — type catalog, per-courtyard placement lists, evidence kinds, model and LOD registration, coordinate frame, and validation.
- [Asset code registry](asset-code-registry.md): business code grammar, category prefixes, registry file, assignment rules, and current coverage.
- [Asset fill rules](asset-fill-rules.md): ordering after textual extraction, record template, validation rules, status flow, and candidate reference list.
- [Asset production pipeline (planning baseline)](asset-production-pipeline.md): settled planning baseline for the seven-stage courtyard and garden pipeline with stage gates, shared elevation and water base, blockout batch, Y2 pilot, shared-type and hero-model rules, runtime chunking, performance budgets, and the milestone acceptance baseline.
- [Asset production prerequisite decisions](asset-prerequisite-decisions.md): recorded decisions on interim art direction, white-model assumptions, v0.5-authority water handling, garden legacy items, type dimensions, evidence coverage, instance budget, and unreferenced-type scope.
- [Garden plan v0.5 (finalized)](garden-plan/README.md): imported v0.5 garden plan package, provenance, authority and conflict precedence, coordinate and assembly conventions, and remaining package-level open items.
- [Bilingual documentation contract](i18n/README.md): the three-file pairing model, scope, translation rules, and consistency records.
- [Screenshot manifest](assets/manifest.json): source, author, license, capture viewport, route, theme, byte counts, and checksums for the documentation captures, including the retained prototype screenshots and the registered Stage 1 functional-verification captures.

## Feature development planning (stage 1)

The following proposal-only suite is the planning baseline for the "feature development" workstream. It currently covers only stage 1, roaming and simple interactions; later directions keep extension boundaries only. The implemented default entry, Stage 1 module map, verification commands, and current limits are documented in the [web interface guide](../src/README.md), [validation and browser tooling guide](../scripts/README.md), and [development guide](development.md); this planning set remains the reference for Stage 1 scope and contracts.

- [Feature development planning overview](feature-development/README.md): status, scope, document map, and GitHub tracking.
- [Scope and extension boundaries](feature-development/01-scope-and-boundaries.md): what feature development owns in stage 1, non-goals, and boundaries for later directions.
- [Functional architecture](feature-development/02-architecture.md): layers, runtime flow, modules, design rules, and extension points.
- [Stage 1 functional specification](feature-development/03-stage1-functional-specs.md): Must requirements, acceptance signals, and the reference acceptance script.
- [Data and content contracts](feature-development/04-content-contracts.md): sources of truth, identifiers, content vocabulary, coordinates, settings, and validation.
- [Quality, delivery and decisions](feature-development/05-quality-delivery-decisions.md): quality baseline, verification, definition of done, milestones, work packages, risks, and open decisions.
- [Functional sandbox design and development](feature-development/06-dev-sandbox.md): the development-owned minimal 3D environment for running and accepting stage 1 before formal level design — purpose, topology, placeholders, build approach, acceptance, and limits.
- [Stage 1 acceptance report](feature-development/stage1-acceptance-report.md): software acceptance evidence for FD-M1 and FD-M2 on the `testOnly` functional verification environment, covering requirement results, automated runs, baselines, and limits.

## Directory guides

| Path | Local guide |
| --- | --- |
| `src/` | [Web interface README](../src/README.md) explains the Stage 1 default entry, module map, retained mockup themes and routes, and local verification. |
| `scripts/` | [Validation and browser tooling README](../scripts/README.md) maps the bilingual and policy checks, Stage 1 browser harnesses, prerequisites, and artifacts. |
| `blender/` | [Blender workspace README](../blender/README.md) describes the source and runtime-export layout and handoff expectations. |
| `public/images/ui/` | [UI artwork README](../public/images/ui/README.md) summarizes the generated illustrations and their provenance manifest. |
| `docs/garden-plan/` | [Garden plan guide](garden-plan/README.md) explains the imported v0.5 final package, provenance, and coordinate conventions. |

## Agent handbooks

Human guides above are paired across languages. Agent handbooks are English-only and live beside the work they govern.

| Handbook | Scope |
| --- | --- |
| [Root AGENTS.md](../AGENTS.md) | Project-wide precedence, non-negotiable rules, working loop, and repository management. |
| [docs/AGENTS.md](AGENTS.md) | Documentation pairing, translation, and documentation-asset rules. |
| [src/AGENTS.md](../src/AGENTS.md) | Stage 1 runtime, web scaffold, retained UI mockup, icon usage, and verification rules. |
| [scripts/AGENTS.md](../scripts/AGENTS.md) | Validator responsibilities, browser harness rules, and failure-path testing. |
| [blender/AGENTS.md](../blender/AGENTS.md) | Blender inspection, modeling, export, and provenance. |
| [public/images/ui/AGENTS.md](../public/images/ui/AGENTS.md) | Generated illustration provenance and manifest maintenance. |

## Maintaining documentation

- Update the English file, its Chinese counterpart, and the regenerated record together. Never hand-edit `.i18n.yaml` hashes.
- Every `README.md` at any directory depth is in scope for pairing. Add its siblings in the same change.
- Follow [docs/AGENTS.md](AGENTS.md) for scope, terminology, structural parity, and validation commands.
