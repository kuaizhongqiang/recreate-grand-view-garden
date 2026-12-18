# Documentation Index

English | [中文](README.zh.md)

This index routes contributors to the project's human-facing guides. Each in-scope document is maintained as an English source, a Simplified Chinese counterpart, and a generated consistency record.

## Start here

- [Project README](../README.md): the product overview, real interface captures, quick start, repository map, and engineering standards.
- [Contributing](../CONTRIBUTING.md): local setup, change workflow, documentation requirements, and review process.
- [Governance](../GOVERNANCE.md): roles, branch model, merge gates, and administrator bypass policy.
- [Security](../SECURITY.md): how to report vulnerabilities privately.

## Design and implementation

- [UI mockup guide](ui-mockup.md): landscape routes, components, themes, tokens, review controls, and artwork provenance.
- [Shader preview guide](shader-preview.md): the separate `?preview=shader` scene, its three-tone cel materials with large-scale pigment wash, soft-filtered directional cast and received shadows, the restrained outline and layered handmade-paper composite pass, controls, code map, and verification limits.
- [Development guide](development.md): local commands, web scaffold, dependencies, verification, and the Blender workflow.
- [Literature corpus and narrative data model](data-model.md): pinned source, imported text structure, JSON Schema, empty template, and extension boundaries.
- [Bilingual documentation contract](i18n/README.md): the three-file pairing model, scope, translation rules, and consistency records.
- [README screenshot manifest](assets/manifest.json): source, author, license, capture viewport, route, theme, byte counts, and checksums for the two documentation captures.

## Directory guides

| Path | Local guide |
| --- | --- |
| `src/` | [Web interface README](../src/README.md) explains the entry point, themes, routes, components, and local verification. |
| `scripts/` | [Validation scripts README](../scripts/README.md) maps the bilingual and policy checks and their tests. |
| `blender/` | [Blender workspace README](../blender/README.md) describes the source and runtime-export layout and handoff expectations. |
| `public/images/ui/` | [UI artwork README](../public/images/ui/README.md) summarizes the generated illustrations and their provenance manifest. |

## Agent handbooks

Human guides above are paired across languages. Agent handbooks are English-only and live beside the work they govern.

| Handbook | Scope |
| --- | --- |
| [Root AGENTS.md](../AGENTS.md) | Project-wide precedence, non-negotiable rules, working loop, and repository management. |
| [docs/AGENTS.md](AGENTS.md) | Documentation pairing, translation, and documentation-asset rules. |
| [src/AGENTS.md](../src/AGENTS.md) | Web scaffold, UI mockup, icon usage, and verification rules. |
| [scripts/AGENTS.md](../scripts/AGENTS.md) | Validator responsibilities and failure-path testing. |
| [blender/AGENTS.md](../blender/AGENTS.md) | Blender inspection, modeling, export, and provenance. |
| [public/images/ui/AGENTS.md](../public/images/ui/AGENTS.md) | Generated illustration provenance and manifest maintenance. |

## Maintaining documentation

- Update the English file, its Chinese counterpart, and the regenerated record together. Never hand-edit `.i18n.yaml` hashes.
- Every `README.md` at any directory depth is in scope for pairing. Add its siblings in the same change.
- Follow [docs/AGENTS.md](AGENTS.md) for scope, terminology, structural parity, and validation commands.
