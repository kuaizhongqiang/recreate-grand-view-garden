# AGENTS.md

This is the single agent handbook for `kuaizhongqiang/recreate-grand-view-garden`. Read it completely before acting. Instructions for agents live only in this file. Every other agent-facing file, including each `.agents/skills/*/SKILL.md`, is a pointer to a section here and must not add rules, examples, checklists, references, or procedures.

## Project context

- The project is an open-source recreation of the Grand View Garden from *Dream of the Red Chamber* as 3D scenes.
- Initial technology direction: Three.js. Initial art direction: ink-wash 3D and cel-shaded rendering. Both are directions, not implemented features.
- Current stage: repository governance and collaboration infrastructure are in place; formal planning documents are not finished. Do not present unconfirmed roadmaps, scene lists, architectural layouts, character designs, numbers, or art specifications as settled decisions.
- Repository: `kuaizhongqiang/recreate-grand-view-garden`; visibility: public; default branch: `main`; license: MIT.
- Human-facing entry points are [CONTRIBUTING.md](CONTRIBUTING.md), [GOVERNANCE.md](GOVERNANCE.md), [SECURITY.md](SECURITY.md), and [README.md](README.md). Their Chinese counterparts use the `.zh.md` suffix. Read the relevant human-facing rules before changing repository process or gates.

## Precedence and the single-manual rule

1. A direct user instruction overrides repository guidance.
2. Live GitHub settings decide what is actually enforced. `GOVERNANCE.md` describes the human process; this file describes how an agent must operate inside it.
3. If files, scripts, or docs disagree with live GitHub settings, stop any write action that depends on the disputed rule, explain the difference, and do not guess or silently weaken a gate.
4. All concrete agent guidance belongs in this file. Put a new or changed rule here, never in a skill stub. `.agents/` may contain only `skills/<name>/SKILL.md` pointer files. Reference folders, notes, checklists, and helper Markdown under `.agents/` are forbidden. The repository-policy check enforces these rules.
5. Other agent-facing material must be English-only. In this file, quoted markers such as `**中文**` and fenced examples may contain Chinese characters; English prose is required everywhere else. No nested `AGENTS.md` or alternate agent manuals are allowed.

## Non-negotiable rules

