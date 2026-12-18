# 术语表与风格参考 / Glossary and Style Reference

> 本表统一仓库双语写作中的核心术语；新增或改变术语时，请在同一个 PR 中更新两种语言。
> This reference keeps core terminology consistent across the repository's bilingual writing. When adding or changing a term, update both languages in the same PR.

## 核心项目术语 / Core Project Terms

**中文**

| 中文 | 推荐英文 | 说明 |
| --- | --- | --- |
| 《红楼梦》 | *Dream of the Red Chamber* | 小说标题；首次出现可用斜体，避免另造缩写 |
| 大观园 | Grand View Garden | 项目主题与专有地名，不译为 “Great View Park” |
| 复刻 / 重现 | recreate / recreation | 用于项目目标；不暗示复制受版权保护的现成作品 |
| 三维场景 | 3D scene | 指运行时可见的场景内容 |
| 水墨三维 | ink-wash 3D | 美术方向；英文不写成 “ink 3D” |
| 三渲二 | cel-shaded rendering | 卡通化光照与着色；可补充 “also called toon shading”，不要直译为 “three render two” |
| Three.js | Three.js | 保留大小写与标点，不写成 ThreeJS 或 three.js |
| 初步方向 | initial direction | 表示尚未定稿的路线选择 |
| 策划文档 | planning documents | 项目策划与设计文档的统称，不缩写成含义不明的 “plan” |
| 开放源代码 / 开源 | open source | 描述许可证与协作方式 |
| MIT 许可证 | MIT License | 许可证专名，不改写法律文本 |
| 素材 | asset | 模型、贴图、字体、音频、图像等；不译为 “material” |
| 素材来源 | asset provenance | 记录来源、作者、许可证和改动 |

**English**

| English | 中文 | Notes |
| --- | --- | --- |
| *Dream of the Red Chamber* | 《红楼梦》 | Novel title; italics on first use are welcome. Do not invent an abbreviation. |
| Grand View Garden | 大观园 | The project's subject and proper name; do not use “Great View Park.” |
| recreate / recreation | 复刻 / 重现 | Describes the project goal without implying copying an existing copyrighted work. |
| 3D scene | 三维场景 | Visible runtime scene content. |
| ink-wash 3D | 水墨三维 | Art direction; do not shorten it to “ink 3D.” |
| cel-shaded rendering | 三渲二 | Stylized lighting and shading; you may add “also called toon shading,” but never render it literally as “three render two.” |
| Three.js | Three.js | Preserve capitalization and punctuation; do not write ThreeJS or three.js. |
| initial direction | 初步方向 | A route choice that is not yet final. |
| planning documents | 策划文档 | The collective project planning and design documents; avoid the ambiguous shorthand “plan.” |
| open source | 开放源代码 / 开源 | Describes licensing and collaboration. |
| MIT License | MIT 许可证 | Proper name of the license; never rewrite its legal text. |
| asset | 素材 | Models, textures, fonts, audio, images, and similar files; not “material.” |
| asset provenance | 素材来源 | Source, author, license, and modifications. |

## 仓库与协作术语 / Repository and Collaboration Terms

**中文**

| 中文 | 推荐英文 | 说明 |
| --- | --- | --- |
| 仓库 | repository | GitHub 上的代码与文档仓库 |
| 默认分支 / 主干 | default branch / trunk | 本仓库为 `main`；保留标识符原文 |
| 拉取请求 | pull request (PR) | 首次出现可写全称，后文可用 PR |
| 议题 | issue | 清理标题时可写 “issue”；标签与命令中的 `issue` 不翻译 |
| 合并门禁 | merge gates | 进入 `main` 前必须满足的全部条件 |
| 门禁 | gate / check | 自动校验语境下可用 check；名称如 `bilingual-docs` 不改 |
| 必需状态检查 | required status checks | GitHub 规则集中的必需检查 |
| 规则集 | ruleset | GitHub 功能名；不要与仓库文档中的规则混为一谈 |
| 分支保护 | branch protection | 对分支的限制；本仓库通过规则集实施 |
| 代码所有者 | code owner | 由 `CODEOWNERS` 指定 |
| 维护者 | maintainer | 负责合并、发布与权限管理的人 |
| 贡献者 | contributor | 通过 Issue 或 PR 参与的人 |
| 审核者 | reviewer | 提供审查意见的人；不能批准自己的 PR |
| 压缩合并 | squash merge | 将 PR 压成一个提交；本仓库唯一允许的合并方式 |
| 合并提交 | merge commit | 本仓库禁用该合并方式 |
| 变基合并 | rebase merge | 本仓库禁用该合并方式 |
| 强推 | force-push | 非快进推送，受保护分支禁止 |
| 管理员旁路 | administrator bypass | 仅限 PR 的恢复例外，不能用于跳过检查 |
| 草稿 PR | draft pull request | 尚未准备好审核或合并的 PR |
| 检查通过 | checks pass | 只在最新提交上使用这一表述 |
| 已合并 | merged | 与“已关闭但未合并”严格区分 |

