---
name: repo-management
description: >-
  管理大观园仓库的 GitHub 协作流程：Issue 分类、PR 创建与审查、合并门禁、管理员旁路记录、合并后收尾与规则集核对时使用。
  Manage the Grand View Garden repository's GitHub collaboration workflow when triaging issues, creating or reviewing pull requests, checking merge gates, recording administrator bypasses, closing out merges, or auditing rulesets.
---

# 仓库管理技能 / Repository Management Skill

> 用可核验的 GitHub 状态来管理 Issue、PR、审核与合并，不凭印象宣称门禁已通过。
> Manage issues, pull requests, reviews, and merges using verifiable GitHub state, never assumptions about whether a gate passed.

## 适用范围 / Scope

**中文**

本技能用于本仓库的 Issue 分类、PR 创建与审查、合并决策、合并后收尾，以及规则集和仓库设置的只读核对。开始前阅读 [`GOVERNANCE.md`](../../../GOVERNANCE.md) 与 [`AGENTS.md`](../../../AGENTS.md)。

以下操作属于有外部影响的变更，**只有用户明确要求时才能执行**：发布或编辑 Issue/PR 评论、改标签或负责人、关闭或重开条目、创建或修改 PR、提交审核、合并、删除分支、重跑工作流、修改规则集或仓库设置。只读查询可以随时进行。智能体不得代替人类提交批准审核，不得伪造审查或批准记录。

**English**

Use this skill for issue triage, PR creation and review, merge decisions, post-merge closeout, and read-only audits of rulesets and repository settings in this repository. Read [`GOVERNANCE.md`](../../../GOVERNANCE.md) and [`AGENTS.md`](../../../AGENTS.md) first.

The following actions have external side effects and **may be performed only when the user explicitly asks**: posting or editing issue/PR comments, changing labels or assignees, closing or reopening items, creating or editing PRs, submitting reviews, merging, deleting branches, rerunning workflows, or changing rulesets or repository settings. Read-only queries are always allowed. Agents must never submit an approval review on a human's behalf or fabricate a review or approval record.

## 事实来源 / Sources of Truth

**中文**

按以下顺序确认事实，并记录检查时间与对象：

1. GitHub 实时状态：PR 的 `mergeStateStatus`、`reviewDecision`、`statusCheckRollup`、`isDraft`，以及分支保护规则和仓库设置。
2. 当前分支上的 [`Repository Gate`](../../../.github/workflows/repository-gate.yml)、[`CODEOWNERS`](../../../.github/CODEOWNERS) 与 `scripts/` 校验器。
3. [`GOVERNANCE.md`](../../../GOVERNANCE.md) 与 [`CONTRIBUTING.md`](../../../CONTRIBUTING.md) 描述的人类流程。

规则集名称是 `main-protection`，必需检查为 `bilingual-docs` 与 `repository-policy`。若文档与实时设置不一致，停止依赖该规则的写操作，说明差异与风险，不要自行猜测或悄悄修改门禁。

**English**

Establish facts in this order, and record what was checked and when:

1. Live GitHub state: the PR's `mergeStateStatus`, `reviewDecision`, `statusCheckRollup`, `isDraft`, plus branch rules and repository settings.
2. The [`Repository Gate`](../../../.github/workflows/repository-gate.yml), [`CODEOWNERS`](../../../.github/CODEOWNERS), and `scripts/` validators on the current branch.
3. The human workflow described in [`GOVERNANCE.md`](../../../GOVERNANCE.md) and [`CONTRIBUTING.md`](../../../CONTRIBUTING.md).

The ruleset is named `main-protection`; its required checks are `bilingual-docs` and `repository-policy`. If documentation disagrees with live settings, stop write actions that depend on that rule, explain the gap and risk, and do not guess or quietly change the gates.

## Issue 管理 / Issue Management

**中文**

1. 先搜索重复项：`gh issue list --repo kuaizhongqiang/recreate-grand-view-garden --state all --search "<keywords>" --limit 50`。
2. 检查模板字段是否完整：问题、期望、复现/背景、范围、环境或证据是否足以推进。缺少关键信息时，征得用户同意后添加 `status: waiting-for-author` 并留言说明需要什么。
3. 分类时使用 [`GOVERNANCE.md`](../../../GOVERNANCE.md) 中的标签表。新 Issue 默认同时带有 `type:*` 与 `status: needs-triage`；接受后添加 `status: accepted`、移除 `status: needs-triage`；阻塞时添加 `status: blocked` 并写明依赖；解决阻塞后恢复准确状态。
4. 只关闭已经验证完成、重复或不计划处理的条目，并写明依据。PR 使用 `Closes #<number>` 可在合并时自动关闭关联 Issue；不要在 PR 尚未合并时提前关闭。安全报告不进入公开 Issue 流程，按 [`SECURITY.md`](../../../SECURITY.md) 引导到私下漏洞报告。

