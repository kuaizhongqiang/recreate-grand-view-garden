# Web Interface

English | [中文](README.zh.md)

The `src/` tree contains the Vite application that currently renders the interactive, landscape-only UI mockup. It is a reviewable proposal for visual direction, information hierarchy, and interaction patterns, not a playable 3D client, Windows wrapper, or final art specification.

## File map

| Path | Responsibility |
| --- | --- |
| `src/main.ts` | TypeScript entry point; imports styles and mounts the mockup. |
| `src/ui/app.ts` | Four-route renderer, review controls, theme switch, token sheet, and layer sheet. |
| `src/ui/router.js` | Plain JavaScript hash router with JSDoc types and route aliases. |
| `src/ui/icons.ts` | Single Lucide icon rendering entry point using named imports. |
| `src/ui/content.ts` | Provisional place, hotspot, dialogue, and function labels. |
| `src/styles/tokens.css` | Shared semantic tokens and complete `dark` / `light` theme blocks. |
| `src/styles/mockup.css` | Landscape desktop layout and component styles driven by tokens. |
| `src/viewport.js` | Empty Three.js viewport retained for later 3D integration; the mockup does not mount it. |

## Themes, routes, and components

- Themes: `dark` (`玄夜`) and `light` (`晨笺`) restyle artwork, surfaces, typography, controls, and states together. The selection persists in local storage and accepts `?theme=dark` or `?theme=light` overrides.
- Routes: `#/start`, `#/mainMap`, `#/insideMap`, and `#/dialogMap`, with kebab-case aliases and mixed-case tolerance in the router.
- Components: `start`, `main`, `tipsPanel`, `personDialog`, `infoFloat`, `functionFloat`, and `miniMapFloat`, exposed through `data-component`.
- Review controls: the top bar switches routes, themes, the token sheet, and component layers. It is prototype tooling, not in-world production UI.

## Run and verify

Start the development server from the repository root:

```text
npm ci
npm run dev
```

Vite prints the local URL. Open it in a landscape desktop viewport. The reviewed widths are `1280x720`, `1440x900`, and `1920x1080`.

For deterministic checks, run:

```text
npm test
npm run check
npm run build
```

## Local rules

- Edit visual tokens in `src/styles/tokens.css`; component CSS consumes tokens and does not introduce raw colour literals.
- Use Lucide through named imports from `lucide`; do not replace icons with emoji or unlicensed glyphs.
- Register any added or replaced illustration in `public/images/ui/manifest.json` and keep its checksum and dimensions current.
- For agent-facing implementation rules, read [src/AGENTS.md](AGENTS.md).

## Related guides

- [Root project README](../README.md): product overview, screenshots, quick start, and repository map.
- [UI mockup guide](../docs/ui-mockup.md): routes, components, themes, review controls, and artwork provenance.
- [Development guide](../docs/development.md): prerequisites, dependency table, verification, and Blender workflow.
- [src/AGENTS.md](AGENTS.md): agent handbook for the web application.
