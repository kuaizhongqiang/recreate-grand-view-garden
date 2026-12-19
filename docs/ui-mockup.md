# UI Mockup

English | [中文](ui-mockup.zh.md)

The first UI mockup is an interactive, landscape-only prototype of Grand View Garden's interface, retained as a reference preview at `?preview=mockup#/start`. It is a proposal for evaluating visual direction, information hierarchy, and interaction patterns, not a final art specification, planning baseline, or production client.

## Scope

- The target is landscape desktop for both the HTML application and a future Windows desktop shell. Portrait and mobile layouts are intentionally not implemented.
- The mockup uses two complete themes: dark `玄夜` and light `晨笺`. Each theme includes matching artwork, surfaces, typography, icons, borders, controls, and states.
- The prototype uses a hash router with four canonical routes and review-only chrome. `src/viewport.js` remains available for later 3D integration, but the current mockup does not mount a 3D scene.
- The garden map, four place pins, descriptions, and dialogue are provisional mockup content. They do not fix the future scene list, architectural layout, script, or localization.

## Theme and design tokens

[`src/styles/tokens.css`](../src/styles/tokens.css) is the source of truth for design tokens. Shared typography, spacing, shape, motion, and layer tokens live in `:root`. The `:root[data-theme="dark"]` and `:root[data-theme="light"]` blocks expose the same semantic token names; component CSS lives in [`src/styles/mockup.css`](../src/styles/mockup.css) and consumes tokens without raw colour literals.

- `surface-*`, `text-*`, `accent-*`, and `line-*` describe purpose and surface hierarchy.
- `gradient-*` and `shadow-*` cover lacquer panels, seals, titles, and depth.
- `font-*`, `text-*`, `space-*`, `stroke-*`, `bevel-*`, `duration-*`, and `ease-*` define the visual rhythm.
- `z-*` keeps scene, pins, HUD, floating layers, dialogs, and review sheets in a predictable stack.

Theme switching is immediate and keeps the route and current layer state. The selection is stored under `gvg.ui.mockup.theme` in local storage. Use `?theme=dark` or `?theme=light` to override the stored value for a review link.

## Routes

| Route id | Hash | Purpose | Initial layers |
| --- | --- | --- | --- |
| `start` | `#/start` | Title screen and entry into the garden | `start` |
| `mainMap` | `#/mainMap` | Oblique garden map with four selectable places | `tipsPanel`, `infoFloat`, `functionFloat`, `miniMapFloat` |
| `insideMap` | `#/insideMap` | Xiaoxiang Lodge scene with three inspectable details | `tipsPanel`, `infoFloat`, `functionFloat`, `miniMapFloat` |
| `dialogMap` | `#/dialogMap` | Dialogue scene with Lin Daiyu | `personDialog`, `functionFloat`, `miniMapFloat` |

The router also accepts `main-map`, `inside-map`, and `dialog-map` aliases, as well as mixed casing. Unknown hashes fall back to `start` without throwing. On `mainMap`, choosing a pin changes the information panel, and `步入此间` opens `insideMap`. On `insideMap`, selecting a hotspot changes the information panel and `询问园中人` opens the dialogue. On `dialogMap`, closing the dialogue reveals a button to reopen it.

## Components

| Component | Role | Current rendering |
| --- | --- | --- |
| `start` | Title screen | Full-bleed illustration, seal stamp, primary entry, and secondary inside-map link |
| `main` | HUD shell | Identity, chapter title, time-of-day state, and a seal mark over map and scene routes |
| `tipsPanel` | Guidance panel | Three contextual steps for `mainMap` and `insideMap`; collapsible from its close control |
| `personDialog` | Character conversation | Portrait medallion, name, one spoken line, three reply options, and keyboard hints |
| `infoFloat` | Place or detail information | Crest, name, epithet, description, tags, and one primary action; updates with selection |
| `functionFloat` | Vertical function rail | Four icon entries with a persistent selected state |
| `miniMapFloat` | Orientation mini map | Overview crop on `mainMap`, zoomed Xiaoxiang crop on scene routes, locator dot, and return link |

`start` is rendered only on its own route. The other identifiers are present in the DOM with `data-component` attributes on the routes where they are active. The `图层` sheet can show or hide each layer for review without changing the route or theme.

## Review interactions

The top review bar is prototype tooling, not in-world UI. It contains the four route links, the `玄夜` / `晨笺` theme switch, `令牌` for the design-token sheet, and `图层` for the layer sheet. The token sheet reports live computed token values for the active theme.

- `Escape` closes the active sheet first, then an open dialogue.
- While `personDialog` is visible, keys `1`, `2`, and `3` select the three replies.
- Map pins, hotspots, function entries, reply options, and theme options expose pressed or current state through ARIA attributes.
- Reduced-motion preferences remove entrance and locator animations.

## Artwork and provenance

The illustrations are original AI-assisted artwork generated for this repository with Volcengine Ark model `doubao-seedream-5-5-261028`. Prompts, roles, dimensions, byte counts, SHA-256 checksums, mode, reference relationships, and license are recorded in [`public/images/ui/manifest.json`](../public/images/ui/manifest.json). The artwork is released under the project MIT License.

| Artwork | Theme files | Generation mode |
| --- | --- | --- |
| Start key art | `start-dark.webp`, `start-light.webp` | Night text-to-image; light image-to-image from the night image |
| Garden overview map | `garden-map-dark.webp`, `garden-map-light.webp` | Night text-to-image; light image-to-image from the night image |
| Xiaoxiang Lodge scene | `xiaoxiang-dark.webp`, `xiaoxiang-light.webp` | Night text-to-image; light image-to-image from the night image |
| Lin Daiyu portrait | `daiyu-portrait.webp` | Text-to-image |

The user requested the Chinese visual direction and named the *Black Myth: Wukong* UI as a mood reference. The mockup borrows only general qualities such as lacquer-dark panels, restrained gold, brush-like display type, and generous negative space. No game screenshots, extracted assets, fonts, logos, actor likenesses, or existing adaptation images were used. Night images and the portrait used text prompts only; each light scene used only the project's own generated night counterpart as reference. The generated PNGs were resized to WebP with Pillow; no retouching was applied.

## Icons and emoji policy

Interface icons come from Lucide `1.94.0` under the ISC License through the locked `lucide` dependency and named imports. Icons inherit text colour and never rely on colour alone for state. Formal project content must not contain emoji; [`scripts/repository-policy.mjs`](../scripts/repository-policy.mjs) rejects emoji sequences in project text. The same rule appears in [CONTRIBUTING.md](../CONTRIBUTING.md) and `AGENTS.md`.

## Local review

Start the development server from the repository root, then open the retained mockup at `http://localhost:5173/?preview=mockup#/start` in a desktop-width browser. Without the preview query the default entry is the Stage 1 functional verification environment.

```text
npm ci
npm run dev
npm test
npm run check
npm run build
```

For repeatable mockup screenshots, open `http://localhost:5173/?preview=mockup&theme=dark#/mainMap` or change `theme=dark` to `theme=light`. The mockup has been checked at 1280x720, 1440x900, and 1920x1080. It is not a portrait layout and has no Windows wrapper yet.

## Open questions and non-goals

- The visual direction, tokens, copy, and component composition still need user review before becoming a settled design specification.
- The garden map is a painted stylization, not an approved floor plan or verified reconstruction of the garden's geography.
- The dialogue lines are original mockup copy, not quotations or a final script.
- There is no real backend, persistence beyond the theme preference, final localization layer, audio, Windows application shell, or 3D scene integration in this change.
