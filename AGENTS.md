# AGENTS.md：智能体协作指南 / Agent Collaboration Guide

> 本文件适用于在本仓库工作的人类协作者与 AI 智能体，是仓库级工作约束。
> This file applies to human collaborators and AI agents working in this repository. It defines repository-wide working rules.

## 先读这些 / Read First

**中文**

1. 开始工作前阅读 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [GOVERNANCE.md](GOVERNANCE.md)，了解完整流程与合并门禁。
2. 涉及文档新建、修改、翻译或评审时，阅读 [双语文档技能](.agents/skills/bilingual-docs/SKILL.md) 及其[术语表](.agents/skills/bilingual-docs/references/glossary.md)。
3. 涉及 Issue 分类、PR 创建或审查、合并、收尾或规则集检查时，阅读 [仓库管理技能](.agents/skills/repo-management/SKILL.md) 及其参考清单。
4. 若文档、脚本与 GitHub 实际生效的设置不一致，停止有风险的操作并指出差异；不要猜测门禁状态。

**English**

1. Before starting, read [CONTRIBUTING.md](CONTRIBUTING.md) and [GOVERNANCE.md](GOVERNANCE.md) for the complete workflow and merge gates.
2. When creating, editing, translating, or reviewing documentation, read the [bilingual documentation skill](.agents/skills/bilingual-docs/SKILL.md) and its [glossary](.agents/skills/bilingual-docs/references/glossary.md).
3. When triaging issues, creating or reviewing pull requests, merging, closing out work, or inspecting rulesets, read the [repository management skill](.agents/skills/repo-management/SKILL.md) and its reference checklists.
4. If the documentation or scripts disagree with the settings actually active on GitHub, stop risky operations and report the difference. Never guess the gate status.

## 项目事实 / Project Facts

**中文**

- 项目目标：以三维场景重现《红楼梦》中的大观园，面向公众开放源代码。
- 初步技术方向：使用 Three.js 构建三维场景。
- 初步美术方向：水墨三维与三渲二。
- 当前阶段：仓库治理与协作基础设施已经先行搭建，策划文档尚未完成。
- 仓库事实以当前文件与 GitHub 设置为准；未经确认的路线图、场景清单、角色设定、技术方案不得写成既定事实。

**English**

- Project goal: recreate the Grand View Garden from *Dream of the Red Chamber* as 3D scenes in an open-source project.
- Initial technology direction: Three.js for the 3D scenes.
- Initial art direction: ink-wash 3D and cel-shaded rendering.
- Current stage: repository governance and collaboration infrastructure come first; the planning documents are not yet complete.
- Repository facts come from the current files and live GitHub settings. Unconfirmed roadmaps, scene lists, character designs, and technical plans must not be written as settled decisions.

## 不可协商的规则 / Non-Negotiable Rules

**中文**

1. **文档中英对照。** 每个 Markdown 文档都必须遵循双语文档技能中的结构：双语标题，每个二级标题下有非空的 `**中文**` 与 `**English**` 块；中英文必须同步更新，不能留下待翻译占位。`LICENSE` 中的标准英文法律文本是唯一例外，不得改写。
2. **变更必须经过 Pull Request。** 不直接向受保护的 `main` 推送，不强推，不删除受保护分支，不绕过自动检查，不伪造审核。智能体只有在用户明确要求时才可合并、关闭 Issue/PR、修改标签或规则集。
3. **策划未定稿就明确标注。** 新想法写成提案或开放问题，说明假设、影响和待决事项；不得把草案伪装成已批准的范围、数值、建筑布局或美术规格。
4. **素材与依赖必须可追溯。** 只加入许可证兼容的原创、公有领域或已获授权的内容；记录来源、作者、许可证和修改。禁止加入未获授权的游戏、影视、扫描模型、字体、贴图或文本。
5. **不得提交敏感信息。** 不写入密钥、令牌、私密联系方式、用户数据或内部地址；发现泄露时按 [SECURITY.md](SECURITY.md) 私下报告。
6. **门禁失败先修根因。** 不通过删除测试、放宽校验、改名绕过必需检查或使用管理员旁路来掩盖失败。

**English**

1. **Paired Chinese–English documentation.** Every Markdown document must follow the bilingual documentation skill: a bilingual title and, under every H2, non-empty `**中文**` and `**English**` blocks. Update both languages together; never leave translation placeholders. The canonical English legal text in `LICENSE` is the only exception and must not be rewritten.
2. **Every change goes through a pull request.** Never push directly to protected `main`, force-push, delete a protected branch, bypass automated checks, or fabricate a review. Agents may merge, close an issue or PR, change labels, or change rulesets only when the user explicitly asks.
3. **Label unfinished plans as unfinished.** Write new ideas as proposals or open questions, with assumptions, impact, and decisions still pending. Never present drafts as approved scope, numbers, architectural layouts, or art specifications.
4. **Assets and dependencies must be traceable.** Add only original, public-domain, or properly licensed content; record source, author, license, and modifications. Never add unauthorized assets from games, films, scanned models, fonts, textures, or texts.
5. **Never commit sensitive information.** No keys, tokens, private contact details, user data, or internal addresses. Report a leak privately as described in [SECURITY.md](SECURITY.md).
6. **Fix failed gates at the root cause.** Never hide a failure by deleting tests, weakening checks, renaming required checks, or using an administrator bypass.

## 工作流程 / Workflow

**中文**

