# Shader Preview

English | [中文](shader-preview.zh.md)

The shader preview is a standalone, provisional Web scene for reviewing the ink-wash 3D direction and material behavior before production modeling. It is not the roaming client, a final art specification, or an approved garden plan. All geometry is generated in code from simple primitives and procedural shapes; no external models, textures, or new dependencies are used.

## Entry and scope

Start the development server with `npm run dev` and open `?preview=shader` on the printed URL, for example `http://localhost:5173/?preview=shader`. The selection rule lives in `src/shader-preview/request.js`; `src/main.ts` lazy-loads the preview module when the query is present and otherwise mounts the existing UI mockup. The preview is not a fifth hash route, and the four mockup routes stay unchanged. The production build exposes the same query through `npm run preview`.

## Scene elements

| Element | Implementation | Visible behavior |
| --- | --- | --- |
| Sky | Gradient dome shader with sun glow, sun disc, and a low-frequency wash. | Time presets retint the sky; sun direction also drives the scene light. |
| Clouds | Camera-facing transparent planes with layered FBM noise. | Slow drift responds to wind; cloud amount controls opacity. |
| Terrain | Height-shaped plane with noise-driven moss, stone, ink patches, and contour bands. | Soft outer hills, a pond basin, and a flat pavilion pad are defined in code. |
| Water | Animated ripple normal, Fresnel mix, glints, and a narrow shoreline foam band. | The wave slider changes ripples, glints, and the pattern's pace. |
| Vegetation | Bamboo stalks and leaf blades, grass tufts, lotus pads, and two buds. | A vertex shader bends blades through a per-vertex flex attribute; wind and time drive motion. |
| Architecture | A waterside pavilion built from boxes, cylinders, a curved roof mesh, railings, and warm windows. | Toon materials follow the time-of-day palette and lighting. |
| Props | A stone lantern, deformed low-poly rocks, and stepping stones around the east bank. | Shared toon palette; lantern light uses a warm unlit material. |

## Controls

| Control | Values | Effect |
| --- | --- | --- |
| Time | `晨岚`, `晴昼`, `暮色` | Blends palette, sun direction, light intensity, and fog values over about 0.85 seconds. |
| Camera | `全景`, `近水`, `水榭`, `竹林` | Eases to a preset position and target; dragging, wheel zoom, and right-button panning remain available after arrival. |
| Wind | `0` to `1.5` | Scales vertex sway in bamboo, grass, and foliage, and cloud drift. |
| Waves | `0` to `1.8` | Scales ripple strength and water highlights. |
| Clouds | `0` to `1.5` | Scales cloud layer opacity. |
| Auto orbit | Toggle | Enables OrbitControls auto-rotate around the current target. |
| Reset | Button | Returns to `晨岚`, `全景`, the default sliders, and an empty auto-orbit state. |
| Render statistics | Footer | Shows frames per second, draw calls, and triangle count from the renderer. |

The panel header icon collapses the control panel; the floating `渲染参数` button restores it and returns keyboard focus to the collapse control. All controls are native buttons, a checkbox, or range inputs with visible labels and focus rings.

## Code map

| Path | Role |
| --- | --- |
| `src/main.ts` | Chooses the mockup or lazy-loads the preview from the query rule. |
| `src/shader-preview/request.js` | Pure query-selection helper covered by a Node test. |
| `src/shader-preview/palette.ts` | Three time-of-day palettes, shared color objects, and transition mixing. |
| `src/shader-preview/shaders.ts` | GLSL for sky, clouds, ground, water, foliage, and bamboo stalks. |
| `src/shader-preview/world.ts` | Procedural terrain and props, water, architecture, vegetation, lights, and disposal. |
| `src/shader-preview/mount.ts` | Renderer, OrbitControls, debug panel, camera and palette transitions, statistics, and cleanup. |
| `src/shader-preview/preview.css` | Token-driven preview layout and control styling. |
| `scripts/tests/shader-preview.test.mjs` | Tests the explicit preview query rule and rejected alternatives. |
| `vite.config.ts` | Sets the build chunk warning threshold for the known lazy Three.js chunk. |

## Verification and limits

The preview was exercised in a desktop Chromium session driven by Playwright: all three time presets and four camera views changed state, sliders updated their readouts, auto-orbit toggled, the panel collapsed and restored focus, reset restored defaults, and canvas dimensions followed viewport changes at `1280x720`, `1440x900`, and `1920x1080`. The default mockup route still loaded normally, and the browser emitted no application errors. The test environment used software WebGL (ANGLE with SwiftShader), so its low FPS readings are not a hardware performance claim.

The Three.js preview is a lazy chunk of about 606 kB minified (about 154 kB gzip) at the time of writing; the default UI bundle stays separate. `vite.config.ts` raises only the Vite chunk-size warning threshold to 700 kB for this known chunk.

The scene has no post-processing, real-time shadows, walking controller, collision, audio, or saved state. Camera presets, colors, coordinates, and geometry are review aids for shader development, not final art direction or garden measurements. Production scene work should replace the blockout with reviewed assets while keeping the material ideas and tuning controls as a starting point.

Run local gates from the repository root:

```text
npm test
npm run check
npm run build
```
