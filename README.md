# Grand View Garden

English | [中文](README.zh.md)

An open-source project recreating the Grand View Garden from *Dream of the Red Chamber* with Three.js, exploring ink-wash 3D and cel-shaded art direction.

## Project Status

- Current stage: preparation and repository foundation work. The planning documents are still being written.
- Initial direction: build 3D scenes with Three.js, using ink-wash 3D and cel-shaded art direction.
- This repository does not yet contain a runnable 3D scene, an approved planning baseline, or a published release.
- Human-facing documentation uses paired files (`.md`, `.zh.md`, `.i18n.yaml`). Agent-facing files in `AGENTS.md` and `.agents/` are English-only. The project uses the MIT License.

## Initial Direction

| Topic | Current convention | Status |
| --- | --- | --- |
| 3D scenes | Three.js | Initial technology choice; not implemented |
| Art direction | Ink-wash 3D and cel-shaded rendering | Initial direction; not finalized |
| Documentation language | Human docs: `.md` + `.zh.md` + `.i18n.yaml`; agent files: English-only | In effect |
| Open-source license | MIT | In effect |

The planning documents are not finished. Until a planning baseline is reviewed and approved, ideas, discussions, and drafts must not be presented as settled design specifications.

## Repository Map

- [AGENTS.md](AGENTS.md): the only agent handbook (English-only, for AI agents).
- [CONTRIBUTING.md](CONTRIBUTING.md): how to raise issues, submit changes, and pass the gates.
- [GOVERNANCE.md](GOVERNANCE.md): branch model, review requirements, merge rules, and how to change them.
- [SECURITY.md](SECURITY.md): how to report security problems privately.
- [Bilingual documentation contract](docs/i18n/README.md): the three-file pairing model, language switchers, structural parity, and consistency records.
- [Bilingual documentation skill](.agents/skills/bilingual-docs/SKILL.md): a pointer-only entry that routes agents to `AGENTS.md`; it contains no independent rules.
- [Repository management skill](.agents/skills/repo-management/SKILL.md): a pointer-only entry that routes agents to `AGENTS.md`; it contains no independent rules.
- [Repository Gate workflow](.github/workflows/repository-gate.yml): automated bilingual pairing and policy checks on pull requests and `main`.
- [PR template](.github/PULL_REQUEST_TEMPLATE.md) and [issue forms](.github/ISSUE_TEMPLATE/config.yml): context required for every collaboration.
- [MIT License](LICENSE): the legal terms that apply to this project.

## Local Checks

The repository currently contains only governance and validation tooling, with no runtime dependencies to install. Node.js 22 or newer is required:

```text
npm test
npm run check
```

`npm test` runs the validator test suite. `npm run check` validates the bilingual pairing corpus, the English agent handbook and pointer-only skill rule, and the required repository policy files. After editing a translated document, bring both sides into agreement, run `npm run i18n:record -- <source.md>`, then run the checks again. See the [bilingual documentation contract](docs/i18n/README.md).

## Contributing

Before starting, read [CONTRIBUTING.md](CONTRIBUTING.md) and [GOVERNANCE.md](GOVERNANCE.md). If you use an AI coding agent, tell it to read [AGENTS.md](AGENTS.md) first. The `main` branch is protected. Every change goes through a pull request linked to an issue, passes review and automated checks, and enters the trunk as a squash merge.

## License

This project is released under the [MIT License](LICENSE), copyright `kuaizhongqiang`. The `LICENSE` file keeps the standard English legal text without translation or alteration. If any explanation conflicts with `LICENSE`, `LICENSE` controls.

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
