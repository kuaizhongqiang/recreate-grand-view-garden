# Documentation agents handbook

This directory-level handbook owns the agent-facing operating standard for human documentation in this repository. Read the [root agent handbook](../AGENTS.md) first; its non-negotiable rules still apply. The same contract is summarized for contributors in [CONTRIBUTING.md](../CONTRIBUTING.md) and [docs/i18n/README.md](i18n/README.md). The design follows the three-file pairing model used by [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/i18n/README.md).

## Bilingual documentation

### Scope and exclusions

In-scope human documentation:

- the root `README.md`, `CONTRIBUTING.md`, `GOVERNANCE.md`, and `SECURITY.md`;
- every directory-level `README.md`, including the local overviews beside this handbook in `docs/`, `src/`, `scripts/`, `blender/`, and `public/images/ui/`;
- every `.md` document under `docs/`.

Out of scope and never paired as three-file units:

- every `AGENTS.md` at any depth, and every file under `.agents/` (English-only agent material);
- single-file GitHub UI templates under `.github/` such as `PULL_REQUEST_TEMPLATE.md` and issue forms; they may carry inline bilingual prompts because GitHub consumes one file, but they are not part of the documentation pairing corpus;
- `LICENSE` (canonical English legal text; do not rewrite or translate it as a substitute);
- generated, vendored, or dependency directories.

The pairing check rejects stray `.zh.md` or `.i18n.yaml` files outside this scope and pairs that are missing any of their three files. A new `README.md` at any directory depth immediately becomes part of the pairing corpus, so create its `.zh.md` and `.i18n.yaml` siblings in the same change.

### The three-file pair

A pair consists of three sibling files derived from the English source path `foo.md`:

- `foo.md` - English document;
- `foo.zh.md` - Simplified Chinese counterpart;
- `foo.i18n.yaml` - consistency record holding section hashes.

Both language files have equal authority. Either language may be edited first, but one change must update both sides and the record together. Human-facing prose is never stored as adjacent `**中文**` and `**English**` blocks inside one file.

Put the language switcher immediately after the single H1, before any other paragraph:

- English source: `English | [中文](README.zh.md)` (replace `README.zh.md` with the matching Chinese filename);
- Chinese counterpart: `[English](README.md) | 中文` (replace `README.md` with the matching English filename).

Make the switcher exactly one line and link only the sibling file. It is the only link excluded from structural link comparison.

### Structural parity

The English and Chinese files must mirror each other in:

- heading hierarchy: same heading levels in the same order; heading text is translated;
- fenced code blocks: identical order, info string, and byte-for-byte content;
- tables: identical count, row counts, and column counts;
- lists: identical nesting depth, marker kind, ordered-list start, and item count;
- inline code: commands, paths, flags, identifiers, numbers, and API names stay verbatim;
- links: same semantic targets and identical query/fragment suffixes. A relative link to another in-scope document uses `.md` on the English side and `.zh.md` on the Chinese side. Links to files outside the pairing corpus, external URLs, and images keep the same target on both sides.

For same-page anchors, either avoid cross-section links or add matching explicit HTML anchors in both files; translated heading slugs are not assumed to match. Current documents avoid in-document anchor links.

### Consistency record and commands

`foo.i18n.yaml` is generated, not hand-authored. Each entry covers one heading section, keyed by the slash-separated English heading-slug path (the repeated path receives `~2`, `~3`, and so on). Each value stores the first 16 hexadecimal characters of a SHA-256 hash of the English section blocks and of the Chinese section blocks. Fenced code blocks are excluded because structure parity already requires them to be identical. Blank lines are not hashed.

After updating both language files:

```text
npm run i18n:record -- README.md
npm run check:docs
```

`npm run i18n:record -- <source>` accepts the English `.md`, Chinese `.zh.md`, `.i18n.yaml`, or bare stem and rewrites that pair's record. `npm run i18n:record -- --all` records every complete pair. Never re-record before bringing the other language side into agreement. A green check means the two sides were confirmed at the recorded contents and have matching structure; it does not prove translation quality. Semantic fidelity, natural language, terminology, and review remain human responsibilities.

### Writing and translation rules

