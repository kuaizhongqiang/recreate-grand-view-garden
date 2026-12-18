# Shader Preview

English | [中文](shader-preview.zh.md)

The shader preview is a standalone, provisional Web scene for reviewing an ink-wash 3D direction and procedural materials before production modeling. This revision follows the selected, more animated and game-like Chinese ink-wash direction: decisive ink-value planes, brush-written contours, paper and negative space, abbreviated forms, and restrained cinnabar accents. It is not the roaming client, a final art specification, or an approved garden plan. All geometry is generated in code from simple primitives and procedural shapes; no external models, textures, or new dependencies are used.

## Entry and scope

Start the development server with `npm run dev` and open `?preview=shader` on the printed URL, for example `http://localhost:5173/?preview=shader`. The selection rule lives in `src/shader-preview/request.js`; `src/main.ts` lazy-loads the preview module when the query is present and otherwise mounts the existing UI mockup. The preview is not a fifth hash route, and the four mockup routes stay unchanged. The production build exposes the same query through `npm run preview`.

## Scene elements

| Element | Implementation | Visible behavior |
| --- | --- | --- |
| Sky | Paper-toned dome shader with a restrained ink-wash gradient, a visible sun disc, and a light halo. | Ink mood presets change paper temperature, accent and sun position; scene lighting and fog are not simulated as physical values. |
| Clouds | Camera-facing transparent planes with thresholded, hard-edged ink-wash shapes and a two-tone underside. | Wind changes drift; cloud amount changes coverage and opacity. |
| Terrain | Height-shaped plane shaded by two irregular ink-wash bands, dry-brush marks, and a far fade into paper. | The pond basin, pavilion pad, and outer hills use ink tones without the former green pastel palette. |
| Water | Paper-toned pond with wash bands, a dark far-bank mirror patch, curved ripple strokes, and a dark shoreline band. | Waves change ripple speed and strength; there are no specular or physical water highlights. |
| Vegetation | Bamboo stalks and leaf blades, sparse grass tufts, six lotus pads, and two buds. | Shared ink-tone materials use a per-vertex flex attribute; wind and time bend the blades and stalks. |
| Architecture | A waterside pavilion built from boxes, cylinders, a curved roof mesh, railings, gold windows, and cinnabar lanterns. | Two- and three-step ink planes use art-directed lighting; timber, window and lantern colours stay limited. |
| Mountains | Three concentric ridge curtains with stepped wash gradients fading into paper. | They provide layered distance and negative space without scene fog. |
| Rocks and path | Deformed low-poly rocks and a reduced stepping-stone path around the east bank. | Shared ink-tone materials; the contour pass describes their silhouettes and interior edges. |

All opaque scene surfaces are rendered to an off-screen colour target with a depth texture. A full-screen pass derives contours from perceptual luminance and depth discontinuities, varies their pressure through low-frequency noise and dry-brush breaks, and then adds procedural paper tooth, fibres and wash grain. This is original inline GLSL, not an imported post-processing stack.

## Controls

| Control | Values | Effect |
| --- | --- | --- |
| Ink mood | `清墨`, `浓墨`, `朱砂` | Blends paper and ink palette, accent saturation and sun direction over about 0.85 seconds. |
| Camera | `全景`, `近水`, `水榭`, `竹林` | Eases to a preset position and target; dragging, wheel zoom, and right-button panning remain available after arrival. |
| Wind | `0` to `1.5` | Scales vertex sway in bamboo, grass, and foliage, and cloud drift. |
| Waves | `0` to `1.8` | Scales water ripple speed and stroke strength. |
| Clouds | `0` to `1.5` | Raises or lowers cloud coverage and opacity. |
| Ink line | `0` to `1.5` | Scales the contour sampling radius and presence, including dry-brush breaks; `0` suppresses the contour overlay. |
| Paper grain | `0` to `1.5` | Scales the procedural tooth, fibre and wash grain in the final composite. |
| Auto orbit | Toggle | Enables OrbitControls auto-rotate around the current target. |
| Reset | Button | Returns to `清墨`, `全景`, the default sliders, and an empty auto-orbit state. |
| Render statistics | Footer | Shows frames per second, draw calls, and triangle count for the scene and composite passes. |

The panel header icon collapses the control panel; the floating `渲染参数` button restores it and returns keyboard focus to the collapse control. All controls are native buttons, a checkbox, or range inputs with visible labels and focus rings.

## Code map

| Path | Role |
| --- | --- |
| `src/main.ts` | Chooses the mockup or lazy-loads the preview from the query rule. |
| `src/shader-preview/request.js` | Pure query-selection helper covered by a Node test. |
| `src/shader-preview/palette.ts` | Three ink-mood palettes, shared color objects, and transition mixing for colors and sun direction. |
| `src/shader-preview/settings.js` | Shared control ranges, defaults, and clamping helper, covered by Node tests. |
| `src/shader-preview/shaders.ts` | GLSL for ink-tone materials, wind, sky, clouds, terrain, water, mountain washes, and the screen-space contour and paper composite. |
| `src/shader-preview/ink-pass.ts` | Off-screen color and depth target, full-screen composite material, sizing, settings, and disposal. |
| `src/shader-preview/world.ts` | Procedural terrain, water, architecture, vegetation, rocks, path, ridge curtains, material uniforms, and cleanup; no scene light objects or fog. |
| `src/shader-preview/mount.ts` | Renderer, OrbitControls, ink mood and camera transitions, live controls, post-pass connection, statistics, and cleanup. |
| `src/shader-preview/preview.css` | Token-driven preview layout and control styling. |
| `scripts/tests/shader-preview.test.mjs` | Tests the explicit preview query rule, control defaults and ranges, clamping, and unknown-key rejection. |
| `vite.config.ts` | Sets the build chunk warning threshold for the known lazy Three.js chunk. |

## Verification and limits

The preview was exercised in a desktop Chromium session driven by Playwright: all three ink moods and four camera views changed state, all five sliders updated their readouts and shader settings, auto-orbit toggled, the panel collapsed and restored focus, reset restored defaults, and canvas dimensions followed viewport changes at `1280x720`, `1440x900`, and `1920x1080`. The default mockup route still loaded normally, and the browser emitted no application errors. The test environment used software WebGL (ANGLE with SwiftShader), so its low FPS readings are not a hardware performance claim.

The lazy Three.js preview chunk is reported by `npm run build` as about 603 kB minified (about 154 kB gzip) after this revision; the default UI bundle stays separate. `vite.config.ts` raises only the Vite chunk-size warning threshold to 700 kB for this known chunk.

The preview includes one purpose-built off-screen composite for contours and paper grain. It is not a general post-processing framework, and the scene still has no real-time shadows, walking controller, collision, audio, or saved state. Ink moods, camera presets, colors, coordinates, and geometry are review aids, not final art direction or garden measurements. The ink-wash cel-shaded direction is selected for this preview; production scene work still needs reviewed assets and a broader art specification.

Run local gates from the repository root:

```text
npm test
npm run check
npm run build
```
