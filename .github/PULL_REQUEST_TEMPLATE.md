# 拉取请求 / Pull Request

> 请完整填写中英文摘要，并在提交前运行本地校验。
> Complete both summary languages and run the local checks before submitting.

## 摘要 / Summary

**中文**

<!-- 说明改了什么、为什么改，以及与关联 Issue 的关系。 -->
请概述本次变更及其原因。

**English**

<!-- Describe what changed, why it changed, and how it relates to the linked issue. -->
Summarize the change and its rationale.

## 关联 Issue / Linked Issue

**中文**

<!-- 使用 Closes #123 / Fixes #123 自动关闭 Issue；无关联时说明原因。 -->
请替换为实际编号：`Closes #<issue-number>`。如果没有关联 Issue，请说明原因。

**English**

<!-- Use Closes #123 / Fixes #123 to close the issue automatically; explain if none applies. -->
`Closes #<issue-number>`

## 变更类型 / Change Type

**中文**

- [ ] `fix`：修复缺陷
- [ ] `feat`：新增能力
- [ ] `docs`：文档或模板
- [ ] `ci`：工作流或校验
- [ ] `refactor`：不改变行为的重构
- [ ] `chore`：维护或杂务

**English**

- [ ] `fix`: bug fix
- [ ] `feat`: new capability
- [ ] `docs`: documentation or templates
- [ ] `ci`: workflows or checks
- [ ] `refactor`: behavior-preserving restructuring
- [ ] `chore`: maintenance or housekeeping

## 验证 / Verification

**中文**

列出实际执行的命令、结果或截图；不要只写“已测试”。

```text
npm run build
npm test
npm run check
```

- 结果：
- 补充验证（失败场景、手工检查等）：

**English**

List the commands actually run and their results or screenshots; do not write only “tested.”

```text
npm run build
npm test
npm run check
```

- Results:
- Additional verification (failure cases, manual checks, etc.):

## 文档与素材 / Documentation and Assets

**中文**

- [ ] 我已同步更新英文文件、中文 `.zh.md` 对应文件，并在需要时重新生成 `.i18n.yaml` 记录；或本次变更不涉及文档。
- [ ] 新素材具有兼容许可证，并已记录来源、作者、许可证与改动；不涉及素材时勾选此项。
- [ ] 我没有在正式项目内容中使用 emoji；界面图标采用有许可证的第三方矢量图标。
- [ ] 我没有提交密钥、令牌、个人数据或未获授权的第三方内容。
- [ ] 若变更涉及策划内容，我已明确区分既定事实、提案与未决问题。

**English**

- [ ] I updated the English file, Chinese `.zh.md` counterpart, and regenerated the `.i18n.yaml` record where needed, or this change does not affect documentation.
- [ ] New assets have compatible licenses and their source, author, license, and modifications are recorded; check this if no assets are involved.
- [ ] I did not use emoji in formal project content; interface icons use a licensed third-party vector icon library.
- [ ] I did not commit secrets, tokens, personal data, or unauthorized third-party content.
- [ ] If this change touches planning content, I clearly distinguished settled facts, proposals, and open questions.

## 审查与合并 / Review and Merge

**中文**

- [ ] 本地测试和仓库检查通过；若未通过，已在上面说明原因且 PR 保持 Draft。
- [ ] 我知道合并前需要另一位审核者批准、代码所有者批准、全部讨论已解决，以及必需的 `bilingual-docs` 与 `repository-policy` 检查通过。
- [ ] 本次变更不通过管理员旁路规避失败检查；如确需旁路，已在下方记录原因、范围与授权。

**English**

- [ ] Local tests and repository checks pass. If not, the reason is explained above and the PR remains Draft.
- [ ] I understand that merge requires approval from another reviewer, code owner approval, all discussions resolved, and the required `bilingual-docs` and `repository-policy` checks passing.
- [ ] This change does not use an administrator bypass to avoid failed checks. If a bypass is genuinely required, its reason, scope, and authorization are recorded below.

## 旁路与备注 / Bypass and Notes

**中文**

<!-- 可选：记录管理员旁路的原因、授权人与后续 Issue；其他补充信息也可写在这里。 -->
无。

**English**

<!-- Optional: record the reason, authorizer, and follow-up issue for an administrator bypass; add any other context here. -->
None.