1. **Keep human documentation paired.** Human-facing docs are maintained as English `.md`, Chinese `.zh.md`, and a `.i18n.yaml` consistency record. Never update only one language side and never hand-edit hash values. Fenced code must match byte-for-byte. See [Bilingual documentation](#bilingual-documentation).
2. **Respect agent-only files.** `AGENTS.md` is the only agent manual. Skill files are pointers only. Do not expand them into local procedures or add a second manual.
3. **Change `main` only through a pull request.** Never push directly to protected `main`, force-push, delete `main`, bypass failed or pending checks, fabricate a review, or change a required check to make your own change pass.
4. **Obtain authorization for side effects.** Read-only queries are always allowed. Creating or editing issues and PRs, posting comments, changing labels or assignees, submitting reviews, merging, deleting branches, rerunning workflows, and changing repository settings are external mutations. A direct user request to make and land a repository change authorizes the normal issue, branch, PR, check, and merge path for that change. Ruleset or settings changes, administrator bypass, closing unrelated items, and destructive cleanup still require explicit authorization unless the sole-maintainer merge rule below applies.
5. **Never impersonate a reviewer.** Agents may inspect a diff and report review findings or post authorized comments, but they must never submit an approving review on a human's behalf. Only an authorized human reviewer can approve.
6. **Label unfinished planning as unfinished.** Write new ideas as proposals or open questions, with assumptions, impact, and unresolved decisions. Do not turn drafts into approved scope, numbers, building plans, or art specifications.
7. **Keep assets and dependencies traceable.** Add only original, public-domain, properly licensed, or MIT-compatible content; record source, author, license, and modifications. Never commit assets extracted from games, films, scans, fonts, textures, or other works without permission. Explain any new dependency before adding it.
8. **Never commit sensitive data.** No keys, tokens, private contact details, user data, or internal addresses. Report leaks privately as described in [SECURITY.md](SECURITY.md).
9. **Fix gate failures at the root cause.** Never delete tests, weaken validators, rename required checks, or use an administrator bypass to hide a failure. Add a failing case when fixing a validator or workflow bug.
10. **Preserve repository facts.** Do not claim a version, release, check result, ruleset state, or review exists unless you have read the live state or the relevant source.

## Working loop

1. Inspect `git status`, the current branch, recent commits, and the relevant files before editing. Never discard another person's uncommitted changes.
2. For repository work, search existing issues first. If none fits, create a focused issue with bilingual summary, scope, and acceptance criteria using the matching `.github/ISSUE_TEMPLATE/` conventions and existing labels.
3. Branch from the latest `main` as `<type>/<issue>-<slug>`, using `docs`, `feat`, `fix`, `chore`, `ci`, `test`, or `refactor` as `type` and lowercase kebab-case for the slug.
4. Make a focused change. Update both language files and re-record their consistency records when human documentation changes. Update tests that prove the new behavior and the rejected failure path.
5. Run local checks: `npm test`, `npm run check`, and after a pair edit `npm run i18n:record -- <source.md>` followed by `npm run check:docs`. Report only commands actually executed.
6. Commit with Conventional Commits, for example `docs(repo): adopt paired bilingual documentation`. Use the same format for the PR title.
7. Push the branch and open a PR with both Chinese and English summaries, `Closes #<number>`, real verification evidence, and the documentation, asset, and bypass checklists from the PR template. Keep it Draft while work is incomplete.
8. Address review discussions, push fixes, and re-request review. Merge only when the gates in [Repository management](#repository-management) and the applicable authorization are satisfied.
9. After merge, verify the merged state, linked issue, branch cleanup, and the `Repository Gate` run on `main`.

## Bilingual documentation

This section is the agent-facing operating standard for human documentation. The same contract is summarized for contributors in [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/i18n/README.md](docs/i18n/README.md). The design follows the three-file pairing model used by [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/i18n/README.md).

### Scope and exclusions

In-scope human documentation:

- root `README.md`, `CONTRIBUTING.md`, `GOVERNANCE.md`, and `SECURITY.md`;
- every future `.md` document under `docs/`.

Out of scope and never paired as three-file units:

- `AGENTS.md` and every file under `.agents/` (English-only agent material);
- single-file GitHub UI templates under `.github/` such as `PULL_REQUEST_TEMPLATE.md` and issue forms; they may carry inline bilingual prompts because GitHub consumes one file, but they are not part of the documentation pairing corpus;
- `LICENSE` (canonical English legal text; do not rewrite or translate it as a substitute);
- generated, vendored, or dependency directories.

The pairing check rejects stray `.zh.md` or `.i18n.yaml` files outside this scope and pairs that are missing any of their three files.

### The three-file pair

A pair consists of three sibling files derived from the English source path `foo.md`:

- `foo.md` - English document;
- `foo.zh.md` - Simplified Chinese counterpart;
- `foo.i18n.yaml` - consistency record holding section hashes.

Both language files have equal authority. Either language may be edited first, but one change must update both sides and the record together. Human-facing prose is never stored as adjacent `**中文**` and `**English**` blocks inside one file.

Put the language switcher immediately after the single H1, before any other paragraph:

- English source: `English | [中文](README.zh.md)` (replace `README.zh.md` with the matching Chinese filename);
- Chinese counterpart: `[English](README.md) | 中文` (replace `README.md` with the matching English filename).

Make the switcher exactly one line and link only the sibling file. It is the only link excluded from structural link comparison.

### Structural parity

The English and Chinese files must mirror each other in:

- heading hierarchy: same heading levels in the same order; heading text is translated;
- fenced code blocks: identical order, info string, and byte-for-byte content;
- tables: identical count, row counts, and column counts;
- lists: identical nesting depth, marker kind, ordered-list start, and item count;
- inline code: commands, paths, flags, identifiers, numbers, and API names stay verbatim;
- links: same semantic targets and identical query/fragment suffixes. A relative link to another in-scope document uses `.md` on the English side and `.zh.md` on the Chinese side. Links to files outside the pairing corpus, external URLs, and images keep the same target on both sides.

For same-page anchors, either avoid cross-section links or add matching explicit HTML anchors in both files; translated heading slugs are not assumed to match. Current documents avoid in-document anchor links.

### Consistency record and commands

`foo.i18n.yaml` is generated, not hand-authored. Each entry covers one heading section, keyed by the slash-separated English heading-slug path (the repeated path receives `~2`, `~3`, and so on). Each value stores the first 16 hexadecimal characters of a SHA-256 hash of the English section blocks and of the Chinese section blocks. Fenced code blocks are excluded because structure parity already requires them to be identical. Blank lines are not hashed.

After updating both language files:

```text
npm run i18n:record -- README.md
npm run check:docs
```

`npm run i18n:record -- <source>` accepts the English `.md`, Chinese `.zh.md`, `.i18n.yaml`, or bare stem and rewrites that pair's record. `npm run i18n:record -- --all` records every complete pair. Never re-record before bringing the other language side into agreement. A green check means the two sides were confirmed at the recorded contents and have matching structure; it does not prove translation quality. Semantic fidelity, natural language, terminology, and review remain human responsibilities.

### Writing and translation rules

- Chinese and English carry the same facts, scope, conditions, risks, examples, and uncertainty. Do not add or silently drop a clause on one side. If the two sides disagree about substance, fix the wrong side and update both.
- Translate meaning into natural technical prose; do not produce a word-for-word gloss. Keep the author's register and keep one idea per paragraph.
- Keep commands, paths, identifiers, labels, numbers, link targets, and inline code unchanged. Do not translate `AGENTS.md`, `.zh.md`, `main`, `squash`, `bilingual-docs`, or `repository-policy`.
- Use Chinese full-width punctuation in Chinese prose and half-width punctuation in English. Put one half-width space between Chinese text and Latin words or numbers. Use Chinese enumeration commas for parallel Chinese lists. Refer to the reader as `你`, not `您`.
- Use `提案` or `建议` for proposals and `尚未确认` for unconfirmed decisions. English must preserve the same qualification with words such as "proposal", "recommended", or "unconfirmed".
- Do not leave placeholders, comments asking for later translation, or missing counterparts. Keep a PR in Draft until both sides and the record are complete.
- Use the following terminology consistently. The Chinese column is shown in inline code to keep this handbook's prose English-only.

| English | Chinese | Rule |
| --- | --- | --- |
| *Dream of the Red Chamber* | `《红楼梦》` | Novel title; do not invent an abbreviation. |
| Grand View Garden | `大观园` | Proper name; never "Great View Park". |
| Three.js | `Three.js` | Preserve capitalization and punctuation. |
| ink-wash 3D | `水墨三维` | Art direction; not "ink 3D". |
| cel-shaded rendering | `三渲二` | Also called toon shading; never "three render two". |
| planning documents | `策划文档` | Avoid the ambiguous shorthand "plan". |
| initial direction | `初步方向` | Not yet finalized. |
| proposal | `提案` | Not an approved decision. |
| pull request (PR) | `拉取请求（PR）` | Keep `PR` in code-formatted labels and commands. |
| issue | `Issue` or `议题` | Preserve `issue` in commands and labels. |
| merge gates | `合并门禁` | Conditions that must pass before merging. |
| required status checks | `必需状态检查` | Keep check names unchanged. |
| ruleset | `规则集` | GitHub feature named `main-protection` here. |
| code owner | `代码所有者` | Designated in `.github/CODEOWNERS`. |
| maintainer | `维护者` | Responsible for the repository. |
| squash merge | `压缩合并` | The only allowed merge method. |
| asset / provenance | `素材 / 来源记录` | Source, author, license, modifications. |
| bilingual pair | `双语对照文件组` | `.md`, `.zh.md`, and `.i18n.yaml`. |
| consistency record | `一致性记录` | The `.i18n.yaml` file. |

### Minimal pair example

The English side:

```md
# Sample Guide

English | [中文](sample.zh.md)

Read the [contributing guide](CONTRIBUTING.md).

## Usage

Run `npm test`.
```

The Chinese side:

```md
# 示例指南

[English](sample.md) | 中文

请阅读[参与贡献指南](CONTRIBUTING.zh.md)。

## 用法

运行 `npm test`。
```

After both files are consistent, `npm run i18n:record -- docs/sample.md` creates the record. Do not copy this example into a skill file.

### Common failures to fix

- **Missing Chinese file or record:** create all three siblings, then record and check.
- **Out-of-sync section:** edit the corresponding Chinese/English section so both sides agree, then re-record; do not edit hash digits.
- **Wrong switcher:** put the exact switcher as the first paragraph after the single H1; the link must name the sibling file.
- **Wrong link locale:** English links to in-scope docs end in `.md`; Chinese links end in `.zh.md`. Switcher links are the only exception.
- **Structure drift:** match heading depths, fenced code content, table dimensions, list shape, and link targets.
- **Malformed or noncanonical record:** run `npm run i18n:record -- <source>` and then `npm run check:docs`. Never weaken the validator.
- **Stray language files:** documents outside the stated scope must not have `.zh.md` or `.i18n.yaml` siblings.

## Repository management

This section owns concrete Issue, PR, review, merge, closeout, and settings procedures for agents. Human-facing policy lives in [GOVERNANCE.md](GOVERNANCE.md), but agents follow the operational rules below.

### Repository facts and live sources

- Repository: `kuaizhongqiang/recreate-grand-view-garden`; public; default and protected branch `main`.
- Required CI checks: `bilingual-docs` and `repository-policy`, both GitHub Actions jobs from [`.github/workflows/repository-gate.yml`](.github/workflows/repository-gate.yml), pinned to full commit SHAs. The workflow uses only `contents: read`.
- Ruleset: `main-protection`. Required approvals: 1 from someone other than the author; code-owner review required; last-push approval required; stale approvals dismissed on push; all review threads must be resolved; strict up-to-date base required; only squash merge allowed; linear history required; non-fast-forward pushes and deletion of `main` blocked. Administrator bypass is limited to pull requests.
- Required labels: `type: bug`, `type: feature`, `type: docs`, `type: chore`, `type: question`; `status: needs-triage`, `status: accepted`, `status: blocked`, `status: waiting-for-author`; `area: repository`, `area: docs`, `area: threejs`, `area: art`, `area: planning`.
- Repository settings: merge commits and rebase merging disabled; squash merging, auto-merge, branch update, and delete-branch-on-merge enabled. Actions allow only selected GitHub-owned actions and require full SHA pinning. Default `GITHUB_TOKEN` permissions are read-only and it cannot approve PR reviews. Private vulnerability reporting is enabled.

Read live state before making any claim about a gate, review, or settings state:

```text
gh auth status
gh repo view kuaizhongqiang/recreate-grand-view-garden --json nameWithOwner,visibility,defaultBranchRef,hasIssuesEnabled,hasWikiEnabled
gh issue list --repo kuaizhongqiang/recreate-grand-view-garden --state open --limit 50
gh pr list --repo kuaizhongqiang/recreate-grand-view-garden --state open --limit 50
gh pr view <N> --repo kuaizhongqiang/recreate-grand-view-garden --json url,title,isDraft,baseRefName,headRefName,mergeable,mergeStateStatus,reviewDecision,reviews,statusCheckRollup
gh pr checks <N> --repo kuaizhongqiang/recreate-grand-view-garden --required
gh pr diff <N> --repo kuaizhongqiang/recreate-grand-view-garden
gh run list --repo kuaizhongqiang/recreate-grand-view-garden --branch main --limit 5
```

### Issue management

1. Search before creating: `gh issue list --repo kuaizhongqiang/recreate-grand-view-garden --state all --search "<keywords>" --limit 50`.
2. Check whether the report contains the problem, expected result, reproduction or context, scope, and environment/evidence needed to proceed. If key details are missing, get user approval before adding `status: waiting-for-author` and asking for them.
3. New issues arrive with a `type:*` label and `status: needs-triage`. After triage, add `status: accepted` and remove `status: needs-triage`; use `status: blocked` and state the dependency when blocked; remove the blocking status when it clears. Apply or remove labels only with authorization.
4. Close an issue only when completion, duplication, or a not-planned decision has been verified. State the evidence. Do not close early while its PR is still open. Security reports go through the private vulnerability flow in [SECURITY.md](SECURITY.md), not a public issue.
5. Do not promise milestones or dates for the user. Triage decisions, scope changes, and priority calls need explicit user confirmation.

Useful issue commands after authorization:

```text
gh issue view <N> --repo kuaizhongqiang/recreate-grand-view-garden --comments
gh issue edit <N> --repo kuaizhongqiang/recreate-grand-view-garden --add-label "status: accepted" --remove-label "status: needs-triage"
gh issue edit <N> --repo kuaizhongqiang/recreate-grand-view-garden --add-label "status: blocked"
gh issue comment <N> --repo kuaizhongqiang/recreate-grand-view-garden --body-file <file>
gh issue close <N> --repo kuaizhongqiang/recreate-grand-view-garden --reason completed --comment "Verified and merged in <PR link>."
```

### Pull requests and review

Before opening a PR, confirm the branch is not `main`, is based on the latest `main`, has passing `npm test` and `npm run check`, and includes test evidence for changed validators. Complete the PR template: both Chinese and English summaries, `Closes #<number>`, change type, real commands and results, paired-doc record confirmation, asset/license notes, and any bypass note. Keep unfinished work Draft.

Useful commands after authorization:

```text
gh pr create --repo kuaizhongqiang/recreate-grand-view-garden --base main --head <branch> --title "<conventional title>" --body-file <file> --draft
gh pr ready <N> --repo kuaizhongqiang/recreate-grand-view-garden
gh pr edit <N> --repo kuaizhongqiang/recreate-grand-view-garden --body-file <file>
gh pr update-branch <N> --repo kuaizhongqiang/recreate-grand-view-garden
gh pr review <N> --repo kuaizhongqiang/recreate-grand-view-garden --comment --body-file <file>
gh pr review <N> --repo kuaizhongqiang/recreate-grand-view-garden --request-changes --body-file <file>
```

Review procedure:

1. Read the linked issue, then the full diff rather than only the last commit. Confirm scope and check for unrelated refactoring, secrets, and unlicensed assets.
2. Check correctness, boundary conditions, new failure-path tests, bilingual structure and hashes, semantic translation fidelity, links, terminology, workflow permissions, and supply-chain impact. Do not treat a green hash check as proof that the translation is good.
3. Report blocking issues with Request changes, or general notes as comments. Only an authorized human reviewer may submit an approval; agents must not call `gh pr review --approve` or claim to have approved.
4. After fixes, recheck the new head. A new push dismisses stale approvals and requires fresh review; last-push approval is required. Resolve a discussion thread only after the concern is fixed or explicitly answered.
5. Never lower review standards because of time pressure or because a bypass is available.

### Merge gates and sole-maintainer merge

Before merging, read fresh state and confirm all of the following:

- the PR is not Draft, targets `main`, matches the linked issue and reviewed scope, and includes both summaries and verification evidence;
- `gh pr checks <N> --required` shows both `bilingual-docs` and `repository-policy` passing on the latest head commit;
- `reviewDecision` is `APPROVED` with at least one non-author approval and code-owner approval, and the most recent reviewable push is approved;
- all review threads are resolved; `mergeStateStatus` is `CLEAN` (never merge `BLOCKED`, `BEHIND`, `DIRTY`, or while checks are pending);
- the branch is up to date with `main`; update it, wait for fresh checks, and obtain fresh approvals if needed;
- the user authorized landing the change and no other blocker remains.

Normal merge when another reviewer is available:

```text
gh pr merge <N> --repo kuaizhongqiang/recreate-grand-view-garden --squash --delete-branch
```

**Sole-maintainer PR-only bypass.** This repository currently has one maintainer (`@kuaizhongqiang`), so GitHub cannot provide the required non-author approval on the maintainer's own PR. A direct user request to change this repository authorizes the normal PR path for that change, including merging it with the documented PR-only administrator bypass after every automated check passes and all other requirements are met. Use:

```text
gh pr merge <N> --repo kuaizhongqiang/recreate-grand-view-garden --squash --delete-branch --admin
```

Before using `--admin`, verify that the only unsatisfied gate is the unavailable non-author approval or last-push approval. Never use it when any required check failed, is pending, or is missing; with unresolved threads or a stale base; for unrelated PRs; or after the user declines the bypass. Record the sole-maintainer reason, the user request, the passing check names, and that no checks or discussions were bypassed in the PR body. When another reviewer is available, obtain normal approval instead. Never use bypass access to push directly to `main`.

If an infrastructure failure occurs, read logs first and rerun only a confirmed transient failure; fix code, docs, or configuration failures at the root cause with a new commit.

### Post-merge closeout

1. Verify the PR state is `MERGED` with a clear Conventional Commits title, linked issue closed automatically, and the head branch deleted. "Closed" is not "merged".
2. If the linked issue did not close, close it only after confirming the change is on `main`, citing the merge commit and explaining why.
3. Update local `main` with `git switch main`, `git pull --ff-only origin main`, then delete the merged local working branch and prune deleted remote-tracking refs.
4. Confirm the `Repository Gate` workflow on `main` succeeds. Do not call the work complete while the main run is failing or pending.
5. If the PR-only bypass was used, ensure the PR body records it and any promised follow-up exists. If documentation and live settings differ, open a separate issue.
6. Report to the user: actual PR/issue links, merge commit, check results, whether bypass was used and why, and remaining blockers.

### Ruleset and permission audits

Audit live settings through the API; never infer them from repository files:

```text
gh api repos/kuaizhongqiang/recreate-grand-view-garden/rulesets
gh api repos/kuaizhongqiang/recreate-grand-view-garden/rulesets/<ruleset-id>
gh api repos/kuaizhongqiang/recreate-grand-view-garden --jq '{visibility,allow_squash_merge,allow_merge_commit,allow_rebase_merge,allow_auto_merge,delete_branch_on_merge,allow_update_branch}'
gh api repos/kuaizhongqiang/recreate-grand-view-garden/actions/permissions
gh api repos/kuaizhongqiang/recreate-grand-view-garden/actions/permissions/workflow
```

Changing rulesets, merge settings, permissions, or security features is high impact. Obtain explicit user authorization, explain the effect and rollback, update governance documentation in the same PR, apply the setting, reread the live result, and report what is actually active. If GitHub rejects a setting, report that instead of claiming success. Never relax gates so a PR can pass.

### Security handling

Do not publish unfixed vulnerability details or secrets in an issue, PR, comment, commit, or log. Direct reports to the private vulnerability flow in [SECURITY.md](SECURITY.md). Keep Actions pinned to full SHAs, keep workflow permissions minimal, and do not add third-party actions without explicit review and authorization.

## Completion checklist

- [ ] Change matches the linked issue and contains no unrelated edits.
- [ ] Human docs exist as `.md`, `.zh.md`, and `.i18n.yaml`; both sides are semantically aligned, structurally mirrored, and linked with the correct locales.
- [ ] Records were regenerated with `npm run i18n:record -- <source>` after both sides changed.
- [ ] `AGENTS.md` remains the only agent manual; `.agents/` files are English pointer-only stubs with no reference files.
- [ ] `npm test` and `npm run check` pass; new validator behavior has passing and failing tests.
- [ ] PR body includes both summaries, linked issue, verification evidence, doc/asset confirmations, and any bypass record.
- [ ] PR and `main` Repository Gate runs were checked, the merge was verified, and local branches were cleaned up.

## When in doubt

Prefer a smaller change, explicit evidence, and a clearly stated open question. If licensing, security, scope, or permissions are unclear, stop the relevant mutation and ask the user. Never convert an unconfirmed plan or an unverified remote state into a factual claim.
