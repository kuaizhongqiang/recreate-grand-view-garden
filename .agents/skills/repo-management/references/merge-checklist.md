# 合并前检查清单 / Pre-Merge Checklist

> 在点击合并或运行合并命令前逐项核对；任何一项不满足都应停止。
> Verify every item before clicking merge or running a merge command; stop if any item fails.

## 范围与关联 / Scope and Linking

**中文**

- [ ] PR 关联了正确的 Issue，使用 `Closes #<number>`，范围与 Issue 的验收标准一致。
- [ ] PR 标题符合 Conventional Commits，正文包含中英文摘要、变更类型和真实验证结果。
- [ ] diff 中没有无关重构、调试残留、密钥、个人数据或未授权素材。
- [ ] 若涉及策划内容，已区分既定事实、初步方向、提案与未决问题。

**English**

- [ ] The PR links the correct issue with `Closes #<number>`, and its scope matches the issue's acceptance criteria.
- [ ] The PR title follows Conventional Commits; the body contains both summaries, the change type, and real verification results.
- [ ] The diff has no unrelated refactoring, debug leftovers, secrets, personal data, or unauthorized assets.
- [ ] If planning content is involved, settled facts, initial direction, proposals, and open questions are clearly distinguished.

## 自动检查 / Automated Checks

**中文**

- [ ] `npm test` 与 `npm run check` 在本地通过，或 PR 提供了等效且可复现的 CI 通过证据。
- [ ] `gh pr checks <N> --required` 显示 `bilingual-docs` 与 `repository-policy` 都通过。
- [ ] 通过的检查对应最新 head 提交，而不是更新分支或推送修复前的旧提交。
- [ ] 分支与最新 `main` 同步；若落后，已更新分支并重新等待检查与审核。
- [ ] 失败若曾出现，已确认根因修复；没有通过跳过测试、删除校验或重命名检查来变绿。

**English**

- [ ] `npm test` and `npm run check` pass locally, or the PR provides equivalent, reproducible CI evidence.
- [ ] `gh pr checks <N> --required` shows both `bilingual-docs` and `repository-policy` passing.
- [ ] Passing checks belong to the latest head commit, not an older commit from before a branch update or fix.
- [ ] The branch is up to date with `main`; if it was behind, it has been updated and checks and reviews have been refreshed.
- [ ] Any earlier failure was fixed at its root cause; no tests were skipped, validators removed, or checks renamed to turn it green.

## 人工审查 / Human Review

**中文**

- [ ] 至少一位非作者的审核者已批准，且 `reviewDecision` 为 `APPROVED`。
- [ ] `CODEOWNERS` 要求的代码所有者已批准涉及的受保护路径。
- [ ] 最近一次可审核推送由推送者以外的人批准；推送新提交后已重新取得所需批准。
- [ ] 所有审查讨论线程均已解决，没有未处理的 Request changes。
- [ ] 作者已停止推送，PR 不是 Draft。
- [ ] 若使用管理员旁路，仓库管理员已明确授权并在 PR 中记录原因、范围、检查结果与后续措施；自动检查真实通过。

**English**

- [ ] At least one non-author reviewer has approved, and `reviewDecision` is `APPROVED`.
- [ ] Code owners required by `CODEOWNERS` have approved the protected paths involved.
- [ ] The most recent reviewable push was approved by someone other than its pusher; required approvals were refreshed after new commits.
- [ ] Every review discussion thread is resolved, with no outstanding Request changes.
- [ ] The author has stopped pushing and the PR is not a Draft.
- [ ] If an administrator bypass is used, the repository administrator explicitly authorized it and the PR records the reason, scope, check results, and follow-up; automated checks genuinely pass.

## 合并动作 / Merge Action

**中文**

- [ ] 用户已明确授权执行本次合并。
- [ ] `gh pr view <N> --json isDraft,baseRefName,mergeStateStatus,reviewDecision` 的读取结果支持合并。
- [ ] base 为 `main`，head 为预期的工作分支，合并方式只有 squash。
- [ ] 命令为 `gh pr merge <N> --repo kuaizhongqiang/recreate-grand-view-garden --squash --delete-branch`；只有满足旁路条件且获得明确授权时才加 `--admin`。
- [ ] 未使用直接推送、强推、删除 `main` 或绕过失败检查来达到合并目的。

**English**

- [ ] The user explicitly authorized this merge.
- [ ] The `gh pr view <N> --json isDraft,baseRefName,mergeStateStatus,reviewDecision` result supports merging.
- [ ] The base is `main`, the head is the expected working branch, and squash is the only merge method.
- [ ] The command is `gh pr merge <N> --repo kuaizhongqiang/recreate-grand-view-garden --squash --delete-branch`; add `--admin` only when bypass conditions and explicit authorization are both satisfied.
- [ ] No direct push, force-push, deletion of `main`, or bypass of failed checks was used to achieve the merge.

## 合并后 / After Merge

**中文**

- [ ] PR 状态为 `MERGED`，合并标题清晰且符合 Conventional Commits，远端 head 分支已删除。
- [ ] 关联 Issue 已自动关闭；若未关闭，已在确认修复进入 `main` 后补上说明并关闭。
- [ ] `main` 上的 `Repository Gate` 通过。
- [ ] 本地已切回 `main` 并快进拉取，已合并的本地工作分支已删除。
- [ ] 旁路记录与后续 Issue 已核对；文档与 GitHub 实际设置一致。

**English**

- [ ] The PR state is `MERGED`, the merge title is clear and follows Conventional Commits, and the remote head branch is deleted.
- [ ] The linked issue closed automatically, or was closed with an explanation after confirming the fix is on `main`.
- [ ] `Repository Gate` passes on `main`.
- [ ] Locally, `main` is checked out and fast-forward pulled, and the merged local working branch is deleted.
- [ ] Bypass records and follow-up issues are verified, and documentation matches the actual GitHub settings.
