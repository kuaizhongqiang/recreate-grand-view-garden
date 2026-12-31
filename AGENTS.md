# AGENTS.md

This is the root agent handbook for `kuaizhongqiang/recreate-grand-view-garden`. Read it completely before acting, then read the local handbook for every area you touch. The root handbook owns project context, precedence, non-negotiable rules, the working loop, and repository management. Directory-level handbooks hold the concrete operating rules for their areas.

## Project context

- The project is an open-source recreation of the Grand View Garden from *Dream of the Red Chamber* as 3D scenes.
- Confirmed web stack: Vite + TypeScript + JavaScript + CSS + HTML. The default entry mounts the Stage 1 first-person functional verification environment with Three.js, primitive geometry, and `testOnly` placeholder content. `?preview=mockup#/start` retains the interactive, landscape-only UI mockup, and `?preview=shader` lazy-loads a separate provisional Three.js shader preview.
- Blender is the agent-facing intermediary for 3D modeling. The `blender-modeling` and `asset-production-pipeline` project skills and their handbooks are in place, but no `.blend` sources, exported models, or production garden scenes have been implemented.
- Three.js is the 3D runtime for the Stage 1 functional verification environment and the provisional shader preview. The shader preview is a procedural material study; initial 3D art direction remains ink-wash 3D and cel-shaded rendering. The retained UI mockup uses an original Chinese lacquer, ink and mineral-colour direction as a design proposal for review. Stage 1 geometry, labels, dialogue, and props are `testOnly` placeholders marked `功能验证环境 · 非正式内容`; neither they nor the mockup finalize scene content, localization, level design, script, or the full art specification.
- Current stage: repository governance, collaboration infrastructure, the minimal web scaffold, the first UI mockup, a pinned literature corpus with a proposed narrative data model, a provisional shader preview, the imported v0.5 finalized garden plan package, and the 3D asset data inventory under `data/schema/` and `data/assets/` are in place. The 3D asset production pipeline planning baseline is under `docs/asset-production-pipeline.md`; its planning decisions are settled, and it starts no production. The default entry now runs the Stage 1 first-person functional verification environment: loading, Start, a main sandbox, three sub-scenes, movement and collision, doorway and road-list travel, placeholder dialogue and inspection, pause, help, settings, retry and error states, and settings persistence. The Stage 1 planning set is under `docs/feature-development/`. The v0.5 garden plan package under `docs/garden-plan/v0.5/` is the finalized authority for the garden master plan, courtyard layout, dimensions, courtyard coordinates, and adjacency edges; where it conflicts with other repository documentation or assets, it prevails for those subjects. Formal 3D art, runtime level implementation, script, and production content have not started, and the overall game roadmap, first-batch production sub-scene selection, character designs, and final art specification remain open. Do not present unconfirmed roadmaps, other scene lists, architectural layouts beyond the v0.5 package, character designs, numbers, or art specifications as settled decisions.
- Automated verification includes Node unit and contract tests and local browser suites for Stage 1 acceptance, reliability, accessibility, static-build smoke, and performance. The browser suites use the dev-only Playwright Core dependency with a locally installed desktop Edge or Chrome, write to gitignored `test-results/`, and are not part of required CI.
- Repository: `kuaizhongqiang/recreate-grand-view-garden`; visibility: public; default branch: `main`; license: MIT.
- Human-facing entry points are [CONTRIBUTING.md](CONTRIBUTING.md), [GOVERNANCE.md](GOVERNANCE.md), [SECURITY.md](SECURITY.md), and [README.md](README.md). Their Chinese counterparts use the `.zh.md` suffix. Read the relevant human-facing rules before changing repository process or gates.

## Precedence and handbook layers

