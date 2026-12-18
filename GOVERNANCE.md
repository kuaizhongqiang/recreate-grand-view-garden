# Governance and Merge Rules

English | [中文](GOVERNANCE.zh.md)

This document describes the collaboration model and merge gates of the Grand View Garden repository. The active `main-protection` ruleset on GitHub is the enforcement source of truth.

## Governance Principles

- `main` is the only long-lived branch and the single source of the project's current releasable state.
- Every change enters through a pull request linked to an issue, leaving a review record and automated verification evidence.
- The rules apply to maintainers and contributors alike. The only exception is the administrator recovery bypass, with its reason explicitly recorded by the maintainer.
- Rules, workflows, templates, and documentation evolve together. Any gate change must explain its motivation, risks, and verification in the same PR.
- This is an early-stage open-source project. Unapproved designs are not governance commitments; they must first become explicit planning proposals and go through review.

## Roles

- **Maintainer / repository administrator:** currently [`@kuaizhongqiang`](https://github.com/kuaizhongqiang), with administrator permission, responsible for merging, releases, rulesets, security response, and final dispute resolution.
- **Code owners:** named in [`.github/CODEOWNERS`](.github/CODEOWNERS), responsible for reviewing changes to high-impact paths such as governance, workflows, and skills.
- **Contributors:** anyone participating through issues or pull requests, with no repository write access required.
- **Reviewers:** collaborators with write access who are requested to review or offer a review. Reviewers cannot approve their own pull requests.

Role changes require a PR updating this document and `CODEOWNERS`, followed by the administrator applying the matching GitHub permissions after merge.

## Branch Model

- `main` stays protected, deployable, and releasable; it must never depend on unmerged local work.
- Working branches are short-lived, start from the latest `main`, and are deleted automatically after merge. Name them `<type>/<issue>-<slug>`, for example `fix/18-gate-comment-parser`.
- Allowed `type` values: `docs`, `feat`, `fix`, `chore`, `ci`, `test`, `refactor`. Use lowercase English letters, digits, and hyphens in branch names.
- There is no `develop` branch, long-lived release branch, or merge queue yet; introduce one only through a dedicated proposal when a concrete need exists.
- Direct pushes to `main` are rejected by the ruleset. Because the administrator bypass applies only to pull requests, this restriction also applies to the administrator.

## Merge Gates

The following table lists every constraint the `main-protection` ruleset applies to `main`:

| Gate | Active setting | Purpose |
| --- | --- | --- |
| Pull request | Every commit entering `main` must come from a PR whose head is not the target branch | Prevent direct trunk writes |
| Approvals | At least 1 approval from someone other than the author | Add a second pair of eyes |
| Code owner | PRs touching code-owner paths require code owner approval | Protect high-impact files |
| Last push approval | The most recent reviewable push must be approved by someone other than its pusher | Prevent unreviewed commits after approval |
| Stale approvals | Dismiss old approvals when new commits are pushed | Approvals apply only to what was reviewed |
| Conversations | All review discussion threads must be resolved | Leave no blocking comment unaddressed |
| Required checks | `bilingual-docs` and `repository-policy` must pass | Automatically validate bilingual pairs and repository policy |
| Strict sync | The PR must be up to date with `main` before checks count | Prevent an old branch from avoiding newer rules or tests |
| Linear history | Linear history is required | Keep history clear and auditable |
| Merge method | Only `squash` is allowed | One readable commit per PR |
| Prohibited actions | Deleting `main` and non-fast-forward force-pushes are blocked | Protect commit history |

The required checks come from [`Repository Gate`](.github/workflows/repository-gate.yml). Reviews and checks must be verifiable in GitHub's UI or API; verbal agreement in chat does not replace them.

## Administrator Bypass

The ruleset gives the repository `admin` role an exception that bypasses rules only on pull requests. It does not let an administrator push directly to `main`; it exists only for these cases:

- repository bootstrap or sole-maintainer periods when no second reviewer is available to approve a PR;
- recovery when a misconfigured rule deadlocks a legitimate change;
- urgent security or data-protection incidents that require priority handling.

Any bypass must satisfy all of the following: automated checks genuinely pass; the PR states the reason and scope; unfulfilled review requirements are never faked by the author; and a retrospective or remediation issue is opened afterward when warranted. **A bypass must never skip failed checks, unreviewed code, or normal review.** When reviewers are available, invite them first.

## Review Rules

- Authors keep PRs small, descriptions accurate, and verification evidence reproducible, and take full responsibility for AI-assisted content.
- Reviewers check correctness, scope, tests, bilingual pairing, semantic alignment, consistency records, licensing, security, and documentation impact. A bare approval without meaningful review does not qualify.
- Use Request changes when a blocking concern exists; authors re-request review after updating. If an author cannot reopen a comment, start a new thread explaining the fix.
- Code owners hold final review responsibility for changes to high-impact paths; authors cannot satisfy the gate with their own approval.
- Approval does not prevent follow-up fixes. Handle serious later findings through a new issue, PR, or private security channel.

## Issue Management

Issues are grouped as bugs (`type: bug`), feature proposals (`type: feature`), documentation (`type: docs`), chores (`type: chore`), and questions (`type: question`). New issues start with `status: needs-triage`; a maintainer or authorized agent triages them:

| Label | Meaning |
| --- | --- |
| `status: needs-triage` | Awaiting confirmation of scope, priority, or duplication |
| `status: accepted` | Accepted and ready for implementation or writing |
| `status: blocked` | Blocked by an external dependency, decision, or another issue |
| `status: waiting-for-author` | Waiting for the author to add information or respond |
| `area: repository`, `area: docs`, `area: threejs`, `area: art`, `area: planning` | Main area affected |

Maintainers confirm reproducibility, search for duplicates, and clarify acceptance criteria and out-of-scope items. Merging a PR with `Closes #<number>` closes the matching issue automatically; do not close early merely because a PR exists. Explain why an issue is closed as not planned instead of closing it silently. No automatic stale-issue cleanup bot is enabled at this stage.

## Merging and Releases

- A PR may merge only after every merge gate in the tables above passes, the author has stopped pushing, and every review discussion is resolved.
- A maintainer or an agent explicitly authorized by the user performs the merge, for example `gh pr merge <number> --squash --delete-branch`; auto-merge, when enabled, must also satisfy every gate.
- Merge commits and rebase merging are configured off; only squash merging remains. PR titles follow Conventional Commits.
- There are no official releases yet. Before the first release, submit a separate release-process proposal covering at least versioning, reproducible builds, artifact verification, release notes, and license compliance. Never label an unpublished build as stable.

## Changing the Rules

1. First explain the motivation, risks, affected roles, and rollback approach in an issue.
2. Update `GOVERNANCE.md`, related templates, and when needed `scripts/` and workflows in the same PR; verify both passing and failing paths locally.
3. Rule owners review and approve. When permissions tighten, required checks are added, or required check names change, the administrator must confirm that GitHub rulesets, branch protection, labels, and repository settings match the documentation.
4. After merge, inspect the live settings and record verification results. If the current GitHub plan or permissions cannot support a setting, document that explicitly in the issue and choose an alternative; never claim in documentation that an inactive setting is in force.

## Security

If you find a vulnerability or leak, do not disclose exploitable details in a public issue; report it privately as described in [SECURITY.md](SECURITY.md). Workflow permissions, third-party actions, dependencies, and ruleset-bypass paths are also in security scope.
