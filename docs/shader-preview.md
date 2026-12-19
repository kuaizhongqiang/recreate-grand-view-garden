# Shader Preview

English | [中文](shader-preview.zh.md)

The shader preview is a standalone, provisional Web scene for reviewing a cel-shaded 3D-to-2D direction and its procedural materials before production modeling. This revision follows the feedback in Issue #20: cel-shaded rendering is the foundation, with ink-wash kept as a small supporting accent. Each material carries three designed colour tones and a stepped light ramp, a directional shadow map produces soft-filtered cast and received shadow shapes, and a large-scale wash field lets pigment density drift inside each block instead of filling it with one flat colour. Thin ink-coloured line art and a layered handmade-paper finish of tooth, pulp flecks, a broad density cloud and crossed ridged fibres are the remaining ink-wash cues. The preview is not the roaming client, a final art specification, or an approved garden plan. All geometry is generated in code from simple primitives and procedural shapes; no external models, textures, or new dependencies are used.

## Entry and scope

Start the development server with `npm run dev` and open `?preview=shader` on the printed URL, for example `http://localhost:5173/?preview=shader`. The selection rule lives in `src/shader-preview/request.js`; `src/main.ts` lazy-loads the preview module when the query is present. Without that query the default entry mounts the Stage 1 functional verification environment, and `?preview=mockup#/start` retains the UI mockup. The preview is not a fifth mockup hash route, and the four mockup routes stay unchanged. The production build exposes the same query through `npm run preview`.

## Scene elements

| Element | Implementation | Visible behavior |
| --- | --- | --- |
| Sky | Blue-to-warm gradient dome shader with a flat sun disc and a narrow halo. | Cel mood presets change the sky colours and the decorative sun position. The sun disc is a graphic sky accent; the key-light direction is art-directed separately so shadow shapes stay readable. |
| Clouds | Camera-facing thresholded planes with crisp two-tone lit tops and cool undersides. | Wind changes drift; cloud amount changes coverage and opacity. |
| Terrain | Height-shaped plane with broad, hard-edged lit patches and a three-step cel ramp. | The pond basin, pavilion pad and outer hills use the ground colour family; the terrain receives soft-edged cast shadows from the key light. |
| Water | Flat cel pond with a light shallow rim, a stepped deep band and a few light ripple strokes. | Waves change ripple speed and stroke visibility and freeze the surface at `0`; the water receives the same soft-filtered shadow shapes as the ground. |
| Vegetation | Bamboo stalks, leaf blades, sparse grass tufts, six lotus pads and two buds. | Shared three-tone cel materials use the per-vertex flex attribute for wind sway; stalks, leaves and pads render into the shadow map. |
| Architecture | A waterside pavilion built from boxes, cylinders, a curved roof mesh, railings, gold windows and cinnabar lanterns. | Wall, roof, trim, timber and beam tone families show stepped light and dark faces; roof, pillars, rails and stairs both cast and receive soft-edged shadow shapes. |
| Mountains | Three concentric ridge curtains with flat two-tone haze and crown bands separated by crisp steps. | They provide layered cel silhouettes and distance without noise washes or scene fog. |
| Rocks and path | Deformed low-poly rocks and a reduced stepping-stone path around the east bank. | Shared rock and stone families give three-tone faces; the rocks and stones cast and receive soft-filtered shadow shapes. |

The renderer uses one art-directed directional key light. An orthographic shadow camera renders every opaque caster on layer 1 into a 4096 by 4096 depth map; the sun disc, clouds, ground, water and ridge curtains are excluded from casting. Lit materials combine a stepped normal ramp (dark, mid and light, with only a trace of edge roughness) with a PCSS-style soft filter: a per-pixel rotated, 20-tap golden-spiral blocker search estimates the occluder distance, then a 32-tap golden-spiral penumbra filter widens with that distance, from a tight minimum radius near contact to at most 36 shadow texels farther away. Occluded receivers still resolve to their dark tone, so shadow interiors remain flat colour blocks while boundaries gain a smooth, contact-hardening penumbra. The map is refreshed when the key-light direction changes. A `阴影` slider from `0` to `1` blends the filtered shadow contribution from off to full dark-tone shapes. Inside each colour block, before the outline pass, a world-space two-layer large-scale value-noise field (`largeWash`) drifts pigments between warmer/denser and cooler/thinner areas while leaving block boundaries crisp; ground, water, ridges and flat accents share the same wash. A full-screen pass then adds thin, mostly depth-driven outlines in the deep palette line colour with a small luminance-edge contribution, followed by the layered handmade-paper finish: fine tooth, pulp flecks, a broad density cloud, crossed ridged fibre strands and a slight ink interruption. The previous wash gradients, dry-brush hatching and paper-band filter remain gone. The paper pattern is anchored in the scene rather than the screen: surface coordinates come from depth reconstructed to world space, the sky is sampled by world view direction, and fine-grain strength fades with pixel footprint to limit shimmer when the view changes.

## Controls