1. A direct user instruction overrides repository guidance.
2. Live GitHub settings decide what is actually enforced. `GOVERNANCE.md` describes the human process; agent handbooks describe how an agent must operate inside it.
3. If files, scripts, or docs disagree with live GitHub settings, stop any write action that depends on the disputed rule, explain the difference, and do not guess or silently weaken a gate.
4. The root handbook is the baseline for all work. A directory-level `AGENTS.md` adds concrete rules for its path and takes precedence for local practice, but it must not relax a root non-negotiable. If local guidance appears to conflict with a global rule, stop and resolve the conflict explicitly before editing.
5. Keep rules near the work they govern. Put shared rules in the root handbook; put path-specific detail in the nearest applicable directory-level handbook. Do not duplicate a rule across handbooks unless a short routing summary is needed.
6. Other agent-facing material must be English-only. In handbooks, quoted markers such as `**中文**` and fenced examples may contain Chinese characters; English prose is required everywhere else.
7. `.agents/` may contain only pointer-only `skills/<name>/SKILL.md` stubs. Stubs may point to any handbook in the repository but must not add rules, examples, checklists, references, or procedures.

## Non-negotiable rules

1. **Keep human documentation paired.** Human-facing docs are maintained as English `.md`, Chinese `.zh.md`, and a `.i18n.yaml` consistency record. This covers the root governance documents, every `README.md` at any directory depth, and every Markdown document under `docs/`. Never update only one language side and never hand-edit hash values. Fenced code must match byte-for-byte. Follow [docs/AGENTS.md](docs/AGENTS.md#bilingual-documentation).
2. **Respect handbook layers.** Root and directory-level `AGENTS.md` files are the agent manuals. Skill files are pointers only. Do not expand a skill into local procedures or place rules in `.agents/`. Do not add an `AGENTS.md` under `.agents/`.
3. **Change `main` only through a pull request.** Never push directly to protected `main`, force-push, delete `main`, bypass failed or pending checks, fabricate a review, or change a required check to make your own change pass.
4. **Obtain authorization for side effects.** Read-only queries are always allowed. Creating or editing issues and PRs, posting comments, changing labels or assignees, submitting reviews, merging, deleting branches, rerunning workflows, and changing repository settings are external mutations. A direct user request to make and land a repository change authorizes the normal issue, branch, PR, check, and merge path for that change. Ruleset or settings changes, administrator bypass, closing unrelated items, and destructive cleanup still require explicit authorization unless the sole-maintainer merge rule below applies.
5. **Never impersonate a reviewer.** Agents may inspect a diff and report review findings or post authorized comments, but they must never submit an approving review on a human's behalf. Only an authorized human reviewer can approve.
6. **Label unfinished planning as unfinished.** Write new ideas as proposals or open questions, with assumptions, impact, and unresolved decisions. Do not turn drafts into approved scope, numbers, building plans, or art specifications.
7. **Keep assets and dependencies traceable.** Add only original, public-domain, properly licensed, or MIT-compatible content; record source, author, license, and modifications. Never commit assets extracted from games, films, scans, fonts, textures, or other works without permission. Explain any new dependency before adding it.
8. **Never commit sensitive data.** No keys, tokens, private contact details, user data, or internal addresses. Report leaks privately as described in [SECURITY.md](SECURITY.md).
9. **Fix gate failures at the root cause.** Never delete tests, weaken validators, rename required checks, or use an administrator bypass to hide a failure. Add a failing case when fixing a validator or workflow bug.
10. **Preserve repository facts.** Do not claim a version, release, check result, ruleset state, or review exists unless you have read the live state or the relevant source.
11. **Use no emoji and only licensed vector icons.** Formal project content, including UI copy, source code, documentation, tests, issue text, pull request text, commits, and assets, must not contain emoji. Interface icons come from the free, open-source Lucide vector library through its locked `lucide` package (ISC). Do not replace icons with emoji, ad-hoc hand-drawn glyphs, or unlicensed sources. The repository-policy validator rejects emoji in project text.

## Working loop

1. Inspect `git status`, the current branch, recent commits, and the relevant files before editing. Never discard another person's uncommitted changes.
2. For repository work, search existing issues first. If none fits, create a focused issue with bilingual summary, scope, and acceptance criteria using the matching `.github/ISSUE_TEMPLATE/` conventions and existing labels.
3. Branch from the latest `main` as `<type>/<issue>-<slug>`, using `docs`, `feat`, `fix`, `chore`, `ci`, `test`, or `refactor` as `type` and lowercase kebab-case for the slug.
4. Read the local handbooks for every path you will change. Make a focused change and update both language files and their consistency records when human documentation changes. Update tests that prove the new behavior and the rejected failure path.
5. Run local checks: `npm test`, `npm run check`, and after a pair edit `npm run i18n:record -- <source.md>` followed by `npm run check:docs`. Report only commands actually executed.
6. Commit with Conventional Commits, for example `docs(repo): adopt paired bilingual documentation`. Use the same format for the PR title.
7. Push the branch and open a PR with both Chinese and English summaries, `Closes #<number>`, real verification evidence, and the documentation, asset, and bypass checklists from the PR template. Keep it Draft while work is incomplete.
8. Address review discussions, push fixes, and re-request review. Merge only when the gates in [Repository management](#repository-management) and the applicable authorization are satisfied.
9. After merge, verify the merged state, linked issue, branch cleanup, and the `Repository Gate` run on `main`.

## Local handbooks

| Path | Scope |
| --- | --- |
| [docs/AGENTS.md](docs/AGENTS.md) | Bilingual pairing contract, documentation scope, translation rules, and consistency records. |
| [src/AGENTS.md](src/AGENTS.md) | Stage 1 runtime, web scaffold, token-driven themes, routes, components, icons, and web verification. |
| [scripts/AGENTS.md](scripts/AGENTS.md) | Validator responsibilities, browser verification harnesses, failure-path tests, and policy-tooling changes. |
| [blender/AGENTS.md](blender/AGENTS.md) | Blender inspection, modeling, export handoff, asset provenance, and asset production pipeline execution. |
| [public/images/ui/AGENTS.md](public/images/ui/AGENTS.md) | Generated illustration provenance, manifest entries, and artwork rights. |

Each scoped path also has a human-facing `README.md` triplet. Use the directory-level handbooks for implementation detail and return to this file for project-wide rules.

Stage 1 implementation lives under `src/stage1/`, with its `testOnly` content package at `public/content/dev-sandbox/world.json`; the `src/AGENTS.md` handbook covers both. Browser verification harnesses live under `scripts/e2e/`.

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
- [ ] The root handbook and every applicable directory-level handbook were read and followed.
- [ ] Human docs exist as `.md`, `.zh.md`, and `.i18n.yaml`; both sides are semantically aligned, structurally mirrored, and linked with the correct locales.
- [ ] Records were regenerated with `npm run i18n:record -- <source>` after both sides changed.
- [ ] New shared rules live in the root handbook; path-specific rules live in the nearest directory-level handbook; `.agents/` files remain pointer-only stubs with no reference files.
- [ ] Every skill pointer resolves to an existing `AGENTS.md` H2 section, and web scaffold files and required package dependencies remain present.
- [ ] `npm test`, `npm run check`, and `npm run build` pass; new validator behavior has passing and failing tests.
- [ ] Formal project text contains no emoji, interface icons use Lucide, and new artwork or documentation captures are registered with provenance and checksums.
- [ ] PR body includes both summaries, linked issue, verification evidence, doc/asset confirmations, and any bypass record.
- [ ] PR and `main` Repository Gate runs were checked, the merge was verified, and local branches were cleaned up.

## When in doubt

Prefer a smaller change, explicit evidence, and a clearly stated open question. If licensing, security, scope, or permissions are unclear, stop the relevant mutation and ask the user. Never convert an unconfirmed plan or an unverified remote state into a factual claim.
