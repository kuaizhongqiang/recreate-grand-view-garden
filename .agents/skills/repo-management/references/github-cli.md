# GitHub CLI 速查 / GitHub CLI Cookbook

> 先执行只读查询确认状态；任何变更命令都必须有用户的明确授权。
> Start with read-only queries to confirm state; every mutating command requires explicit user authorization.

## 仓库约定 / Repository Conventions

**中文**

- 仓库：`kuaizhongqiang/recreate-grand-view-garden`
- 默认及受保护分支：`main`
- 必需检查：`bilingual-docs`、`repository-policy`
- 规则集：`main-protection`
- 合并方式：仅 squash，合并后删除 head 分支
- 示例中的 `<N>`、`<branch>`、`<file>` 是占位符，执行前替换为已核实的具体值。

**English**

- Repository: `kuaizhongqiang/recreate-grand-view-garden`
- Default and protected branch: `main`
- Required checks: `bilingual-docs`, `repository-policy`
- Ruleset: `main-protection`
- Merge method: squash only, deleting the head branch after merge
- Placeholders such as `<N>`, `<branch>`, and `<file>` must be replaced with verified concrete values before running a command.

## 只读核对 / Read-Only Verification

**中文**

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

先用这些命令确认登录账号、仓库可见性、Issue/PR 状态、最新审核与最新提交上的检查；不要用缓存记忆代替实时结果。

**English**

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

Use these first to confirm the signed-in account, repository visibility, issue/PR state, latest reviews, and checks on the latest commit. Never substitute remembered or cached state for fresh results.

## Issue 操作 / Issue Operations

**中文**

以下命令都会修改 GitHub 上的条目，只可在获授权后使用：

```text
gh issue view <N> --repo kuaizhongqiang/recreate-grand-view-garden --comments
gh issue edit <N> --repo kuaizhongqiang/recreate-grand-view-garden --add-label "status: accepted" --remove-label "status: needs-triage"
gh issue edit <N> --repo kuaizhongqiang/recreate-grand-view-garden --add-label "status: blocked"
gh issue comment <N> --repo kuaizhongqiang/recreate-grand-view-garden --body-file <file>
gh issue close <N> --repo kuaizhongqiang/recreate-grand-view-garden --reason completed --comment "已在 <PR 链接> 验证并合并。"
```

关闭前确认原因与证据；`not planned` 必须说明为什么不计划处理。不要用评论代替真实的审核或合并记录，也不要在公开 Issue 中粘贴安全报告细节。

**English**

Every command below mutates GitHub and may be used only with authorization:

```text
gh issue view <N> --repo kuaizhongqiang/recreate-grand-view-garden --comments
gh issue edit <N> --repo kuaizhongqiang/recreate-grand-view-garden --add-label "status: accepted" --remove-label "status: needs-triage"
gh issue edit <N> --repo kuaizhongqiang/recreate-grand-view-garden --add-label "status: blocked"
gh issue comment <N> --repo kuaizhongqiang/recreate-grand-view-garden --body-file <file>
gh issue close <N> --repo kuaizhongqiang/recreate-grand-view-garden --reason completed --comment "Verified and merged in <PR link>."
```

Confirm the reason and evidence before closing; `not planned` requires an explanation. Never replace a real review or merge record with a comment, and never paste security-report details into a public issue.

## PR、审查与合并 / Pull Requests, Reviews, and Merging

**中文**

创建 PR 前确保分支已推送，正文文件按模板完整填写：

```text
gh pr create --repo kuaizhongqiang/recreate-grand-view-garden --base main --head <branch> --title "<conventional title>" --body-file <file> --draft
gh pr ready <N> --repo kuaizhongqiang/recreate-grand-view-garden
gh pr edit <N> --repo kuaizhongqiang/recreate-grand-view-garden --body-file <file>
```

审查意见可使用评论或 Request changes；`--approve` 只能由具备权限的人类审核者本人执行，智能体不得代填：

