# Validation and Policy Tooling

English | [中文](README.zh.md)

The `scripts/` directory contains the dependency-free Node.js validators and tests that keep documentation, governance, and UI assets consistent. They run locally through npm and in the required Repository Gate jobs.

## Scripts

| Path | Purpose |
| --- | --- |
| `scripts/bilingual-docs.mjs` | Discover in-scope human docs; validate language switchers, links, structural parity, and generated consistency records. |
| `scripts/check-bilingual-docs.mjs` | CLI for checking, listing, and recording bilingual pairs. |
| `scripts/repository-policy.mjs` | Validate required files, locked dependencies, workflow pins, emoji bans, layered agent handbooks, skill pointers, and UI assets. |
| `scripts/check-repository-policy.mjs` | CLI entry point for the repository policy check. |
| `scripts/tests/` | Node test suites for bilingual docs, repository policy, UI tokens and artwork metadata, and documentation captures. |

## Commands

Run these from the repository root:

```text
npm test
npm run check
npm run check:docs
npm run check:repo
npm run i18n:record -- README.md
npm run build
```

`npm test` runs every Node test, including the checked-in policy and corpus assertions. `npm run check` combines TypeScript, bilingual documentation, and repository policy checks. `npm run i18n:record -- <source.md>` regenerates only the named pair record after both language files are updated.

## What is checked

- Bilingual pairs: the root governance documents, every `README.md` at any depth, and every Markdown file under `docs/` must exist as `.md`, `.zh.md`, and `.i18n.yaml` with mirrored structure and matching hashes.
- Layered handbooks: every `AGENTS.md` at any depth must be valid English prose, with Chinese allowed only inside inline code or fenced examples. `.agents/` may contain only pointer-only skill stubs whose targets resolve to an existing handbook H2.
- Repository policy: required files, MIT metadata, dependency and build scripts, workflow action pins, read-only workflow permissions, and no-emoji rules must remain intact.
- UI integrity: tests verify route definitions, theme-token parity, token usage, manifest checksums, prompt provenance, and theme variants.

## Changing checks

- Add both a passing case and a failing case for every new validator behavior.
- Fix a failing gate at its root cause; never delete a test, weaken a validator, or suppress an error for a specific path.
- Keep tests isolated in temporary directories or repository copies so they never mutate the working tree.
- Update the [documentation contract](../docs/AGENTS.md) and contributor guidance in the same change when the contract changes.

## Related guides

- [Contributing guide](../CONTRIBUTING.md): change workflow, commit format, and review expectations.
- [Documentation contract](../docs/i18n/README.md): the full three-file pairing rules.
- [Development guide](../docs/development.md): local setup, dependencies, and verification.
- [scripts/AGENTS.md](AGENTS.md): agent-facing rules for validator maintenance.
