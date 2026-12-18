# 治理与合并规则 / Governance and Merge Rules

> 本文件说明大观园仓库的协作模型与合并门禁；实际生效配置以 GitHub 的 `main-protection` 规则集为准。
> This document describes the collaboration model and merge gates of the Grand View Garden repository. The active `main-protection` ruleset on GitHub is the enforcement source of truth.

## 治理原则 / Governance Principles

**中文**

- `main` 是唯一长期分支，也是项目当前可发布状态的唯一来源。
- 所有修改都通过关联 Issue 的 Pull Request 进入，保留评审记录和自动校验证据。
- 规则对维护者和贡献者同样适用；唯一例外是维护者明确记录原因的管理员恢复旁路。
- 规则、工作流、模板与文档一起演进。修改任何门禁时，必须在同一个 PR 中说明动机、风险与验证方式。
- 这是一个早期开源项目；尚未批准的设计不属于治理承诺，必须先形成明确的策划提案并接受评审。

**English**

- `main` is the only long-lived branch and the single source of the project's current releasable state.
- Every change enters through a pull request linked to an issue, leaving a review record and automated verification evidence.
- The rules apply to maintainers and contributors alike. The only exception is the administrator recovery bypass, with its reason explicitly recorded by the maintainer.
- Rules, workflows, templates, and documentation evolve together. Any gate change must explain its motivation, risks, and verification in the same PR.
- This is an early-stage open-source project. Unapproved designs are not governance commitments; they must first become explicit planning proposals and go through review.

## 角色 / Roles

**中文**