| Control | Values | Effect |
| --- | --- | --- |
| Ink mood | `清墨`, `浓墨`, `朱砂` | Blends the cel colour families, sky, decorative sun and key-light direction over about 0.85 seconds; `浓墨` and `朱砂` use a lower key light for longer shadow shapes. |
| Camera | `全景`, `近水`, `水榭`, `竹林` | Eases to a preset position and target; dragging, wheel zoom, and right-button panning remain available after arrival. |
| Wind | `0` to `1.5` | Scales vertex sway in bamboo, grass, and foliage, and cloud drift. |
| Waves | `0` to `1.8` | Scales water ripple speed and stroke visibility; `0` freezes the pond surface. |
| Clouds | `0` to `1.5` | Raises or lowers cloud coverage and opacity. |
| Shadow | `0` to `1` | Blends the cast and received shadow-map contribution from off to full soft-filtered dark-tone shapes; at `0` only the normal-based cel ramp remains. |
| Ink line | `0` to `1.5` | Scales the screen-space contour sampling radius and presence; `0` suppresses the contour overlay. |
| Paper grain | `0` to `1.5` | Scales the layered handmade-paper composite: fine tooth, pulp flecks, a broad density cloud, crossed ridged fibres and a slight interruption of ink lines. The pattern samples world space. The default is `0.65`; `0` disables the paper layers. |
| Auto orbit | Toggle | Enables OrbitControls auto-rotate around the current target. |
| Reset | Button | Returns to `清墨`, `全景`, the default sliders (including shadow `1`, ink line `0.55` and paper grain `0.65`), and an empty auto-orbit state. |
| Render statistics | Footer | Shows frames per second, draw calls, and triangle count for the main scene and composite passes. |

The panel header icon collapses the control panel; the floating `渲染参数` button restores it and returns keyboard focus to the collapse control. All controls are native buttons, a checkbox, or range inputs with visible labels and focus rings. At viewport heights of 760 px or less the panel uses compact spacing so all six sliders and the actions fit without scrolling.

## Code map

| Path | Role |
| --- | --- |
| `src/main.ts` | Routes the default Stage 1 entry and preview queries, and lazy-loads this preview for `?preview=shader`. |
| `src/shader-preview/request.js` | Pure query-selection helper covered by a Node test. |
| `src/shader-preview/palette.ts` | Three cel-mood presets with light, mid and dark colour families for each material, shared colour objects, key-light directions, and transition mixing. |
| `src/shader-preview/settings.js` | Shared control ranges, defaults, and clamping helper, covered by Node tests. |
| `src/shader-preview/shaders.ts` | GLSL for the stepped cel ramp with large-scale pigment wash, PCSS-style directional soft-shadow sampling, wind, sky, two-tone clouds, terrain, water, flat cel ridges, and the restrained outline and layered handmade-paper composite. |
| `src/shader-preview/cel-shadow.ts` | 4096 by 4096 orthographic depth map, key-light camera and matrix, layer-1 caster pass, PCSS filter parameters, shared shadow uniforms, and disposal; it re-renders only when the key-light direction changes. |
| `src/shader-preview/ink-pass.ts` | Off-screen colour and depth target, full-screen composite material with camera matrices for world-space paper sampling, sizing, settings, and disposal. |
| `src/shader-preview/world.ts` | Procedural terrain, water, architecture, vegetation, rocks, path, ridge curtains, cel material uniforms, caster tagging, wind and shadow updates, and cleanup. |
| `src/shader-preview/mount.ts` | Renderer, OrbitControls, mood and camera transitions, live controls, shadow and post-pass connection, statistics, and cleanup. |
| `src/shader-preview/preview.css` | Token-driven preview layout and control styling. |
| `scripts/tests/shader-preview.test.mjs` | Tests the explicit preview query rule, six control defaults and ranges, clamping, and unknown-key rejection. |
| `vite.config.ts` | Sets the build chunk warning threshold for the known lazy Three.js chunk. |

## Verification and limits

`npm test`, `npm run check`, and `npm run build` passed. In a desktop Chromium session driven through the DevTools protocol with software WebGL (ANGLE with SwiftShader), all three cel moods and all four camera presets changed state and were captured at `1440x900`; all six sliders updated their readouts, setting shadow to `0` removed the cast shadow shapes while the normal-based cel ramp remained, and reset restored every default. At the default `纸纹` value of `0.65`, native-resolution captures showed the fine tooth, mottling and fibre strands, and setting `纸纹` to `0` removed the paper layers while the large-scale wash and soft shadows stayed (default versus paper-off frames differed by a mean absolute pixel difference of 3.080; shadow-off frames differed by 2.546). The world-anchored paper was also checked in two auto-orbit frames and guarded by a regression test that keeps surface samples on depth-reconstructed world positions and sky samples on world directions rather than `gl_FragCoord`. Auto-orbit toggled on and off, the panel collapsed and restored keyboard focus, and the canvas followed the viewport at `1280x720`, `1440x900` and `1920x1080` with the panel inside the viewport. The browser emitted no application console errors. The test environment used software WebGL, so its low FPS readings are not a hardware performance claim.

At the time of that review, `npm run build` reported the lazy Three.js preview chunk as about 613 kB minified (about 157 kB gzip); the mockup bundle stayed separate. `vite.config.ts` raised only the Vite chunk-size warning threshold for that known chunk.

The preview keeps one purpose-built off-screen composite for restrained outlines and the world-anchored layered handmade-paper finish, plus a single 4096 px directional shadow map with a PCSS-style soft filter. It is not a general post-processing or physically based lighting framework: the penumbra, the large-scale wash field and the world-anchored paper finish are art-directed procedural layers rather than calibrated light or scanned paper, and there is no ambient occlusion, walking controller, collision, audio, or saved state. The cached shadow map follows key-light direction only, so wind sway is not re-rendered into cast foliage shadows. Ink lines, paper grain, mood values, camera presets, colours, coordinates, and geometry are review aids, not final art direction or garden measurements. This preview now tests a cel-first direction with ink as an accent; production scene work still needs reviewed assets and a broader art specification.

Run local gates from the repository root:

```text
npm test
npm run check
npm run build
```