Issue 分类、争议判断或范围改变需要用户确认；不要擅自承诺里程碑或交付日期。

**English**

1. Search for duplicates first: `gh issue list --repo kuaizhongqiang/recreate-grand-view-garden --state all --search "<keywords>" --limit 50`.
2. Check that the form is complete: are the problem, expectation, reproduction/context, scope, and environment or evidence sufficient to proceed? If key information is missing, get user approval before adding `status: waiting-for-author` and explaining what is needed.
3. Triage with the label table in [`GOVERNANCE.md`](../../../GOVERNANCE.md). New issues start with both a `type:*` label and `status: needs-triage`. When accepted, add `status: accepted` and remove `status: needs-triage`; when blocked, add `status: blocked` and name the dependency; restore an accurate state when the blocker clears.
4. Close an issue only when completion, duplication, or a not-planned decision has been verified, and state the evidence. A PR using `Closes #<number>` closes its linked issue on merge; never close early while the PR is open. Security reports do not enter the public issue flow; direct them to the private vulnerability report described in [`SECURITY.md`](../../../SECURITY.md).

Triage, dispute resolution, and scope changes need user confirmation. Never promise milestones or delivery dates on the user's behalf.

## Pull Request 创建 / Creating Pull Requests

**中文**

1. 确认当前分支不是 `main`，并且基于最新 `main`；分支名符合 `<type>/<issue>-<slug>`。
2. 检查本地验证通过：`npm test`、`npm run check`。对校验器或工作流改动，还要验证应失败的样本确实失败。
3. 标题采用 Conventional Commits，例如 `docs(governance): clarify merge gates`。正文按 [PR 模板](../../../.github/PULL_REQUEST_TEMPLATE.md) 填写，中英文摘要齐全，写明 `Closes #<number>`、变更类型、真实命令与结果、文档/素材/旁路情况。未完成时创建为 Draft。
4. 使用 `gh pr create` 创建并核对返回的 URL；确认 base 为 `main`、head 为工作分支、模板内容没有被清空。
5. 处理评审意见并推送修复后，重新请求审核。不得在作者仍推送时合并，不得删除或弱化测试来换取绿色检查。

**English**

1. Confirm the current branch is not `main`, is based on the latest `main`, and follows `<type>/<issue>-<slug>`.
2. Confirm local verification passes: `npm test` and `npm run check`. For validator or workflow changes, also verify that cases which should fail actually fail.
3. Use a Conventional Commits title such as `docs(governance): clarify merge gates`. Fill the body according to the [PR template](../../../.github/PULL_REQUEST_TEMPLATE.md), with both summaries, `Closes #<number>`, change type, real commands and results, and documentation/asset/bypass notes. Open as Draft if work is unfinished.
4. Create the PR with `gh pr create` and capture the returned URL; confirm the base is `main`, the head is the working branch, and the template was not wiped out.
5. Address review feedback and re-request review after pushing fixes. Never merge while the author is still pushing, and never delete or weaken tests to make checks green.

## 审查流程 / Review Workflow

**中文**

1. 先读关联 Issue，再读完整 diff，不只是最后一个提交；确认变更与承诺范围一致，没有夹带无关重构或秘密信息。
2. 核查正确性、边界情况、测试是否覆盖失败路径、双语结构与译文等价性、术语、链接、许可证/素材来源、工作流权限与供应链影响。
3. 审核者可用 `gh pr review --comment` 提一般意见，或用 `--request-changes` 提出阻塞问题。只有具备权限的人类审核者可以自行提交 `--approve`；智能体只能为人类起草审查意见，不能代替其批准。
4. 作者修复后应回复并解决对应讨论线程。讨论未解决、批准被新推送撤销，或最近一次推送未获另一位审核者批准时，都不能合并。
5. 不因作者催促、检查等待时间长或管理员可用旁路而降低审查标准。

**English**

