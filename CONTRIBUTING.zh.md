# 参与贡献

[English](CONTRIBUTING.md) | 中文

感谢你帮助大观园项目把仓库基础、文档与未来的三维场景做扎实。

## 协作期望

- 对事不对人，基于证据讨论问题，说明取舍与影响范围。
- 尊重仓库当前阶段：策划文档尚未完成，未经评审的构想只能作为提案。
- 提交前自行完成基本核查；评审是共同把关，不是替作者补作业。
- 不在公开 Issue、PR、提交或日志中泄露密钥、个人数据或未公开的安全细节。
- 遵循项目约定：正式内容不得使用 emoji，界面图标使用免费且带许可证的矢量图标库（当前为 Lucide，ISC）。

## 本地环境

Web 开发需要 Git、Node.js 22.12 或更高版本与 npm。可选的浏览器验证套件还需要 Windows 上已安装的桌面版 Microsoft Edge 或 Google Chrome；Playwright Core 是仅用于开发的依赖，不会下载浏览器。GitHub CLI 用于 Issue 与 Pull Request 操作，属于可选项。只有在制作模型时才需要 Blender；Web 脚手架无需 Blender 即可运行。

```text
node --version
npm ci
npm run dev
```

构建或预览生产包：

```text
npm run build
npm run preview
```

运行校验：

```text
npm test
npm run check
```

`npm run check` 会运行 TypeScript 检查、双语文档检查与仓库策略检查。只检查一类规则时，可运行 `npm run check:docs` 或 `npm run check:repo`；只做 TypeScript 检查时运行 `npm run typecheck`。默认入口运行阶段 1 第一人称功能验证环境；`?preview=mockup#/start` 保留 UI 原型，`?preview=shader` 保留 Shader 预览。阶段 1 模块地图与预览见 [Web 界面指南](src/README.zh.md)，路由、组件、主题、令牌与美术来源记录见 [UI 原型指南](docs/ui-mockup.zh.md)，文件结构、依赖、浏览器验证与 Blender 工作流见[开发指南](docs/development.zh.md)。

阶段 1 的浏览器验证套件属于本地检查，不纳入必需 CI。它们需要本机已安装桌面 Edge 或 Chrome；可运行 `npm run test:e2e`、`npm run test:reliability`、`npm run test:a11y`、`npm run test:smoke` 或 `npm run test:perf`。前置条件、选项与产物见[校验与浏览器工具指南](scripts/README.zh.md)。

## 提交流程

1. 搜索现有 Issue；新问题或提案使用仓库提供的表单，说明期望结果、背景和范围。
2. 从最新 `main` 创建分支：`<type>/<issue>-<slug>`。`type` 使用 `docs`、`feat`、`fix`、`chore`、`ci`、`test` 或 `refactor`。
3. 小而聚焦地修改。涉及面向人类的文档时，同时更新英文文件、中文 `.zh.md` 对应文件与重新生成的 `.i18n.yaml` 记录；按需更新测试与模板。
4. 在本地运行 `npm test` 和 `npm run check`。
5. 推送分支并按 [PR 模板](.github/PULL_REQUEST_TEMPLATE.md) 创建 Pull Request，使用 `Closes #<issue>` 关联条目。
6. 回应评审、解决讨论，等待必需检查与审核全部满足后，由维护者压缩合并。

## 提交信息

提交信息与最终 PR 标题采用 Conventional Commits：

```text
<type>(<scope>): <summary>
```

- `type` 使用 `docs`、`feat`、`fix`、`chore`、`ci`、`test`、`refactor` 或 `revert`。
- `scope` 可选；当前可使用 `repo`、`docs`、`skills`、`ci`、`web`、`ui` 与 `blender`，未来按模块补充。
- 摘要清楚说明结果，中英文均可；破坏性变更用 `!` 并在正文说明迁移方式。

仓库只启用压缩合并，因此 PR 标题会成为最终提交标题，必须清晰并符合上述格式。

## 文档要求

面向人类的文档由同一目录下的三个文件组成：英文源文件 `foo.md`、中文对应文件 `foo.zh.md` 与生成的一致性记录 `foo.i18n.yaml`。范围内的语料包括根目录的 [README.md](README.zh.md)、`CONTRIBUTING.md`、`GOVERNANCE.md`、`SECURITY.md`，任意目录深度的 `README.md`，以及 `docs/` 下的每一份 Markdown 文档。不要在只改一种语言的情况下合并，也不要手工修改哈希值。

在 H1 后紧接着放置语言切换（英文文件为 `English | [中文](foo.zh.md)`，中文文件为 `[English](foo.md) | 中文`）。两个文件必须镜像标题层级、围栏代码、表格尺寸、列表形状与语义链接目标；指向范围内文档的链接在英文侧使用 `.md`，在中文侧使用 `.zh.md`。请遵循完整的[双语文档契约](docs/i18n/README.zh.md)，其中包括术语与排版规范。[AGENTS.md](AGENTS.md) 是面向 AI 智能体的根级纯英文手册；有独立规则的路径可以配置自己的 `AGENTS.md`，`.agents/` 下的文件只是指向适用手册的指针。`.github/` 下的单文件 GitHub 界面模板不属于配对语料。`LICENSE` 的标准英文法律文本不改写。

两种语言内容一致后，运行 `npm run i18n:record -- <source.md>`，再运行 `npm run check:docs` 与 `npm run check`。配对检查通过只确认文件齐全、结构镜像、链接语言环境与记录哈希相符；译文准确性与自然度仍由评审负责。如果文件组不完整，请把 PR 保持为 Draft。PR 标题使用一种语言，PR 正文需提供中英文摘要；Issue 和评审讨论可使用中文或英文。

## 素材与许可

只提交原创、公有领域、明确兼容本仓库 MIT 许可证或已获适当授权的内容。每个新增素材应在对应 PR 中记录来源、作者、许可证和改动；若后续建立素材清单，还必须登记到清单中。生成的 UI 美术必须在 `public/images/ui/manifest.json` 中登记提示词、模型、生成模式、许可证、尺寸与校验和。禁止提交来源不明的贴图、字体、音乐、扫描模型、影视截图或从其他游戏中提取的资源。Blender 源文件与导出文件也属于素材：请记录其来源、作者、许可证、改动与所用 Blender 版本。新增依赖前说明必要性、许可证与维护情况，不要为了小功能引入庞大依赖。

## 审查与合并

所有改动通过 Pull Request 进入 `main`。合并前必须满足：至少一位其他审核者批准、代码所有者批准、全部讨论已解决、两项必需检查 `bilingual-docs` 与 `repository-policy` 通过，且分支已更新到最新 `main`。仓库只允许压缩合并，禁止强推、删除 `main` 或绕过必需检查。完整规则及管理员恢复旁路见 [GOVERNANCE.md](GOVERNANCE.zh.md)。

## 问题与安全

缺陷、功能提案、文档问题与使用疑问都通过 Issue 表单提出。不要在 Issue 中一次混入多个不相关主题。安全问题不要公开提交，按 [SECURITY.md](SECURITY.zh.md) 私下报告。

## 需要帮助

如果流程或文档含义不清楚，提交一个聚焦的问题 Issue，说明你尝试过什么、在哪一步卡住。维护者会先澄清规则，再决定是否需要修改文档或模板。
