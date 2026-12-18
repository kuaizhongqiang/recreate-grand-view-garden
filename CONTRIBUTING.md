# 参与贡献 / Contributing

> 感谢你帮助大观园项目把仓库基础、文档与未来的三维场景做扎实。
> Thank you for helping the Grand View Garden project build solid repository foundations, documentation, and eventually 3D scenes.

## 协作期望 / Collaboration Expectations

**中文**

- 对事不对人，基于证据讨论问题，说明取舍与影响范围。
- 尊重仓库当前阶段：策划文档尚未完成，未经评审的构想只能作为提案。
- 提交前自行完成基本核查；评审是共同把关，不是替作者补作业。
- 不在公开 Issue、PR、提交或日志中泄露密钥、个人数据或未公开的安全细节。

**English**

- Discuss ideas on their merits, ground disagreements in evidence, and explain trade-offs and impact.
- Respect the current stage: the planning documents are not finished, and unapproved ideas stay proposals.
- Do your own basic checks before submitting; review is shared quality control, not a substitute for author due diligence.
- Never expose secrets, personal data, or undisclosed security details in public issues, PRs, commits, or logs.

## 本地环境 / Local Setup

**中文**

本阶段只需要 Git、GitHub CLI（可选，用于 Issue/PR 操作）与 Node.js 22 或更高版本。校验脚本只使用 Node.js 内置模块，无需安装依赖，也没有可运行的 3D 应用。

```text
node --version
npm test
npm run check
```

如果只需要检查一类规则，可分别运行 `npm run check:docs` 或 `npm run check:repo`。

**English**

At this stage you only need Git, the GitHub CLI (optional, for issue and PR operations), and Node.js 22 or newer. The validators use only Node.js built-in modules, so there are no dependencies to install, and there is no runnable 3D application yet.

```text
node --version
npm test
npm run check
```

To check one rule family only, run `npm run check:docs` or `npm run check:repo`.

## 提交流程 / Change Workflow

**中文**

1. 搜索现有 Issue；新问题或提案使用仓库提供的表单，说明期望结果、背景和范围。
2. 从最新 `main` 创建分支：`<type>/<issue>-<slug>`。`type` 使用 `docs`、`feat`、`fix`、`chore`、`ci`、`test` 或 `refactor`。
3. 小而聚焦地修改；同时更新受影响的中英文文档、测试与模板。
4. 在本地运行 `npm test` 和 `npm run check`。
5. 推送分支并按 [PR 模板](.github/PULL_REQUEST_TEMPLATE.md) 创建 Pull Request，使用 `Closes #<issue>` 关联条目。
6. 回应评审、解决讨论，等待必需检查与审核全部满足后，由维护者压缩合并。

**English**

1. Search existing issues. For a new problem or proposal, use a repository issue form and explain the desired outcome, context, and scope.
2. Create a branch from the latest `main`: `<type>/<issue>-<slug>`. Use `docs`, `feat`, `fix`, `chore`, `ci`, `test`, or `refactor` as `type`.
3. Keep changes small and focused; update the affected Chinese and English docs, tests, and templates together.
4. Run `npm test` and `npm run check` locally.
5. Push the branch and open a pull request following the [PR template](.github/PULL_REQUEST_TEMPLATE.md), linking the issue with `Closes #<issue>`.
6. Address review comments and resolve discussions. Once required checks and reviews are satisfied, a maintainer merges with squash.

## 提交信息 / Commit Messages

**中文**

提交信息与最终 PR 标题采用 Conventional Commits：

```text
<type>(<scope>): <summary>
```

- `type` 使用 `docs`、`feat`、`fix`、`chore`、`ci`、`test`、`refactor` 或 `revert`。
- `scope` 可选；当前可使用 `repo`、`docs`、`skills`、`ci`，未来按模块补充。
- 摘要清楚说明结果，中英文均可；破坏性变更用 `!` 并在正文说明迁移方式。

仓库只启用压缩合并，因此 PR 标题会成为最终提交标题，必须清晰并符合上述格式。

**English**

Commit messages and the final PR title follow Conventional Commits:

```text
<type>(<scope>): <summary>
```

- `type` is `docs`, `feat`, `fix`, `chore`, `ci`, `test`, `refactor`, or `revert`.
- `scope` is optional; current scopes include `repo`, `docs`, `skills`, and `ci`, with future scopes added per module.
- The summary states the outcome clearly and may be written in Chinese or English. Mark breaking changes with `!` and explain migration in the body.