- **维护者 / 仓库管理员：** 当前为 [`@kuaizhongqiang`](https://github.com/kuaizhongqiang)，拥有管理员权限，负责合并、发布、规则集、安全响应与最终争议裁决。
- **代码所有者：** 由 [`.github/CODEOWNERS`](.github/CODEOWNERS) 指定，负责审核治理、工作流与技能等高影响路径的变更。
- **贡献者：** 任何通过 Issue 或 PR 参与的人都属于贡献者，无需仓库写权限。
- **审核者：** 具备仓库写权限、被请求审查或主动提供审查意见的协作者。审核者不能批准自己提交的 PR。

角色调整必须通过修改本文件与 `CODEOWNERS` 的 PR 完成，并由管理员在合并后同步 GitHub 权限。

**English**

- **Maintainer / repository administrator:** currently [`@kuaizhongqiang`](https://github.com/kuaizhongqiang), with administrator permission, responsible for merging, releases, rulesets, security response, and final dispute resolution.
- **Code owners:** named in [`.github/CODEOWNERS`](.github/CODEOWNERS), responsible for reviewing changes to high-impact paths such as governance, workflows, and skills.
- **Contributors:** anyone participating through issues or pull requests, with no repository write access required.
- **Reviewers:** collaborators with write access who are requested to review or offer a review. Reviewers cannot approve their own pull requests.

Role changes require a PR updating this document and `CODEOWNERS`, followed by the administrator applying the matching GitHub permissions after merge.

## 分支模型 / Branch Model

**中文**

- `main` 保持受保护、可部署、可发布；任何时刻都不应依赖未合并的本地改动。
- 工作分支短生命周期，从最新 `main` 创建，合并后自动删除。命名格式为 `<type>/<issue>-<slug>`，例如 `fix/18-gate-comment-parser`。
- 允许的 `type`：`docs`、`feat`、`fix`、`chore`、`ci`、`test`、`refactor`。分支名使用小写英文、数字和连字符。
- 当前不设 `develop`、长期发布分支或合并队列；出现明确需要时再以独立提案引入。
- 直接推送到 `main` 被规则集拒绝。由于管理员旁路仅限 PR 场景，该限制同样适用于管理员。

**English**

- `main` stays protected, deployable, and releasable; it must never depend on unmerged local work.
- Working branches are short-lived, start from the latest `main`, and are deleted automatically after merge. Name them `<type>/<issue>-<slug>`, for example `fix/18-gate-comment-parser`.
- Allowed `type` values: `docs`, `feat`, `fix`, `chore`, `ci`, `test`, `refactor`. Use lowercase English letters, digits, and hyphens in branch names.
- There is no `develop` branch, long-lived release branch, or merge queue yet; introduce one only through a dedicated proposal when a concrete need exists.
- Direct pushes to `main` are rejected by the ruleset. Because the administrator bypass applies only to pull requests, this restriction also applies to the administrator.

## 合并门禁 / Merge Gates

**中文**

下表是 `main-protection` 规则集对 `main` 的完整约束：

| 门禁 | 生效设置 | 目的 |
| --- | --- | --- |
| Pull Request | 所有进入 `main` 的提交必须来自非目标分支的 PR | 禁止直接改写主干 |
| 审核人数 | 至少 1 位非作者的批准 | 引入第二双眼睛 |
| 代码所有者 | 修改代码所有者路径的 PR 必须获得代码所有者批准 | 保护高影响文件 |
| 最新推送批准 | 最近一次可审核推送必须由推送者以外的人批准 | 防止批准后追加未审代码 |
| 过期批准 | 推送新提交时撤销旧批准 | 批准只对应已审查的差异 |
| 讨论状态 | 所有审查讨论线程必须解决 | 不遗留未处理的阻塞意见 |
| 必需状态检查 | `bilingual-docs` 与 `repository-policy` 必须通过 | 自动验证双语结构与仓库策略 |
| 严格同步 | PR 必须与最新 `main` 同步后通过检查 | 防止旧分支绕过新规则或新测试 |
| 线性历史 | 要求线性历史 | 保持历史清晰可审计 |
| 合并方式 | 仅允许 `squash` | 一个 PR 对应一个可读提交 |
| 禁止操作 | 禁止删除 `main`、禁止非快进强推 | 保护提交历史 |

必需检查来自 [`Repository Gate`](.github/workflows/repository-gate.yml)。审核与检查必须通过 GitHub UI 或 API 可验证，不以聊天中的口头同意代替。

**English**

The following table lists every constraint the `main-protection` ruleset applies to `main`:

| Gate | Active setting | Purpose |
| --- | --- | --- |
| Pull request | Every commit entering `main` must come from a PR whose head is not the target branch | Prevent direct trunk writes |
| Approvals | At least 1 approval from someone other than the author | Add a second pair of eyes |
| Code owner | PRs touching code-owner paths require code owner approval | Protect high-impact files |
| Last push approval | The most recent reviewable push must be approved by someone other than its pusher | Prevent unreviewed commits after approval |
| Stale approvals | Dismiss old approvals when new commits are pushed | Approvals apply only to what was reviewed |
| Conversations | All review discussion threads must be resolved | Leave no blocking comment unaddressed |
| Required checks | `bilingual-docs` and `repository-policy` must pass | Automatically validate bilingual structure and repository policy |
| Strict sync | The PR must be up to date with `main` before checks count | Prevent an old branch from avoiding newer rules or tests |
| Linear history | Linear history is required | Keep history clear and auditable |
| Merge method | Only `squash` is allowed | One readable commit per PR |
| Prohibited actions | Deleting `main` and non-fast-forward force-pushes are blocked | Protect commit history |

The required checks come from [`Repository Gate`](.github/workflows/repository-gate.yml). Reviews and checks must be verifiable in GitHub's UI or API; verbal agreement in chat does not replace them.

## 管理员旁路 / Administrator Bypass

**中文**

规则集把仓库 `admin` 角色配置为仅可在 Pull Request 上绕过规则的例外角色。它不能让管理员直接推送到 `main`，只用于以下情况：

- 仓库初始化或单人维护阶段，PR 没有第二位审核者可批准；
- 规则配置错误导致合法变更加死锁，需要恢复；
- 紧急安全或数据保护事件需要优先处理。

使用旁路时必须同时满足：自动检查真实通过、在 PR 中写明原因与影响范围、没有得到批准的审核要求不能由作者伪造、事件结束后补充复盘或整改 Issue。**旁路绝不能用于跳过失败检查、未经审查的代码或规避正常审查。** 审核者充足时，应优先邀请他人审核。

**English**

The ruleset gives the repository `admin` role an exception that bypasses rules only on pull requests. It does not let an administrator push directly to `main`; it exists only for these cases:

- repository bootstrap or sole-maintainer periods when no second reviewer is available to approve a PR;
- recovery when a misconfigured rule deadlocks a legitimate change;
- urgent security or data-protection incidents that require priority handling.

Any bypass must satisfy all of the following: automated checks genuinely pass; the PR states the reason and scope; unfulfilled review requirements are never faked by the author; and a retrospective or remediation issue is opened afterward when warranted. **A bypass must never skip failed checks, unreviewed code, or normal review.** When reviewers are available, invite them first.

## 审查规则 / Review Rules

**中文**

- 作者保证 PR 范围小、描述准确、验证证据可复现，并对 AI 辅助生成的内容承担全部责任。
- 审核者检查正确性、范围、测试、双语一致性、许可证、安全与文档影响；只点赞不构成有意义的审查。
- 有阻塞意见时使用 Request changes；作者修改后重新请求审核。若作者已无权限重新打开评论，可新开讨论线程说明。
- 代码所有者对高影响路径的变更负最终审核责任；作者不能以自己的批准满足门禁。
- 审核通过不代表放弃后续缺陷修复；发现严重问题时通过新 Issue/PR 或安全渠道处理。

**English**

- Authors keep PRs small, descriptions accurate, and verification evidence reproducible, and take full responsibility for AI-assisted content.
- Reviewers check correctness, scope, tests, bilingual consistency, licensing, security, and documentation impact. A bare approval without meaningful review does not qualify.
- Use Request changes when a blocking concern exists; authors re-request review after updating. If an author cannot reopen a comment, start a new thread explaining the fix.
- Code owners hold final review responsibility for changes to high-impact paths; authors cannot satisfy the gate with their own approval.
- Approval does not prevent follow-up fixes. Handle serious later findings through a new issue, PR, or private security channel.

## Issue 管理 / Issue Management

**中文**

Issue 分为缺陷（`type: bug`）、功能提案（`type: feature`）、文档（`type: docs`）、杂务（`type: chore`）与疑问（`type: question`）。新 Issue 自动带有 `status: needs-triage`，由维护者或获授权的智能体分类：

| 标签 | 含义 |
| --- | --- |
| `status: needs-triage` | 等待确认范围、优先级或重复情况 |
| `status: accepted` | 已接受，可以开始实现或撰写 |
| `status: blocked` | 被外部依赖、决策或其他 Issue 阻塞 |
| `status: waiting-for-author` | 等待作者补充信息或回应 |
| `area: repository`、`area: docs`、`area: threejs`、`area: art`、`area: planning` | 主要涉及的领域 |

维护者应确认可复现性、搜索重复项、明确验收标准与范围外事项。PR 合并时用 `Closes #<number>` 自动关闭对应 Issue；不应仅因已有 PR 就提前关闭。关闭为“不计划处理”时说明原因，不静默关闭。当前不启用自动陈旧 Issue 清理机器人。

**English**

Issues are grouped as bugs (`type: bug`), feature proposals (`type: feature`), documentation (`type: docs`), chores (`type: chore`), and questions (`type: question`). New issues start with `status: needs-triage`; a maintainer or authorized agent triages them:

| Label | Meaning |
| --- | --- |
| `status: needs-triage` | Awaiting confirmation of scope, priority, or duplication |
| `status: accepted` | Accepted and ready for implementation or writing |
| `status: blocked` | Blocked by an external dependency, decision, or another issue |
| `status: waiting-for-author` | Waiting for the author to add information or respond |
| `area: repository`, `area: docs`, `area: threejs`, `area: art`, `area: planning` | Main area affected |

Maintainers confirm reproducibility, search for duplicates, and clarify acceptance criteria and out-of-scope items. Merging a PR with `Closes #<number>` closes the matching issue automatically; do not close early merely because a PR exists. Explain why an issue is closed as not planned instead of closing it silently. No automatic stale-issue cleanup bot is enabled at this stage.

## 合并与发布 / Merging and Releases

**中文**

- PR 只有在[合并门禁](#合并门禁--merge-gates)全部满足、作者停止推送且评审讨论全部解决后才能合并。
- 合并由维护者或被用户明确授权的智能体执行，命令示例为 `gh pr merge <number> --squash --delete-branch`；启用自动合并也仍须通过全部门禁。
- 仓库已关闭合并提交与变基合并，只保留压缩合并。PR 标题需符合 Conventional Commits。
- 当前尚无正式版本。首个发布前必须另行提交发布流程提案，至少说明版本号、构建复现、产物校验、发行说明与许可证合规；不得把未发布的构建标为稳定版。

**English**

- A PR may merge only after every [merge gate](#合并门禁--merge-gates) passes, the author has stopped pushing, and every review discussion is resolved.
- A maintainer or an agent explicitly authorized by the user performs the merge, for example `gh pr merge <number> --squash --delete-branch`; auto-merge, when enabled, must also satisfy every gate.
- Merge commits, rebase merging, and branch deletion are configured off; only squash merging remains. PR titles follow Conventional Commits.
- There are no official releases yet. Before the first release, submit a separate release-process proposal covering at least versioning, reproducible builds, artifact verification, release notes, and license compliance. Never label an unpublished build as stable.

## 修改规则 / Changing the Rules

**中文**

1. 先通过 Issue 说明动机、风险、受影响的角色与回滚方式。
2. 在同一个 PR 中修改 `GOVERNANCE.md`、相关模板/技能，以及必要时 `scripts/` 与工作流；本地验证成功和失败两条路径。
3. 规则所有者审核批准。涉及收紧权限、增加必需检查或改变必需检查名称时，管理员必须确认 GitHub 规则集、分支保护、标签和仓库设置与文档一致。
4. 合并后核对实际设置并记录验证结果。若 GitHub 当前套餐或权限不支持某项设置，必须在 Issue 中明确记录并选择替代方案，不能只在文档里声称已经生效。

**English**

1. First explain the motivation, risks, affected roles, and rollback approach in an issue.
2. Update `GOVERNANCE.md`, related templates and skills, and when needed `scripts/` and workflows in the same PR; verify both passing and failing paths locally.
3. Rule owners review and approve. When permissions tighten, required checks are added, or required check names change, the administrator must confirm that GitHub rulesets, branch protection, labels, and repository settings match the documentation.
4. After merge, inspect the live settings and record verification results. If the current GitHub plan or permissions cannot support a setting, document that explicitly in the issue and choose an alternative; never claim in documentation that an inactive setting is in force.

## 安全 / Security

**中文**

发现漏洞或泄露时，不在公开 Issue 中披露可利用细节，按 [SECURITY.md](SECURITY.md) 私下报告。涉及工作流权限、第三方 Action、依赖或规则集绕过路径的问题也属于安全范围。

**English**

If you find a vulnerability or leak, do not disclose exploitable details in a public issue; report it privately as described in [SECURITY.md](SECURITY.md). Workflow permissions, third-party actions, dependencies, and ruleset-bypass paths are also in security scope.
