# Literature Corpus and Narrative Data Model

English | [中文](data-model.zh.md)

This guide documents the imported *Dream of the Red Chamber* corpus and a proposed structure for source-backed narrative data. The corpus is present; the narrative catalog remains an empty template. The schema is a proposal for organizing future content, not an approved scene list, character database, or literary interpretation.

## Literature corpus

The corpus is stored under `data/literature/hongloumeng/`. Each `chapters/NNN.json` file contains one chapter's `paragraphs`, metadata, and checksum; `manifest.json` indexes all 120 files and records provenance and aggregate checksums.

| Property | Value |
| --- | --- |
| Title | `紅樓夢` |
| Script and language | Traditional Chinese; `Hant` / `zh-Hant` |
| Chapters | 120 |
| Paragraphs | 2,730 |
| Non-whitespace characters | 862,330 |
| Upstream commit | `5f790680e11c06ac66b743cd832462464eda2733` |
| Upstream path | `texts/traditional` |
| Original-text rights | Public domain |

The pinned upstream is [franksong2702/hongloumeng-wiki](https://github.com/franksong2702/hongloumeng-wiki) at commit `5f790680e11c06ac66b743cd832462464eda2733`, path `texts/traditional`. Its README identifies [Wikisource](https://zh.wikisource.org/wiki/%E7%B4%85%E6%A8%93%E5%A4%A2) as the source of the public-domain original and describes the wiki structure, compilation, and AI illustrations as CC BY 4.0. The inspected upstream checkout has no standalone license file. This import uses only the original-text files under `texts/traditional`, not the wiki entries, timelines, characters, illustrations, or other curated material. The transcription keeps internal character variants and punctuation; it is a working text, not a newly collated critical edition.

### Import transformations

1. Check out the fixed upstream commit and read only `texts/traditional/第NNN回.md`.
2. Use the H1 chapter title as the canonical title; remove the YAML front matter, the H1, and the leading wiki navigation blockquote.
3. Remove the trailing Wikisource public-domain notice and its preceding note heading, and remove a repeated chapter-heading paragraph at the start when present.
4. Keep the remaining prose wording and punctuation unchanged; split paragraphs on blank lines.
5. Write per-chapter JSON files and a manifest with source URLs, counts, and checksums.

```text
git clone https://github.com/franksong2702/hongloumeng-wiki.git /tmp/hongloumeng-wiki
git -C /tmp/hongloumeng-wiki checkout 5f790680e11c06ac66b743cd832462464eda2733
node scripts/import-hongloumeng.mjs --source /tmp/hongloumeng-wiki
npm test
```

The importer rejects a different commit, missing or non-contiguous chapters, and leftover presentation markers. Each chapter checksum hashes its paragraphs joined by two newlines; `textSha256` hashes all chapter prose in order with two newlines between chapters. Titles are excluded from those checksums.

## Narrative catalog schema

The proposed catalog lives in [`data/schema/narrative-catalog.schema.json`](../data/schema/narrative-catalog.schema.json) and uses JSON Schema 2020-12. [`data/schema/empty-catalog.json`](../data/schema/empty-catalog.json) is the empty template; it contains only the work identity and empty collections. No characters, relationships, locations, events, or scenes are filled in yet.

| Area | Records | Purpose |
| --- | --- | --- |
| Work and sources | `Work`, `AuthorCredit`, `Source` | Identify the work, record authorship with scope and uncertainty, and record editions and rights. |
| Reading order | `Chapter` | Index chapters and point to the imported prose. |
| People | `Character`, `NameVariant`, `Relationship` | Separate stable IDs from names and aliases, and express directed or symmetric relationships. |
| Places | `Location`, `Occupancy` | Describe hierarchical places, aliases, who resides there, and linked scenes. |
| Time and story | `Event`, `StoryTime`, `ChapterRange`, `EventLink` | Distinguish story order from narrative order and link causes, consequences, and foreshadowing. |
| Scene links | `Scene`, `SceneAnchor` | Connect abstract locations to scene assets and stable spawn, viewpoint, interaction, trigger, or audio anchors. |

The following rules define the intended semantics; the JSON Schema only enforces their shape.

- `Event.timelinePosition` is the curated display order in story time, while `Event.chapterRange` records where the text tells the event. Do not assume they are the same.
- `StoryTime.precision` avoids inventing dates. Use `relative` with `relativeToEventId` and `relation` when ordering is known only relative to another event.
- `SourceRef` points to a source and chapter, with optional one-based paragraph indexes and a short quote. Facts without a source should not be silently filled in.
- `Character.assetKeys` and `Scene.assetKey` are optional stable links to future portrait, model, voice, or scene assets; those assets live outside this catalog.
- `SceneAnchor` reserves spawn, viewpoint, interaction, trigger, and audio points for later modes without defining dialogue or quest mechanics now.

Collection-level integrity is outside JSON Schema and needs a future loader: IDs must be unique, references must resolve, `timelinePosition` values must be unique, and paragraph ranges must be ordered.

## Identifiers and boundaries

- IDs use a fixed entity prefix, lowercase ASCII kebab-case, and stay stable when display names change. Chapter IDs come from the corpus (`chapter-001` through `chapter-120`); other prefixes are `character-`, `relationship-`, `location-`, `event-`, `scene-`, and `anchor-`.
- The catalog stores curated reference facts and links. Dialogue scripts, TTS lines, character performances, quest state, inventory, and save data belong in separate stores that reference these IDs.
- Source records keep edition, script, license, URL, commit, and modifications. `confidence` on relationships distinguishes explicit, inferred, and disputed claims.
- The schema is an initial proposal. Field names and required arrays may change after the first real data-entry pass; do not treat the empty template as an approved content plan.

Roaming is the first mode to consume scene IDs and anchors. A future narrative mode can join characters and events to dialogue and TTS stored elsewhere; a future RPG mode can attach quest logic to interaction and trigger anchors. This change reserves those links only and defines no dialogue, voice, quest, or save schema.

## Validation

[`scripts/tests/literature-corpus.test.mjs`](../scripts/tests/literature-corpus.test.mjs) checks the pinned source metadata, contiguous 120 chapters, non-empty prose, checksums, schema definitions, and the empty template. Run the local gates from the repository root:

```text
npm test
npm run check
npm run build
```
