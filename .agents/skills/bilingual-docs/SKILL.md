---
name: bilingual-docs
description: >-
  维护大观园仓库的中英对照文档：新建、修改、翻译或评审 Markdown 文档时使用，包含结构、写法、术语与校验规则。
  Maintain paired Chinese-English documentation for the Grand View Garden repository when creating, editing, translating, or reviewing Markdown documents, including structure, style, terminology, and validation.
---

# 双语文档技能 / Bilingual Documentation Skill

> 让每一份仓库文档都能被中文和英文读者准确理解，并让结构可以被自动检查。
> Help Chinese and English readers understand every repository document accurately, with a structure that automated checks can verify.

## 何时使用 / When to Use

**中文**

- 新建 `.md` 文件，或修改任何已有的 README、指南、治理文件、技能文档与 PR 模板。
- 翻译某个章节，校对另一种语言是否与原文等价。
- 评审 PR 中的文档、术语或链接变更。
- 修复 `bilingual-docs` 门禁失败，或扩展仓库的双语校验规则。

**English**

- Creating a `.md` file or editing an existing README, guide, governance document, skill document, or PR template.
- Translating a section or checking whether one language is equivalent to the other.
- Reviewing documentation, terminology, or link changes in a PR.
- Fixing a `bilingual-docs` gate failure or extending the repository's bilingual validation rules.

## 必须格式 / Required Format

**中文**

每个 Markdown 文档必须满足以下结构：

1. 有且仅有一个 H1，标题同时包含中文与英文。
2. 首个 H2 之前的引言（如有）同时包含中文与英文。
3. 每个 H2 标题同时包含中文与英文，通常写成 `## 中文标题 / English Heading`。
4. 每个 H2 内先出现 `**中文**`，后出现 `**English**`；两个标签分别独占一行，各出现一次。
5. 每个标签后都有非空、可读的对应语言内容。只有 HTML 注释或空白的块视为空块。
6. 每个 H2 的语言块之外不能有游离正文；语言标签不能出现在首个 H2 之前。

最小结构：

```md
# 文档标题 / Document Title

> 这是一句双语引言。
> This is a bilingual introduction.

## 第一节 / First Section

**中文**

这里写中文内容。

**English**

Write the English content here.
```

检查器忽略 YAML front matter、HTML 注释与围栏代码块（三个反引号或三个波浪线）中的示例。围栏或注释未闭合会被判失败。`LICENSE` 是标准英文法律文本，不属于 Markdown 结构规则的改写范围。

**English**

Every Markdown document must satisfy this structure:

1. Exactly one H1 whose title contains both Chinese and English.
2. Any introduction before the first H2 contains both Chinese and English.
3. Every H2 title contains both Chinese and English, normally written as `## 中文标题 / English Heading`.
4. Within each H2, `**中文**` comes first and `**English**` second; each label appears once on its own line.
5. Each label is followed by non-empty, readable content in that language. A block containing only HTML comments or whitespace counts as empty.
6. No loose prose may sit outside language blocks in an H2, and labels may not appear before the first H2.

Minimal structure:

```md
# 文档标题 / Document Title

> 这是一句双语引言。
> This is a bilingual introduction.

## 第一节 / First Section

**中文**

这里写中文内容。

**English**

Write the English content here.
```

The checker ignores YAML front matter, HTML comments, and examples inside fenced code blocks (three backticks or three tildes). An unclosed fence or comment fails the check. `LICENSE` is canonical English legal text and is not rewritten to fit Markdown structure rules.

## 写作规则 / Writing Rules

**中文**

- **先保证含义，再追求字面对应。** 两种语言各自自然、完整，信息量相当；不要逐字直译，也不要在一侧偷偷省略条件、例外或风险。
- **同步修改。** 任何内容改动都在同一个提交中更新两种语言。不能留下 `TODO`、“待翻译”或只更新一侧后合并。
- **技术内容逐字一致。** 命令、代码、文件路径、分支名、标签名、门禁名、数字、版本号与链接目标在两侧必须相同；解释可以不同，事实不能不同。
- **标识符不翻译。** `main`、`squash`、`bilingual-docs`、`repository-policy`、`AGENTS.md` 等保留原文并放进反引号。
- **标题规范。** 中文标题在前、英文标题在后，用 ` / ` 分隔；标题本身要表达主题，不只写“其他 / Other”。
- **语言块内自成体系。** 列表、表格、代码块可以出现在任一语言块内；每种语言版本的列表项数量、表格列含义与代码内容应保持等价。不要把一个表格拆到两种语言中。
- **链接可访问。** 优先使用仓库相对链接；中文和英文指向同一目标。链接文字可以翻译，URL 或相对路径不能漂移。
- **不确定就标明。** 策划未定稿时使用“提案”“待确认”“初步方向”等限定，两种语言都要保留同样程度的不确定性。
- **术语统一。** 使用[术语表](references/glossary.md)；新增或改变核心术语时，在同一个 PR 中更新术语表与两种语言的用法。

**English**

