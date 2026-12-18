# 大观园 · Grand View Garden

> 以 Three.js 复刻《红楼梦》大观园的开放源代码项目，探索水墨三维与三渲二的美术表达。
> An open-source project recreating the Grand View Garden from *Dream of the Red Chamber* with Three.js, exploring ink-wash 3D and cel-shaded art direction.

[![Repository Gate](https://github.com/kuaizhongqiang/recreate-grand-view-garden/actions/workflows/repository-gate.yml/badge.svg?branch=main)](https://github.com/kuaizhongqiang/recreate-grand-view-garden/actions/workflows/repository-gate.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2f6f4e.svg)](LICENSE)

## 项目状态 / Project Status

**中文**

- 当前阶段：筹备与仓库基础设施建设，策划文档仍在编写中。
- 已确定的初步方向：使用 Three.js 构建三维场景；美术采用水墨三维与三渲二风格。
- 本仓库目前不包含可运行的 3D 场景、已冻结的策划案或已发布版本。
- 所有仓库文档采用中英对照；许可证为 MIT。

**English**

- Current stage: preparation and repository foundation work. The planning documents are still being written.
- Initial direction: build 3D scenes with Three.js, using ink-wash 3D and cel-shaded art direction.
- This repository does not yet contain a runnable 3D scene, an approved planning baseline, or a published release.
- All repository documentation is paired Chinese–English. The project uses the MIT License.

## 初步方向 / Initial Direction

**中文**

| 主题 | 当前约定 | 状态 |
| --- | --- | --- |
| 三维场景 | Three.js | 初步技术选型，尚未实现 |
| 美术风格 | 水墨三维、三渲二 | 初步风格方向，尚未定稿 |
| 文档语言 | 中文与英文成对出现 | 已生效 |
| 开源许可证 | MIT | 已生效 |

策划文档尚未完成。在正式策划案评审通过前，不应把构想、讨论或草案描述为已经确定的设计规格。

**English**

| Topic | Current convention | Status |
| --- | --- | --- |
| 3D scenes | Three.js | Initial technology choice; not implemented |
| Art direction | Ink-wash 3D and cel-shaded rendering | Initial direction; not finalized |
| Documentation language | Paired Chinese and English | In effect |
| Open-source license | MIT | In effect |

The planning documents are not finished. Until a planning baseline is reviewed and approved, ideas, discussions, and drafts must not be presented as settled design specifications.

## 仓库导航 / Repository Map

**中文**

- [AGENTS.md](AGENTS.md)：人类协作者与 AI 智能体都必须遵守的仓库级工作规则。
- [CONTRIBUTING.md](CONTRIBUTING.md)：如何提出问题、提交修改并通过门禁。
- [GOVERNANCE.md](GOVERNANCE.md)：分支模型、审核要求、合并规则与规则变更流程。
- [SECURITY.md](SECURITY.md)：如何私下报告安全问题。
- [双语文档技能](.agents/skills/bilingual-docs/SKILL.md)：文档结构、翻译规范、术语表与校验方法。
- [仓库管理技能](.agents/skills/repo-management/SKILL.md)：Issue 分类、PR 审查、合并门禁与收尾流程。
- [仓库门禁工作流](.github/workflows/repository-gate.yml)：在 PR 与 `main` 上自动运行的双语检查与策略检查。
- [PR 模板](.github/PULL_REQUEST_TEMPLATE.md) 与 [Issue 表单](.github/ISSUE_TEMPLATE/config.yml)：让每次协作都带上必要的上下文。
- [MIT 许可证](LICENSE)：项目适用的法律条款。

**English**

- [AGENTS.md](AGENTS.md): repository-wide rules for human collaborators and AI agents.
- [CONTRIBUTING.md](CONTRIBUTING.md): how to raise issues, submit changes, and pass the gates.
- [GOVERNANCE.md](GOVERNANCE.md): branch model, review requirements, merge rules, and how to change them.
- [SECURITY.md](SECURITY.md): how to report security problems privately.
- [Bilingual documentation skill](.agents/skills/bilingual-docs/SKILL.md): document structure, translation rules, glossary, and validation.
- [Repository management skill](.agents/skills/repo-management/SKILL.md): issue triage, PR review, merge gates, and closeout.
- [Repository Gate workflow](.github/workflows/repository-gate.yml): automated bilingual and policy checks on pull requests and `main`.
- [PR template](.github/PULL_REQUEST_TEMPLATE.md) and [issue forms](.github/ISSUE_TEMPLATE/config.yml): context required for every collaboration.
- [MIT License](LICENSE): the legal terms that apply to this project.

## 本地校验 / Local Checks

**中文**

仓库当前只包含治理与校验工具，没有需要安装的运行时依赖。需要 Node.js 22 或更高版本：

```text
npm test
npm run check
```

`npm test` 运行校验器自身的测试；`npm run check` 检查所有 Markdown 的中英对照结构和仓库策略文件。

**English**

The repository currently contains only governance and validation tooling, with no runtime dependencies to install. Node.js 22 or newer is required:

```text
npm test
npm run check
```

`npm test` runs the validator test suite. `npm run check` validates the paired Chinese–English structure of every Markdown file and the required repository policy files.

## 参与贡献 / Contributing

**中文**

开始之前，请阅读 [AGENTS.md](AGENTS.md)、[CONTRIBUTING.md](CONTRIBUTING.md) 和 [GOVERNANCE.md](GOVERNANCE.md)。`main` 分支受保护，所有变更都通过关联 Issue 的 Pull Request 提交，并经过审核与自动检查后以压缩合并方式进入主分支。

**English**

Before starting, read [AGENTS.md](AGENTS.md), [CONTRIBUTING.md](CONTRIBUTING.md), and [GOVERNANCE.md](GOVERNANCE.md). The `main` branch is protected. Every change goes through a pull request linked to an issue, passes review and automated checks, and enters the trunk as a squash merge.

## 许可证 / License

**中文**

本项目以 [MIT 许可证](LICENSE) 发布，版权所有者为 `kuaizhongqiang`。`LICENSE` 保留标准英文法律文本，不翻译、不改写；若其他说明与 `LICENSE` 不一致，以 `LICENSE` 为准。

**English**

This project is released under the [MIT License](LICENSE), copyright `kuaizhongqiang`. The `LICENSE` file keeps the standard English legal text without translation or alteration. If any explanation conflicts with `LICENSE`, `LICENSE` controls.
