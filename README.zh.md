# 大观园

[English](README.md) | 中文

以 Three.js 复刻《红楼梦》大观园的开放源代码项目，探索水墨三维与三渲二的美术表达。Web 应用采用 Vite、TypeScript、JavaScript、CSS 与 HTML，Blender 是面向智能体的建模中间平台。

## 项目状态

- 当前阶段：仓库治理、协作基础设施与最小 Web 脚手架已就位，策划文档仍在编写中。
- 脚手架提供一个空的 Three.js 视口与中性占位说明，尚不包含可游玩的 3D 场景、园林模型、已批准的策划基线或已发布版本。
- 已确定的 Web 技术栈：Vite + TypeScript + JavaScript + CSS + HTML。
- 建模工作流：Blender 是面向智能体的中间平台，目前尚未提交 `.blend` 源文件或导出模型。
- 面向人类的文档采用三文件双语对照（`.md`、`.zh.md`、`.i18n.yaml`）；面向智能体的 `AGENTS.md` 与 `.agents/` 文件使用纯英文。许可证为 MIT。

## 技术方向

| 主题 | 当前约定 | 状态 |
| --- | --- | --- |
| Web 应用 | Vite + TypeScript + JavaScript + CSS + HTML | 已确定的技术栈；最小脚手架已就位 |
| 三维运行时 | Three.js | 初步运行时方向；已安装并接入空视口 |
| 三维建模 | Blender 作为面向智能体的中间平台 | 项目技能与工作流已文档化；尚无素材 |
| 美术风格 | 水墨三维、三渲二 | 初步方向，尚未定稿 |
| 文档语言 | 人类文档：`.md` + `.zh.md` + `.i18n.yaml`；智能体文件：纯英文 | 已生效 |
| 开源许可证 | MIT | 已生效 |

策划文档尚未完成。在正式策划案评审通过前，不应把构想、讨论或草案描述为已经确定的设计规格。

## 仓库导航

- [AGENTS.md](AGENTS.md)：唯一的 AI 智能体手册（纯英文，供智能体使用）。
- [CONTRIBUTING.md](CONTRIBUTING.zh.md)：如何提出问题、提交修改并通过门禁。
- [GOVERNANCE.md](GOVERNANCE.zh.md)：分支模型、审核要求、合并规则与规则变更流程。
- [SECURITY.md](SECURITY.zh.md)：如何私下报告安全问题。
- [开发指南](docs/development.zh.md)：本地命令、Web 脚手架、依赖与 Blender 工作流。
- [双语文档契约](docs/i18n/README.zh.md)：三文件配对模型、语言切换、结构镜像与一致性记录。
- [双语文档技能](.agents/skills/bilingual-docs/SKILL.md)：纯指针入口，把智能体指向 `AGENTS.md` 的对应章节，不含独立规则。
- [仓库管理技能](.agents/skills/repo-management/SKILL.md)：纯指针入口，把智能体指向 `AGENTS.md` 的对应章节，不含独立规则。
- [Blender 建模技能](.agents/skills/blender-modeling/SKILL.md)：纯指针入口，指向 `AGENTS.md` 中的 Blender 建模规则。
- [仓库门禁工作流](.github/workflows/repository-gate.yml)：在 PR 与 `main` 上自动运行双语配对、策略、测试与构建检查。
- [PR 模板](.github/PULL_REQUEST_TEMPLATE.md) 与 [Issue 表单](.github/ISSUE_TEMPLATE/config.yml)：让每次协作都带上必要的上下文。
- [MIT 许可证](LICENSE)：项目适用的法律条款。

## 本地开发

需要 Node.js 22.12 或更高版本。安装锁定依赖并启动 Vite 开发服务器：

```text
npm ci
npm run dev
```

`npm run build` 会先做类型检查，再把生产资源写入 `dist/`；`npm run preview` 用于预览该构建。`npm test` 运行校验器测试，`npm run check` 运行 TypeScript、双语配对与仓库策略检查。依赖列表与 Blender 工作流见[开发指南](docs/development.zh.md)。

页面有意保持最小化：只包含中性占位说明与空的 Three.js 视口，尚未实现任何场景内容。

## 参与贡献

开始之前，请阅读 [CONTRIBUTING.md](CONTRIBUTING.zh.md) 和 [GOVERNANCE.md](GOVERNANCE.zh.md)。如果使用 AI 编程代理，请让它先阅读 [AGENTS.md](AGENTS.md)。`main` 分支受保护，所有变更都通过关联 Issue 的 Pull Request 提交，并经过审核与自动检查后以压缩合并方式进入主分支。

## 许可证

本项目以 [MIT 许可证](LICENSE) 发布，版权所有者为 `kuaizhongqiang`。`LICENSE` 保留标准英文法律文本，不翻译、不改写；若其他说明与 `LICENSE` 不一致，以 `LICENSE` 为准。

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