The repository uses squash merging only, so the PR title becomes the final commit subject and must be clear and follow this format.

## 文档要求 / Documentation Requirements

**中文**

所有受版本控制的 Markdown 文档都必须中英对照：双语标题，每个 H2 下有非空 `**中文**` 与 `**English**` 块。不要在只改一种语言的情况下合并；如果暂时无法完成翻译，请把 PR 保持为 Draft，并在关联 Issue 中说明待办。PR 标题使用一种语言，PR 正文需提供中英文摘要；Issue 和评审讨论可使用中文或英文。

新建或修改文档前阅读[双语文档技能](.agents/skills/bilingual-docs/SKILL.md)，术语以[术语表](.agents/skills/bilingual-docs/references/glossary.md)为准。`LICENSE` 的标准英文法律文本不改写。

**English**

All version-controlled Markdown documentation must be paired Chinese–English: a bilingual title and non-empty `**中文**` and `**English**` blocks under every H2. Do not merge while only one language is updated. If translation cannot be completed yet, keep the PR in Draft and record the follow-up on the linked issue. The PR title uses one language, the PR body includes Chinese and English summaries, and issues or review discussions may use Chinese or English.

Read the [bilingual documentation skill](.agents/skills/bilingual-docs/SKILL.md) before creating or editing documentation, and use the [glossary](.agents/skills/bilingual-docs/references/glossary.md) for terminology. Do not rewrite the canonical English legal text in `LICENSE`.

## 素材与许可 / Assets and Licensing

**中文**

只提交原创、公有领域、明确兼容本仓库 MIT 许可证或已获适当授权的内容。每个新增素材应在对应 PR 中记录来源、作者、许可证和改动；若后续建立素材清单，还必须登记到清单中。禁止提交来源不明的贴图、字体、音乐、扫描模型、影视截图或从其他游戏中提取的资源。新增依赖前说明必要性、许可证与维护情况，不要为了小功能引入庞大依赖。

**English**

Submit only original, public-domain, clearly MIT-compatible, or otherwise properly licensed content. Every new asset must record its source, author, license, and modifications in the PR; once an asset manifest exists, it must also be registered there. Never submit textures, fonts, music, scanned models, film stills, or extracted game assets of unknown origin. Before adding a dependency, explain its necessity, license, and maintenance status; avoid large dependencies for small features.

## 审查与合并 / Review and Merge

**中文**

所有改动通过 Pull Request 进入 `main`。合并前必须满足：至少一位其他审核者批准、代码所有者批准、全部讨论已解决、两项必需检查 `bilingual-docs` 与 `repository-policy` 通过，且分支已更新到最新 `main`。仓库只允许压缩合并，禁止强推、删除 `main` 或绕过必需检查。完整规则及管理员恢复旁路见 [GOVERNANCE.md](GOVERNANCE.md)。

**English**

Every change enters `main` through a pull request. Before merging, it needs at least one approval from another reviewer, code owner approval, all discussions resolved, both required checks `bilingual-docs` and `repository-policy` passing, and the branch up to date with `main`. Only squash merges are allowed; force-pushes, deletion of `main`, and bypassing required checks are prohibited. See [GOVERNANCE.md](GOVERNANCE.md) for the complete rules and the administrator recovery bypass.

## 问题与安全 / Issues and Security

**中文**

缺陷、功能提案、文档问题与使用疑问都通过 Issue 表单提出。不要在 Issue 中一次混入多个不相关主题。安全问题不要公开提交，按 [SECURITY.md](SECURITY.md) 私下报告。

**English**

Raise bugs, feature proposals, documentation problems, and usage questions through the issue forms. Do not mix several unrelated topics in one issue. Never report security problems publicly; follow [SECURITY.md](SECURITY.md) instead.

## 需要帮助 / Getting Help

**中文**

如果流程或文档含义不清楚，提交一个聚焦的问题 Issue，说明你尝试过什么、在哪一步卡住。维护者会先澄清规则，再决定是否需要修改文档或模板。

**English**

If a process or document is unclear, open a focused question issue describing what you tried and where you got stuck. Maintainers will clarify the rule first, then decide whether the documentation or templates need changes.
