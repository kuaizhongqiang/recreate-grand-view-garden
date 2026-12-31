# Asset code registry

English | [中文](asset-code-registry.zh.md)

The asset code registry maps a human-facing business code to each catalog asset type and its stable ASCII ID. It lives in `data/assets/code-registry.json` and is allocated by `scripts/build-asset-catalog.mjs`. Codes are derived first from textual evidence and the v0.5 courtyard data, then merged with the type catalog.

## Grammar

A business code has a category prefix, a two-level classification, a serial number, and a variant letter:

```text
^(?:家具|灯具|匾联|植物|山石|构件|器物|园圃|窗|门)[0-9]{2}-[0-9]{2}-[0-9]{2}[a-z]$
```

For example, `窗01-02-05a` is class `01`, subclass `02`, serial `05`, variant `a`. The prefix may contain one or two Chinese characters; the classification pairs, serial, and variant are ASCII. One catalog type has one code, and opening size variants of the same opening name share a serial while taking successive variant letters.

## Categories

| Prefix | Scope |
| --- | --- |
| `窗` | Window opening types driven by the courtyard `openings` array |
| `门` | Courtyard gate and building door opening types driven by the courtyard `openings` array |
| `家具` | Tables, stools, screens, and other furnishing types |
| `灯具` | Reserved for lighting fixture types; no entries yet |
| `匾联` | Reserved for plaques and couplets; no entries yet |
| `植物` | Trees, flowers, bamboo, and planted ground-cover types |
| `山石` | Rockery stones, outcrops, and hill masses |
| `构件` | Bridges, trellises, lattice screens, and other garden structures |
| `器物` | Vats, vessels, utensils, and small courtyard objects |
| `园圃` | Farm plots and poultry enclosures |

## Registry file

The registry file holds `schemaVersion`, the `grammar` string, the open `categories` list, and `entries`. Each entry records `key`, `code`, `assetId`, `category`, `name`, and an optional `note`; `key` is required and must be unique because it identifies the source object or opening variant so regeneration reuses the existing code and ID. Every catalog type must have exactly one registry entry and every registry entry must resolve to a catalog type.

## Assignment rules

- A code once published is never rewritten or reassigned; new types receive the next free serial or variant letter.
- The registry preserves existing `key` to `code` and `assetId` mappings when the generator runs again.
- Codes are allocated from text-extracted candidates and objects in the v0.5 courtyard data; items without evidence do not receive a pre-allocated code.
- New category prefixes are added to the schema pattern, the registry categories, and the documentation together.
- `npm run assets:catalog` regenerates the catalog and registry; `npm run check:assets` validates grammar, uniqueness, and catalog-registry agreement.

## Current coverage

The catalog contains 134 types across eight populated categories: 42 opening fit types (6 window, 36 door), 7 furniture, 39 plant, 11 rock, 9 structure, 24 utensil, and 2 plot types. The lighting and plaque categories are reserved.