1. Read the linked issue first, then the full diff rather than only the last commit. Confirm the change matches the promised scope and contains no unrelated refactoring or secrets.
2. Check correctness, edge cases, whether tests cover failure paths, bilingual structure and translation equivalence, terminology, links, license/asset provenance, workflow permissions, and supply-chain impact.
3. Reviewers may use `gh pr review --comment` for general feedback or `--request-changes` for blocking concerns. Only an authorized human reviewer may submit `--approve` themselves; an agent may draft review feedback for a human but never approve in their place.
4. After fixing comments, the author replies and resolves the matching threads. Never merge with unresolved discussions, a stale approval after a new push, or a latest push that has not been approved by another reviewer.
5. Never lower the review standard because of author pressure, slow checks, or the mere availability of an administrator bypass.

## 合并门禁 / Merge Gates

**中文**

合并前逐项读取最新状态，不能只看绿色徽章或上一次运行结果：

- PR 已关联 Issue，正文和验证信息完整，范围与审核一致；
- PR 不是 Draft，且 base 是受保护的 `main`；
- `gh pr checks <N> --required` 显示 `bilingual-docs` 与 `repository-policy` 均通过，并且检查属于最新 head；
- `reviewDecision` 为 `APPROVED`，包含另一位审核者的批准和代码所有者批准；最近一次可审核推送已获批准；
- 所有审查讨论线程已解决，分支与最新 `main` 同步；落后时先更新分支，再用新 head 重新验证与批准；
- `mergeStateStatus` 为 `CLEAN` 或 GitHub 明确给出可合并状态；`BLOCKED`、`BEHIND`、`DIRTY` 或检查未完成时不得合并；
- 用户已明确授权执行合并，且 PR 满足 [`GOVERNANCE.md`](../../../GOVERNANCE.md) 的全部门禁。

正常合并命令：

```text
gh pr merge <N> --repo kuaizhongqiang/recreate-grand-view-garden --squash --delete-branch
```

**管理员旁路只在窄条件下使用。** 只有当仓库管理员本人明确指示，且属于单人维护无第二审核者、规则配置死锁恢复或紧急安全事件时，才可考虑 `--admin`。使用前必须确认所有自动检查在最新提交上真实通过；在 PR 的“旁路与备注”写明原因、授权人、检查结果和后续 Issue。绝不能用 `--admin` 跳过失败或缺失的检查，也不能在用户未明确同意时使用。命令示例见[GitHub CLI 速查](references/github-cli.md)。

检查因基础设施故障失败时，先查看日志确认原因；只有明确是瞬时故障时才重跑失败任务。由代码、文档或配置引起的失败必须修复根因并推送新提交。

**English**

Read the latest state item by item before merging; never rely only on a green badge or a previous run:

- the PR links an issue, has complete description and verification, and matches the reviewed scope;
- the PR is not a Draft and its base is protected `main`;
- `gh pr checks <N> --required` shows both `bilingual-docs` and `repository-policy` passing on the latest head;
- `reviewDecision` is `APPROVED`, covering another reviewer's approval and code owner approval, and the most recent reviewable push is approved;
- every review discussion thread is resolved and the branch is up to date with `main`; when behind, update the branch and revalidate and reapprove the new head;
- `mergeStateStatus` is `CLEAN` or GitHub explicitly reports a mergeable state; never merge while it is `BLOCKED`, `BEHIND`, `DIRTY`, or checks are unfinished;
- the user has explicitly authorized the merge and every gate in [`GOVERNANCE.md`](../../../GOVERNANCE.md) is satisfied.

Normal merge command:

```text
gh pr merge <N> --repo kuaizhongqiang/recreate-grand-view-garden --squash --delete-branch
```

**Administrator bypass is for narrow cases only.** Consider `--admin` only when the repository administrator explicitly directs it and the case is sole-maintainer work with no second reviewer, recovery from a misconfigured-rule deadlock, or an urgent security incident. Before using it, confirm every automated check genuinely passed on the latest commit; record the reason, authorizer, check results, and follow-up issue under “Bypass and Notes” in the PR. Never use `--admin` to skip failing or missing checks, and never use it without explicit user consent. See the [GitHub CLI cookbook](references/github-cli.md) for command examples.

When a check fails because of infrastructure, inspect logs to identify the cause first; rerun failed jobs only when the failure is clearly transient. Failures caused by code, documentation, or configuration require a root-cause fix and a new commit.

## 合并后收尾 / Post-Merge Closeout

**中文**

