# Validation scripts agents handbook

This directory-level handbook owns rules for repository automation and its tests. Read the [root agent handbook](../AGENTS.md) first; its non-negotiable rules still apply. The human-facing local guide is [scripts/README.md](README.md). The documentation contract is owned by [docs/AGENTS.md](../docs/AGENTS.md#bilingual-documentation), and contributor workflow lives in [CONTRIBUTING.md](../CONTRIBUTING.md).

## Validator responsibilities

- `bilingual-docs.mjs` discovers in-scope human documents, validates sibling files, language switchers, structural parity, localized links, and generated consistency records. In-scope sources are the root governance documents, every `README.md` at any depth, and every Markdown document under `docs/`.
- `repository-policy.mjs` validates required files, locked dependencies, workflow pinning, emoji bans, all root and directory-level `AGENTS.md` handbooks, skill pointers, web scaffold files, and required UI assets.
- `check-bilingual-docs.mjs` and `check-repository-policy.mjs` are the CLI entry points used by `npm run check` and CI. Keep their exported helpers usable by tests and by each other.
- `scripts/tests/` contains the Node test suite. It includes repository-level policy checks, bilingual-validator unit and failure-path tests, and UI/design-token tests.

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