**English**

| English | 中文 | Notes |
| --- | --- | --- |
| repository | 仓库 | The code and documentation repository on GitHub. |
| default branch / trunk | 默认分支 / 主干 | `main` in this repository; preserve the identifier. |
| pull request (PR) | 拉取请求 | Spell out on first use if helpful; PR is fine afterward. |
| issue | 议题 | Use “issue” in prose; do not translate tag names or commands containing `issue`. |
| merge gates | 合并门禁 | The complete set of conditions before entering `main`. |
| gate / check | 门禁 | Prefer “check” for automated validation; names such as `bilingual-docs` stay unchanged. |
| required status checks | 必需状态检查 | Required checks configured in the GitHub ruleset. |
| ruleset | 规则集 | GitHub feature; distinguish it from repository rules in prose. |
| branch protection | 分支保护 | Restrictions on branches, implemented here through a ruleset. |
| code owner | 代码所有者 | Designated in `CODEOWNERS`. |
| maintainer | 维护者 | The person responsible for merging, releases, and permissions. |
| contributor | 贡献者 | Anyone participating through issues or PRs. |
| reviewer | 审核者 | Someone giving a review; never their own PR. |
| squash merge | 压缩合并 | Collapses a PR into one commit; the only allowed merge method here. |
| merge commit | 合并提交 | Disabled in this repository. |
| rebase merge | 变基合并 | Disabled in this repository. |
| force-push | 强推 | A non-fast-forward push; prohibited on protected branches. |
| administrator bypass | 管理员旁路 | A recovery exception limited to PRs; never for skipping checks. |
| draft pull request | 草稿 PR | A PR not yet ready for review or merge. |
| checks pass | 检查通过 | Use only for the latest commit. |
| merged | 已合并 | Strictly different from “closed without merging.” |

## 格式与语气 / Formatting and Tone

**中文**

- 中文使用全角标点；英文正文使用半角标点。中英文之间可自然留空格，但不要求机械对齐。
- 标题层级保持稳定：H1 仅用于标题，H2 用于双语对照章节；语言块内部的 H3 也应有清晰含义。
- 代码、命令、路径、分支名、标签名和门禁名使用反引号；多行命令放入带语言标注的围栏代码块。
- 需求语气用“必须”对应 “must”，建议用“应当/建议”对应 “should/recommend”，能力用“可以”对应 “can/may”。不要把建议译成强制要求。
- 状态词保持一致：`Draft` 对应“草稿”，`approved` 对应“已批准/已定稿”，`proposed` 对应“提案/建议”，`unconfirmed` 对应“尚未确认”。
- 英文使用简洁的直接语态；中文避免过度口语化或堆叠口号。两者都保持专业、明确、可执行。

**English**

- Use full-width punctuation in Chinese and ordinary half-width punctuation in English. Natural spacing between Chinese and Latin text is fine; mechanical alignment is unnecessary.
- Keep heading levels stable: H1 for the title, H2 for paired sections, and meaningful H3 headings inside language blocks when needed.
- Use backticks for code, commands, paths, branch names, labels, and gate names. Put multiline commands in fenced code blocks with a language hint.
- Match modality: “必须” pairs with “must,” “应当/建议” with “should/recommend,” and “可以” with “can/may.” Never turn a recommendation into a hard requirement in translation.
- Keep status terms consistent: “草稿” with `Draft`, “已批准/已定稿” with `approved`, “提案/建议” with `proposed`, and “尚未确认” with `unconfirmed`.
- Prefer concise active English and direct, non-rhetorical Chinese. Both should stay professional, clear, and actionable.
