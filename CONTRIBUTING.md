# Contributing

English | [中文](CONTRIBUTING.zh.md)

Thank you for helping the Grand View Garden project build solid repository foundations, documentation, and eventually 3D scenes.

## Collaboration Expectations

- Discuss ideas on their merits, ground disagreements in evidence, and explain trade-offs and impact.
- Respect the current stage: the planning documents are not finished, and unapproved ideas stay proposals.
- Do your own basic checks before submitting; review is shared quality control, not a substitute for author due diligence.
- Never expose secrets, personal data, or undisclosed security details in public issues, PRs, commits, or logs.
- Follow the project conventions: formal content must not use emoji, and interface icons come from a free, licensed vector library (currently Lucide, ISC).

## Local Setup

Web development requires Git, Node.js 22.12 or newer, and npm. The optional browser verification suites also need a locally installed desktop Microsoft Edge or Google Chrome on Windows; Playwright Core is a dev-only dependency and does not download a browser. The GitHub CLI is optional for issue and pull request operations. Blender is needed only when authoring models; the web scaffold runs without it.

```text
node --version
npm ci
npm run dev
```

Build or preview the production bundle:

```text
npm run build
npm run preview
```

Run verification:

```text
npm test
npm run check
```

`npm run check` runs the TypeScript check, bilingual documentation check, and repository policy check. To check one rule family only, run `npm run check:docs` or `npm run check:repo`; run `npm run typecheck` for TypeScript alone. The default entry runs the Stage 1 first-person functional verification environment; `?preview=mockup#/start` retains the UI mockup, and `?preview=shader` retains the shader preview. See the [web interface guide](src/README.md) for the Stage 1 module map and previews, the [UI mockup guide](docs/ui-mockup.md) for routes, components, themes, tokens, and artwork provenance, and the [development guide](docs/development.md) for the file layout, dependencies, browser verification, and Blender workflow.

The Stage 1 browser verification suites are local checks and are not part of required CI. They require an installed desktop Edge or Chrome; run `npm run test:e2e`, `npm run test:reliability`, `npm run test:a11y`, `npm run test:smoke`, or `npm run test:perf`. See the [validation and browser tooling guide](scripts/README.md) for prerequisites, options, and artifacts.

## Change Workflow

1. Search existing issues. For a new problem or proposal, use a repository issue form and explain the desired outcome, context, and scope.
2. Create a branch from the latest `main`: `<type>/<issue>-<slug>`. Use `docs`, `feat`, `fix`, `chore`, `ci`, `test`, or `refactor` as `type`.
3. Keep changes small and focused. When a human-facing document changes, update the English file, Chinese `.zh.md` counterpart, and regenerated `.i18n.yaml` record together; update tests and templates as needed.
4. Run `npm test` and `npm run check` locally.
5. Push the branch and open a pull request following the [PR template](.github/PULL_REQUEST_TEMPLATE.md), linking the issue with `Closes #<issue>`.
6. Address review comments and resolve discussions. Once required checks and reviews are satisfied, a maintainer merges with squash.

## Commit Messages

Commit messages and the final PR title follow Conventional Commits:

```text
<type>(<scope>): <summary>
```

- `type` is `docs`, `feat`, `fix`, `chore`, `ci`, `test`, `refactor`, or `revert`.
- `scope` is optional; current scopes include `repo`, `docs`, `skills`, `ci`, `web`, `ui`, and `blender`, with future scopes added per module.
- The summary states the outcome clearly and may be written in Chinese or English. Mark breaking changes with `!` and explain migration in the body.

The repository uses squash merging only, so the PR title becomes the final commit subject and must be clear and follow this format.

## Documentation Requirements

Human-facing documentation is maintained as three sibling files: the English source `foo.md`, the Chinese counterpart `foo.zh.md`, and the generated consistency record `foo.i18n.yaml`. The in-scope corpus is the root [README.md](README.md), `CONTRIBUTING.md`, `GOVERNANCE.md`, and `SECURITY.md`, plus every directory-level `README.md` and every Markdown document under `docs/`. Do not merge while only one language is updated, and do not hand-edit hash values.

Put the language switcher immediately after the H1 (`English | [中文](foo.zh.md)` in English and `[English](foo.md) | 中文` in Chinese). The two files must mirror heading hierarchy, fenced code, table dimensions, list shape, and semantic link targets; links to in-scope documents use `.md` on the English side and `.zh.md` on the Chinese side. Follow the full [bilingual documentation contract](docs/i18n/README.md), including terminology and typography guidance. [AGENTS.md](AGENTS.md) is the root English-only handbook for AI agents; scoped paths may carry their own `AGENTS.md`, and files under `.agents/` are pointers to the applicable handbook. Single-file GitHub UI templates under `.github/` sit outside the pairing corpus. Do not rewrite the canonical English legal text in `LICENSE`.

After both language sides agree, run `npm run i18n:record -- <source.md>`, then `npm run check:docs` and `npm run check`. A green pairing gate confirms file completeness, mirrored structure, link locales, and recorded hashes; review still owns translation accuracy and naturalness. If a pair is incomplete, keep the PR in Draft. The PR title uses one language, the PR body includes Chinese and English summaries, and issues or review discussions may use Chinese or English.

## Assets and Licensing

Submit only original, public-domain, clearly MIT-compatible, or otherwise properly licensed content. Every new asset must record its source, author, license, and modifications in the PR; once an asset manifest exists, it must also be registered there. Generated UI artwork must include its prompt, model, generation mode, license, dimensions, and checksum in `public/images/ui/manifest.json`. Never submit textures, fonts, music, scanned models, film stills, or extracted game assets of unknown origin. Blender source files and exports are assets: record their source, author, license, modifications, and the Blender version used. Before adding a dependency, explain its necessity, license, and maintenance status; avoid large dependencies for small features.

## Review and Merge

Every change enters `main` through a pull request. Before merging, it needs at least one approval from another reviewer, code owner approval, all discussions resolved, both required checks `bilingual-docs` and `repository-policy` passing, and the branch up to date with `main`. Only squash merges are allowed; force-pushes, deletion of `main`, and bypassing required checks are prohibited. See [GOVERNANCE.md](GOVERNANCE.md) for the complete rules and the administrator recovery bypass.

## Issues and Security

Raise bugs, feature proposals, documentation problems, and usage questions through the issue forms. Do not mix several unrelated topics in one issue. Never report security problems publicly; follow [SECURITY.md](SECURITY.md) instead.

## Getting Help

If a process or document is unclear, open a focused question issue describing what you tried and where you got stuck. Maintainers will clarify the rule first, then decide whether the documentation or templates need changes.
