# 大观园

[English](README.md) | 中文

以 Three.js 复刻《红楼梦》大观园的开放源代码项目，探索水墨三维与三渲二的美术表达。

## 项目状态

- 当前阶段：筹备与仓库基础设施建设，策划文档仍在编写中。
- 已确定的初步方向：使用 Three.js 构建三维场景；美术采用水墨三维与三渲二风格。
- 本仓库目前不包含可运行的 3D 场景、已冻结的策划案或已发布版本。
- 面向人类的文档采用三文件双语对照（`.md`、`.zh.md`、`.i18n.yaml`）；面向智能体的 `AGENTS.md` 与 `.agents/` 文件使用纯英文。许可证为 MIT。

## 初步方向

| 主题 | 当前约定 | 状态 |
| --- | --- | --- |
| 三维场景 | Three.js | 初步技术选型，尚未实现 |
| 美术风格 | 水墨三维、三渲二 | 初步风格方向，尚未定稿 |
| 文档语言 | 人类文档：`.md` + `.zh.md` + `.i18n.yaml`；智能体文件：纯英文 | 已生效 |
| 开源许可证 | MIT | 已生效 |

策划文档尚未完成。在正式策划案评审通过前，不应把构想、讨论或草案描述为已经确定的设计规格。

## 仓库导航

- [AGENTS.md](AGENTS.md)：唯一的 AI 智能体手册（纯英文，供智能体使用）。
- [CONTRIBUTING.md](CONTRIBUTING.zh.md)：如何提出问题、提交修改并通过门禁。
- [GOVERNANCE.md](GOVERNANCE.zh.md)：分支模型、审核要求、合并规则与规则变更流程。
- [SECURITY.md](SECURITY.zh.md)：如何私下报告安全问题。
- [双语文档契约](docs/i18n/README.zh.md)：三文件配对模型、语言切换、结构镜像与一致性记录。
- [双语文档技能](.agents/skills/bilingual-docs/SKILL.md)：纯指针入口，把智能体指向 `AGENTS.md` 的对应章节，不含独立规则。
- [仓库管理技能](.agents/skills/repo-management/SKILL.md)：纯指针入口，把智能体指向 `AGENTS.md` 的对应章节，不含独立规则。
- [仓库门禁工作流](.github/workflows/repository-gate.yml)：在 PR 与 `main` 上自动运行双语配对检查与策略检查。
- [PR 模板](.github/PULL_REQUEST_TEMPLATE.md) 与 [Issue 表单](.github/ISSUE_TEMPLATE/config.yml)：让每次协作都带上必要的上下文。
- [MIT 许可证](LICENSE)：项目适用的法律条款。

## 本地校验

仓库当前只包含治理与校验工具，没有需要安装的运行时依赖。需要 Node.js 22 或更高版本：

```text
npm test
npm run check
```

`npm test` 运行校验器自身的测试；`npm run check` 校验双语对照文件组、纯英文智能体手册与纯指针技能规则，以及必需的仓库策略文件。修改有双语对照的文档后，先让两种语言内容一致，再运行 `npm run i18n:record -- <source.md>` 重新登记，然后重新运行检查。详见[双语文档契约](docs/i18n/README.zh.md)。

## 参与贡献

开始之前，请阅读 [CONTRIBUTING.md](CONTRIBUTING.zh.md) 和 [GOVERNANCE.md](GOVERNANCE.zh.md)。如果使用 AI 编程代理，请让它先阅读 [AGENTS.md](AGENTS.md)。`main` 分支受保护，所有变更都通过关联 Issue 的 Pull Request 提交，并经过审核与自动检查后以压缩合并方式进入主分支。

## 许可证

本项目以 [MIT 许可证](LICENSE) 发布，版权所有者为 `kuaizhongqiang`。`LICENSE` 保留标准英文法律文本，不翻译、不改写；若其他说明与 `LICENSE` 不一致，以 `LICENSE` 为准。

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