```text
gh pr review <N> --repo kuaizhongqiang/recreate-grand-view-garden --comment --body-file <file>
gh pr review <N> --repo kuaizhongqiang/recreate-grand-view-garden --request-changes --body-file <file>
```

分支落后时更新分支，等待新提交上的检查与审核：

```text
gh pr update-branch <N> --repo kuaizhongqiang/recreate-grand-view-garden
```

全部门禁与用户授权都满足后，压缩合并并删除分支：

```text
gh pr merge <N> --repo kuaizhongqiang/recreate-grand-view-garden --squash --delete-branch
```

仅当满足 [`GOVERNANCE.md`](../../../../GOVERNANCE.md) 中的管理员旁路条件、仓库管理员明确授权，且所有自动检查已真实通过时：

```text
gh pr merge <N> --repo kuaizhongqiang/recreate-grand-view-garden --squash --delete-branch --admin
```

**English**

Make sure the branch is pushed and the body file is complete according to the template before creating a PR:

```text
gh pr create --repo kuaizhongqiang/recreate-grand-view-garden --base main --head <branch> --title "<conventional title>" --body-file <file> --draft
gh pr ready <N> --repo kuaizhongqiang/recreate-grand-view-garden
gh pr edit <N> --repo kuaizhongqiang/recreate-grand-view-garden --body-file <file>
```

Review feedback may use a comment or Request changes; only an authorized human reviewer may submit `--approve` themselves, never an agent on their behalf:

```text
gh pr review <N> --repo kuaizhongqiang/recreate-grand-view-garden --comment --body-file <file>
gh pr review <N> --repo kuaizhongqiang/recreate-grand-view-garden --request-changes --body-file <file>
```

When the branch is behind, update it and wait for checks and reviews on the new commit:

```text
gh pr update-branch <N> --repo kuaizhongqiang/recreate-grand-view-garden
```

Once every gate and user authorization is satisfied, squash-merge and delete the branch:

```text
gh pr merge <N> --repo kuaizhongqiang/recreate-grand-view-garden --squash --delete-branch
```

Only when the administrator-bypass conditions in [`GOVERNANCE.md`](../../../../GOVERNANCE.md) hold, the repository administrator explicitly authorizes it, and every automated check has genuinely passed:

```text
gh pr merge <N> --repo kuaizhongqiang/recreate-grand-view-garden --squash --delete-branch --admin
```

## 规则集与设置核对 / Rulesets and Settings Verification

**中文**

以下只读命令用于核对实际启用的规则与仓库设置：

```text
gh api repos/kuaizhongqiang/recreate-grand-view-garden/rulesets
gh api repos/kuaizhongqiang/recreate-grand-view-garden/rulesets/<ruleset-id>
gh api repos/kuaizhongqiang/recreate-grand-view-garden --jq '{visibility,allow_squash_merge,allow_merge_commit,allow_rebase_merge,allow_auto_merge,delete_branch_on_merge,allow_update_branch}'
gh api repos/kuaizhongqiang/recreate-grand-view-garden/actions/permissions
gh api repos/kuaizhongqiang/recreate-grand-view-garden/actions/permissions/workflow
```

修改规则集、仓库设置或权限前必须取得用户明确授权并说明回滚方式；修改后重新读取实际状态，不根据请求成功与否猜测最终配置。

**English**

These read-only commands verify the rules and repository settings actually active:

```text
gh api repos/kuaizhongqiang/recreate-grand-view-garden/rulesets
gh api repos/kuaizhongqiang/recreate-grand-view-garden/rulesets/<ruleset-id>
gh api repos/kuaizhongqiang/recreate-grand-view-garden --jq '{visibility,allow_squash_merge,allow_merge_commit,allow_rebase_merge,allow_auto_merge,delete_branch_on_merge,allow_update_branch}'
gh api repos/kuaizhongqiang/recreate-grand-view-garden/actions/permissions
gh api repos/kuaizhongqiang/recreate-grand-view-garden/actions/permissions/workflow
```

Before changing rulesets, repository settings, or permissions, obtain explicit user authorization and explain rollback. After a change, reread the live state; never guess the final configuration from whether a request appeared to succeed.
