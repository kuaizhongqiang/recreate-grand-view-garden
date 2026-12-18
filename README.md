# Grand View Garden

English | [中文](README.zh.md)

An open-source project recreating the Grand View Garden from *Dream of the Red Chamber* with Three.js, exploring ink-wash 3D and cel-shaded art direction. The web application runs on Vite with TypeScript, JavaScript, CSS, and HTML; Blender is the agent-facing modeling intermediary.

## Project Status

- Current stage: repository governance, collaboration infrastructure, the minimal web scaffold, and the first UI mockup are in place. The planning documents are still being written.
- The UI mockup is an interactive, landscape-only proposal for HTML and a future Windows shell. It includes four hash routes, the requested interface components, two complete themes, and original generated artwork. It does not yet contain a playable 3D scene, garden models, an approved planning baseline, a Windows wrapper, or a published release.
- Confirmed web stack: Vite + TypeScript + JavaScript + CSS + HTML.
- Modeling workflow: Blender is the agent-facing intermediary. No `.blend` sources or exported models have been committed yet.
- Human-facing documentation uses paired files (`.md`, `.zh.md`, `.i18n.yaml`). Agent-facing files in `AGENTS.md` and `.agents/` are English-only. The project uses the MIT License.

## Technology Direction

| Topic | Current convention | Status |
| --- | --- | --- |
| Web application | Vite + TypeScript + JavaScript + CSS + HTML | Confirmed stack; interactive UI mockup in place |
| 3D runtime | Three.js | Initial runtime direction; installed, with `src/viewport.js` retained; mockup does not mount it |
| 3D modeling | Blender as the agent-facing intermediary | Project skill and workflow documented; no assets yet |
| Art direction | Ink-wash 3D and cel-shaded rendering for scenes; Chinese lacquer-and-ink UI direction for the mockup | 3D direction remains initial; UI mockup is a review proposal |
| Documentation language | Human docs: `.md` + `.zh.md` + `.i18n.yaml`; agent files: English-only | In effect |
| Open-source license | MIT | In effect |

The planning documents are not finished. Until a planning baseline is reviewed and approved, ideas, discussions, and drafts must not be presented as settled design specifications.

## Repository Map

- [AGENTS.md](AGENTS.md): the only agent handbook (English-only, for AI agents).
- [CONTRIBUTING.md](CONTRIBUTING.md): how to raise issues, submit changes, and pass the gates.
- [GOVERNANCE.md](GOVERNANCE.md): branch model, review requirements, merge rules, and how to change them.
- [SECURITY.md](SECURITY.md): how to report security problems privately.
- [Development guide](docs/development.md): local commands, the web scaffold, dependencies, and the Blender workflow.
- [UI mockup guide](docs/ui-mockup.md): landscape routes, components, themes, tokens, artwork provenance, and the icon and no-emoji policy.
- [UI artwork manifest](public/images/ui/manifest.json): generated illustration prompts, model, checksums, and licenses.
- [Bilingual documentation contract](docs/i18n/README.md): the three-file pairing model, language switchers, structural parity, and consistency records.
- [Bilingual documentation skill](.agents/skills/bilingual-docs/SKILL.md): a pointer-only entry that routes agents to `AGENTS.md`; it contains no independent rules.
- [Repository management skill](.agents/skills/repo-management/SKILL.md): a pointer-only entry that routes agents to `AGENTS.md`; it contains no independent rules.
- [Blender modeling skill](.agents/skills/blender-modeling/SKILL.md): a pointer-only entry to the Blender modeling rules in `AGENTS.md`.
- [Repository Gate workflow](.github/workflows/repository-gate.yml): automated bilingual pairing, policy, test, and build checks on pull requests and `main`.
- [PR template](.github/PULL_REQUEST_TEMPLATE.md) and [issue forms](.github/ISSUE_TEMPLATE/config.yml): context required for every collaboration.
- [MIT License](LICENSE): the legal terms that apply to this project.

## Local Development

Node.js 22.12 or newer is required. Install the locked dependencies and start the Vite development server:

```text
npm ci
npm run dev
```

`npm run build` typechecks and writes production assets to `dist/`; `npm run preview` serves that build. `npm test` runs the validator suite, and `npm run check` runs the TypeScript, bilingual pairing, and repository policy checks. See the [development guide](docs/development.md) for the dependency list and Blender workflow.

The current page renders the landscape UI mockup. Use the top review bar to switch routes, themes, the token sheet, and component layers. The page is not a final game client and does not yet mount the Three.js viewport.

## Contributing

Before starting, read [CONTRIBUTING.md](CONTRIBUTING.md) and [GOVERNANCE.md](GOVERNANCE.md). If you use an AI coding agent, tell it to read [AGENTS.md](AGENTS.md) first. Formal project content must not use emoji; interface icons use the locked, ISC-licensed Lucide library. The `main` branch is protected. Every change goes through a pull request linked to an issue, passes review and automated checks, and enters the trunk as a squash merge.

## License

This project is released under the [MIT License](LICENSE), copyright `kuaizhongqiang`. The `LICENSE` file keeps the standard English legal text without translation or alteration. If any explanation conflicts with `LICENSE`, `LICENSE` controls.

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