1. 先搜索现有 Issue；没有合适条目时，用 `.github/ISSUE_TEMPLATE/` 中的表单新建。
2. 从最新 `main` 创建短生命周期分支，命名为 `<type>/<issue>-<slug>`，例如 `docs/12-bilingual-glossary`。
3. 提交信息与 PR 标题使用 Conventional Commits，例如 `docs(governance): clarify the review gate`。
4. 在本地运行 `npm test` 与 `npm run check`；如修改了校验器或工作流，还要验证对应失败场景。
5. 按 [PR 模板](.github/PULL_REQUEST_TEMPLATE.md) 创建 PR，关联 Issue，提供中英文摘要、验证证据、文档与素材检查结果。
6. 回应审查意见，解决全部讨论线程。合并由维护者或被明确授权的智能体执行，只使用压缩合并；详细条件见 [GOVERNANCE.md](GOVERNANCE.md)。

**English**

1. Search existing issues first; if none fits, open one using a form under `.github/ISSUE_TEMPLATE/`.
2. Create a short-lived branch from the latest `main` named `<type>/<issue>-<slug>`, for example `docs/12-bilingual-glossary`.
3. Use Conventional Commits for commit messages and the PR title, for example `docs(governance): clarify the review gate`.
4. Run `npm test` and `npm run check` locally. If you changed validators or workflows, also verify the corresponding failure cases.
5. Open a pull request using the [PR template](.github/PULL_REQUEST_TEMPLATE.md), link the issue, and provide Chinese and English summaries, verification evidence, and documentation and asset checks.
6. Address review comments and resolve every discussion thread. A maintainer or an explicitly authorized agent merges with squash only; see [GOVERNANCE.md](GOVERNANCE.md) for the full conditions.

## 双语写作 / Bilingual Writing

**中文**

每个二级标题下都按下面的结构组织；其中 `**中文**` 与 `**English**` 必须各自独占一行，且内容不能为空：

```md
## 标题 / Heading

**中文**

中文正文。

**English**

English text.
```

中文是完整表达，英文是等价表达，不做逐字硬译。命令、文件路径、链接目标、数字与门禁名称必须完全一致。章节标题也必须是双语。代码块中的示例不会被执行检查脚本当作结构；表格、列表和引用可以正常使用。

**English**

Organize every H2 section as shown below. `**中文**` and `**English**` must each appear on their own line, and neither block may be empty:

```md
## 标题 / Heading

**中文**

中文正文。

**English**

English text.
```

Chinese and English must carry equivalent meaning, not a word-for-word gloss. Commands, file paths, link targets, numbers, and gate names must match exactly. Section headings must also be bilingual. Examples inside fenced code blocks are ignored by the structural checker; tables, lists, and blockquotes work normally.

## 目录职责 / Directory Ownership

**中文**

| 路径 | 职责 |
| --- | --- |
| `AGENTS.md`、`README.md`、`CONTRIBUTING.md`、`GOVERNANCE.md`、`SECURITY.md` | 面向协作者与智能体的双语入口和规则 |
| `.agents/skills/` | 可复用的项目技能与参考资料 |
| `.github/` | PR/Issue 模板、CODEOWNERS、工作流与依赖更新配置 |
| `scripts/` | 零第三方依赖的门禁校验器及测试 |
| `.github/CODEOWNERS`、`.github/workflows/`、`GOVERNANCE.md` | 必须经过代码所有者审核的高影响区域 |

**English**

| Path | Responsibility |
| --- | --- |
| `AGENTS.md`, `README.md`, `CONTRIBUTING.md`, `GOVERNANCE.md`, `SECURITY.md` | Bilingual entry points and rules for collaborators and agents |
| `.agents/skills/` | Reusable project skills and reference material |
| `.github/` | PR and issue templates, CODEOWNERS, workflows, and dependency update configuration |
| `scripts/` | Gate validators and tests with no third-party dependencies |
| `.github/CODEOWNERS`, `.github/workflows/`, `GOVERNANCE.md` | High-impact areas that require code owner review |

## 完成标准 / Definition of Done

**中文**

- 改动范围与关联 Issue 一致，没有夹带无关重构。
- 文档和模板保持中英对照；术语与[术语表](.agents/skills/bilingual-docs/references/glossary.md)一致。
- `npm test` 与 `npm run check` 均通过；修复缺陷时补充能复现问题的测试。
- 新增素材、依赖或工作流时，已检查许可证、来源、权限与供应链风险。
- PR 已关联 Issue、填写双语摘要、解决审查讨论，并满足 [GOVERNANCE.md](GOVERNANCE.md) 的全部合并条件。

**English**

- The change matches its linked issue and contains no unrelated refactoring.
- Documentation and templates remain bilingual, using the terminology in the [glossary](.agents/skills/bilingual-docs/references/glossary.md).
- `npm test` and `npm run check` pass. Bug fixes add a test that reproduces the problem.
- New assets, dependencies, or workflows have been reviewed for license, provenance, permissions, and supply-chain risk.
- The PR links an issue, includes bilingual summaries, resolves review threads, and satisfies every merge condition in [GOVERNANCE.md](GOVERNANCE.md).

## 需要帮助时 / When in Doubt

**中文**

优先选择更小的改动、更清楚的证据和更明确的待决问题。不要把“暂时没写”“尚未确认”“需要评审”改成看似确定的陈述。涉及安全、许可证或权限的疑问，先停止相关操作，再通过 Issue 或私下安全报告提出。

**English**

Prefer a smaller change, clearer evidence, and an explicit open question. Do not turn “not written yet,” “unconfirmed,” or “needs review” into statements that sound settled. If security, licensing, or permissions are unclear, pause the relevant action and raise it through an issue or a private security report.