- **Meaning first, then form.** Make each language natural and complete, with equivalent information. Do not translate word for word, and never quietly drop a condition, exception, or risk on one side.
- **Change both together.** Update both languages in the same commit. Never leave `TODO`, “translation pending,” or a one-language update to be merged later.
- **Keep technical facts identical.** Commands, code, file paths, branch names, labels, gate names, numbers, versions, and link targets must match on both sides. Explanations may differ; facts may not.
- **Do not translate identifiers.** Keep `main`, `squash`, `bilingual-docs`, `repository-policy`, `AGENTS.md`, and similar identifiers unchanged and in backticks.
- **Heading convention.** Put the Chinese title first and the English title second, separated by ` / `. Titles should name the topic, not just say “其他 / Other.”
- **Keep each language block self-contained.** Lists, tables, and code blocks may appear inside either language block; the two versions should have equivalent item counts, table meanings, and code. Never split one table across languages.
- **Keep links valid.** Prefer repository-relative links. Chinese and English should point to the same target: link text may be translated, but the URL or relative path must not drift.
- **Qualify uncertainty.** For unfinished planning, use wording such as “proposal,” “to be confirmed,” or “initial direction,” and preserve the same degree of uncertainty in both languages.
- **Use consistent terminology.** Follow the [glossary](references/glossary.md). When adding or changing a core term, update the glossary and usage in both languages in the same PR.

## 翻译方法 / Translation Method

**中文**

1. 先通读两种语言的相邻章节，确认读者、语气和约束，不要只翻译当前句子。
2. 用目标语言重述核心意思，再核对主语、条件、否定、范围、时态和例外。
3. 对齐所有命令、路径、链接、数字与门禁名称，并运行文中的命令确认仍然有效。
4. 检查标题和每个 H2 的语言块，确认没有残留占位、重复标签或孤立段落。
5. 运行 `npm run check:docs`，再人工通读一种语言，确认它没有明显的机器直译痕迹。

**English**

1. Read the surrounding sections in both languages to understand the audience, tone, and constraints; do not translate one sentence in isolation.
2. Restate the core meaning in the target language, then check subject, conditions, negation, scope, tense, and exceptions.
3. Align every command, path, link, number, and gate name, and run the commands shown in prose to confirm they still work.
4. Check the title and every H2 language block for leftover placeholders, duplicate labels, or stray paragraphs.
5. Run `npm run check:docs`, then read one language through as a human would and remove obvious machine-literal phrasing.

## 常见失败 / Common Failures

**中文**

| 现象 | 修复方式 |
| --- | --- |
| 某个 H2 缺少 `**English**` | 在该 H2 内补上英文块，而不是合并到下一个章节 |
| 英文块只有 `<!-- 待翻译 -->` | 写完完整译文；注释被移除后会被视为空块 |
| H2 标题只有中文 | 改成同时包含中英文的标题 |
| 正文夹在 H2 标题与 `**中文**` 之间 | 把正文移入相应语言块，或改成双语引言 |
| 围栏代码块没有闭合 | 在示例末尾补上同字符、不短于起始标记的闭合围栏 |
| 示例里的 `**中文**` 被当成真实结构 | 将示例放进正确闭合的围栏代码块 |
| 中文和英文的命令或路径不同 | 以实际可运行、可访问的目标为准，同时修正两侧 |

**English**

| Symptom | Fix |
| --- | --- |
| An H2 has no `**English**` block | Add the English block inside that H2; do not merge it into the next section |
| The English block contains only `<!-- translate later -->` | Write the full translation; comments are stripped and the block is treated as empty |
| The H2 title is Chinese-only | Rewrite it with both Chinese and English |
| Prose sits between the H2 title and `**中文**` | Move the prose into the matching language block or make it a bilingual introduction |
| A fenced code block is not closed | Close the example with the same fence character and at least as many characters as the opening fence |
| A `**中文**` example is parsed as real structure | Put the example inside correctly closed fenced code |
| Commands or paths differ between Chinese and English | Correct both sides against the runnable or reachable target |

## 校验与证据 / Validation and Evidence

**中文**

```text
npm run check:docs
npm test
npm run check
```

`check:docs` 对仓库内所有受版本控制的 Markdown 文件运行结构检查，结果必须显示通过的文件数。`npm test` 验证检查器能识别缺失标签、空块、注释占位、重复标签与未闭合块等失败场景。CI 中对应必需检查名称为 `bilingual-docs`；不要通过修改检查名称或缩小扫描范围来让失败消失。

**English**

```text
npm run check:docs
npm test
npm run check
```

`check:docs` runs the structural check over every version-controlled Markdown file and reports the number of files it validated. `npm test` proves the checker detects missing labels, empty blocks, comment-only placeholders, duplicate labels, unclosed blocks, and similar failures. The matching required CI check is `bilingual-docs`. Never make a failure disappear by renaming the check or narrowing its scan scope.

## 评审清单 / Review Checklist

**中文**

- [ ] 两种语言表达同一范围、条件、风险和待决事项。
- [ ] 所有 H2 标题、语言标签和代码围栏符合结构要求。
- [ ] 命令、路径、链接、数字、标签与门禁名称两侧一致。
- [ ] 术语符合[术语表](references/glossary.md)，新术语已同步登记。
- [ ] 策划内容明确区分已定事实、初步方向与提案。
- [ ] `npm test` 与 `npm run check` 已通过，PR 附有证据。

**English**

- [ ] Both languages express the same scope, conditions, risks, and open questions.
- [ ] Every H2 title, language label, and code fence follows the required structure.
- [ ] Commands, paths, links, numbers, labels, and gate names match on both sides.
- [ ] Terms follow the [glossary](references/glossary.md), and new terms are registered in both languages.
- [ ] Planning content distinguishes settled facts, initial direction, and proposals.
- [ ] `npm test` and `npm run check` pass, with evidence attached to the PR.