1. 核对 PR 已是 `MERGED`，合并标题符合 Conventional Commits，head 分支已删除；不要把“已关闭”当作“已合并”。
2. 确认关联 Issue 已自动关闭；若没有，只有在修复确实进入 `main` 后才引用合并提交关闭并说明原因。
3. 更新本地：`git switch main`、`git pull --ff-only origin main`，删除已合并的本地工作分支。
4. 检查 `main` 上的 `Repository Gate` 运行通过；若失败，优先修复或回滚，不得当作已收尾。
5. 若使用了管理员旁路，确认 PR 中有完整记录，并按承诺跟进后续 Issue；若合并暴露文档与设置不一致，单独开 Issue 处理。

**English**

1. Verify the PR is `MERGED`, the merge title follows Conventional Commits, and the head branch is deleted. Never treat “closed” as “merged.”
2. Confirm the linked issue closed automatically. If not, close it only after the fix is genuinely on `main`, citing the merge commit and explaining why.
3. Update locally: `git switch main`, `git pull --ff-only origin main`, then delete the merged local working branch.
4. Check that `Repository Gate` passes on `main`. If it fails, fix or revert before calling the work complete.
5. If an administrator bypass was used, confirm the PR has a complete record and follow up on any promised issue. If the merge revealed a documentation/settings mismatch, open a separate issue.

## 规则集与权限核对 / Ruleset and Permission Audit

**中文**

核对规则集时读取实时 API，不根据仓库文件推测。`main-protection` 应针对默认分支 `main` 启用，包含 `pull_request`、`required_status_checks`、`required_linear_history`、`non_fast_forward` 与 `deletion` 规则；必需检查为 `bilingual-docs` 与 `repository-policy`，审核人数为 1，要求代码所有者审核、最新推送批准、过期批准撤销、讨论解决、严格同步与 squash-only。管理员旁路只限 PR，并需在治理文档中说明。

创建、修改、禁用规则集或更改仓库合并设置是高影响操作：必须先说明影响并取得用户明确授权；通常先在同一 PR 更新治理文档与校验器，再应用设置，最后重新读取验证并报告实际结果。仓库设置至少应保持：仅 squash 合并、关闭 merge commit 与 rebase merge、启用删除合并分支、启用更新分支。若设置无法应用，如实报告，不得声称已经生效。

**English**

Audit rulesets through the live API, never by guessing from repository files. `main-protection` should be active for the default branch `main` and include the `pull_request`, `required_status_checks`, `required_linear_history`, `non_fast_forward`, and `deletion` rules. Required checks are `bilingual-docs` and `repository-policy`; approvals are 1, with code owner review, last-push approval, dismissal of stale approvals, thread resolution, strict sync, and squash-only merging. Administrator bypass is limited to PRs and must be explained in governance documentation.

Creating, changing, or disabling rulesets or changing repository merge settings is high impact. First explain the effect and obtain explicit user authorization; normally update governance documentation and validators in the same PR, apply the settings, then reread and report what is actually active. Repository settings should at least keep squash-only merging, disable merge commits and rebase merging, enable deletion of merged branches, and allow branch updates. If a setting cannot be applied, report that fact; never claim it is active.

## 沟通与升级 / Communication and Escalation

**中文**

状态汇报应把“已核查的事实”“已执行的动作”“仍缺少的条件”分开写，并附 PR/Issue 编号、检查名和实际结果。没有读取到审核或检查通过，就不要说“应该可以合并”。遇到范围争议、许可证不确定、安全披露、规则冲突或需要管理员旁路时，先向用户说明具体阻塞与可选方案，再等待指示。

**English**

Separate verified facts, actions taken, and missing conditions in status updates, with PR/issue numbers, check names, and actual results. If you have not read a passing review or check result, do not say the PR “should be mergeable.” When scope is disputed, licensing is unclear, disclosure is involved, rules conflict, or an administrator bypass is needed, explain the concrete blocker and options to the user and wait for direction.

## 参考资料 / References

**中文**

- [合并前检查清单](references/merge-checklist.md)：逐项确认范围、检查、审查和收尾。
- [GitHub CLI 速查](references/github-cli.md)：本仓库只读核对与受控变更命令。
- [`GOVERNANCE.md`](../../../GOVERNANCE.md)：门禁、标签、角色与旁路的权威说明。

**English**

- [Pre-merge checklist](references/merge-checklist.md): confirm scope, checks, review, and closeout item by item.
- [GitHub CLI cookbook](references/github-cli.md): read-only audits and controlled mutations for this repository.
- [`GOVERNANCE.md`](../../../GOVERNANCE.md): the authoritative description of gates, labels, roles, and bypasses.
