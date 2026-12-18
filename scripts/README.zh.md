# 校验与策略工具

[English](README.md) | 中文

`scripts/` 目录包含无额外依赖的 Node.js 校验器与测试，用于保持文档、治理规则和 UI 素材一致。它们通过 npm 在本地运行，也运行在必需的 Repository Gate 任务中。

## 脚本

| 路径 | 用途 |
| --- | --- |
| `scripts/bilingual-docs.mjs` | 发现范围内的人类文档；校验语言切换、链接、结构镜像与自动生成的一致性记录。 |
| `scripts/check-bilingual-docs.mjs` | 检查、列出并记录双语文件组的命令行入口。 |
| `scripts/repository-policy.mjs` | 校验必需文件、锁定依赖、工作流固定版本、emoji 禁令、分层智能体手册、技能指针与 UI 素材。 |
| `scripts/check-repository-policy.mjs` | 仓库策略检查的命令行入口。 |
| `scripts/tests/` | 双语文档、仓库策略、UI 令牌与美术元数据，以及文档截图的 Node 测试套件。 |

## 命令

在仓库根目录运行：

```text
npm test
npm run check
npm run check:docs
npm run check:repo
npm run i18n:record -- README.md
npm run build
```

`npm test` 运行所有 Node 测试，包括针对当前仓库的策略与语料断言。`npm run check` 合并执行 TypeScript、双语文档与仓库策略检查。`npm run i18n:record -- <source.md>` 只会在双语文件都更新后重新生成指定文件组的一致性记录。

## 检查内容

- 双语文件组：根治理文档、任意目录深度的 `README.md` 与 `docs/` 下的所有 Markdown 文件，都必须同时存在 `.md`、`.zh.md` 与 `.i18n.yaml`，且结构镜像、哈希匹配。
- 分层手册：任意深度的 `AGENTS.md` 都必须是合规英文正文，中文只能出现在行内代码或围栏示例中。`.agents/` 只能包含纯指针技能存根，其目标必须解析到现有手册的 H2。
- 仓库策略：必需文件、MIT 元数据、依赖与构建脚本、工作流 Action 的固定提交 SHA、工作流只读权限与 no-emoji 规则必须保持有效。
- UI 完整性：测试校验路由定义、主题令牌对等、令牌使用、素材清单校验和、提示词来源记录与主题变体。

## 修改检查

- 每项新的校验器行为都要同时添加通过用例与失败用例。
- 从根本原因修复失败门禁；不得为了通过而删除测试、弱化校验器或针对某个路径屏蔽错误。
- 测试必须隔离在临时目录或仓库副本中，绝不修改工作区。
- 规则契约变化时，在同一次变更中更新[文档契约](../docs/AGENTS.md)与贡献者指南。

## 相关指南

- [参与贡献指南](../CONTRIBUTING.zh.md)：变更流程、提交格式与审核预期。
- [双语文档契约](../docs/i18n/README.zh.md)：完整的三文件配对规则。
- [开发指南](../docs/development.zh.md)：本地配置、依赖与验证。
- [scripts/AGENTS.md](AGENTS.md)：校验器维护的智能体规则。