- Chinese and English carry the same facts, scope, conditions, risks, examples, and uncertainty. Do not add or silently drop a clause on one side. If the two sides disagree about substance, fix the wrong side and update both.
- Translate meaning into natural technical prose; do not produce a word-for-word gloss. Keep the author's register and keep one idea per paragraph.
- Keep commands, paths, identifiers, labels, numbers, link targets, and inline code unchanged. Do not translate `AGENTS.md`, `.zh.md`, `main`, `squash`, `bilingual-docs`, or `repository-policy`.
- Use Chinese full-width punctuation in Chinese prose and half-width punctuation in English. Put one half-width space between Chinese text and Latin words or numbers. Use Chinese enumeration commas for parallel Chinese lists. Refer to the reader as `你`, not `您`.
- Use `提案` or `建议` for proposals and `尚未确认` for unconfirmed decisions. English must preserve the same qualification with words such as "proposal", "recommended", or "unconfirmed".
- Do not leave placeholders, comments asking for later translation, or missing counterparts. Keep a PR in Draft until both sides and the record are complete.
- Use the following terminology consistently. The Chinese column is shown in inline code to keep this handbook's prose English-only.

| English | Chinese | Rule |
| --- | --- | --- |
| *Dream of the Red Chamber* | `《红楼梦》` | Novel title; do not invent an abbreviation. |
| Grand View Garden | `大观园` | Proper name; never "Great View Park". |
| Three.js | `Three.js` | Preserve capitalization and punctuation. |
| ink-wash 3D | `水墨三维` | Art direction; not "ink 3D". |
| cel-shaded rendering | `三渲二` | Also called toon shading; never "three render two". |
| planning documents | `策划文档` | Avoid the ambiguous shorthand "plan". |
| initial direction | `初步方向` | Not yet finalized. |
| proposal | `提案` | Not an approved decision. |
| pull request (PR) | `拉取请求（PR）` | Keep `PR` in code-formatted labels and commands. |
| issue | `Issue` or `议题` | Preserve `issue` in commands and labels. |
| merge gates | `合并门禁` | Conditions that must pass before merging. |
| required status checks | `必需状态检查` | Keep check names unchanged. |
| ruleset | `规则集` | GitHub feature named `main-protection` here. |
| code owner | `代码所有者` | Designated in `.github/CODEOWNERS`. |
| maintainer | `维护者` | Responsible for the repository. |
| squash merge | `压缩合并` | The only allowed merge method. |
| asset / provenance | `素材 / 来源记录` | Source, author, license, modifications. |
| bilingual pair | `双语对照文件组` | `.md`, `.zh.md`, and `.i18n.yaml`. |
| consistency record | `一致性记录` | The `.i18n.yaml` file. |

### Minimal pair example

The English side:

```md
# Sample Guide

English | [中文](sample.zh.md)

Read the [contributing guide](CONTRIBUTING.md).

## Usage

Run `npm test`.
```

The Chinese side:

```md
# 示例指南

[English](sample.md) | 中文

请阅读[参与贡献指南](CONTRIBUTING.zh.md)。

## 用法

运行 `npm test`。
```

After both files are consistent, `npm run i18n:record -- docs/sample.md` creates the record. Do not copy this example into a skill file.

### Common failures to fix

- **Missing Chinese file or record:** create all three siblings, then record and check.
- **Out-of-sync section:** edit the corresponding Chinese/English section so both sides agree, then re-record; do not edit hash digits.
- **Wrong switcher:** put the exact switcher as the first paragraph after the single H1; the link must name the sibling file.
- **Wrong link locale:** English links to in-scope docs end in `.md`; Chinese links end in `.zh.md`. Switcher links are the only exception.
- **Structure drift:** match heading depths, fenced code content, table dimensions, list shape, and link targets.
- **Malformed or noncanonical record:** run `npm run i18n:record -- <source>` and then `npm run check:docs`. Never weaken the validator.
- **Stray language files:** documents outside the stated scope must not have `.zh.md` or `.i18n.yaml` siblings.

## Documentation assets and navigation

- Keep documentation indexes and navigation current when adding a directory-level guide or handbook. The documentation index lives in [docs/README.md](README.md).
- README screenshots belong under `docs/assets/` and must be captured from the repository's own application. Register each committed capture in `docs/assets/manifest.json` with its source, author, license, route, theme, viewport, dimensions, byte count, and SHA-256.
- Documentation captures must not expose credentials, private data, internal addresses, or unlicensed third-party content. Do not retouch application state to imply a capability that the code does not provide.
- Agent handbooks are English-only and live at `AGENTS.md` beside the work they govern. They are not paired with `.zh.md` files and are outside the bilingual corpus described above.
