# Web UI agents handbook

This directory-level handbook owns implementation rules for the web application. It applies to `src/` and the supporting root files `index.html`, `vite.config.ts`, `tsconfig.json`, `package.json`, and `package-lock.json`. Read the [root agent handbook](../AGENTS.md) first; its non-negotiable rules still apply. The human-facing local guide is [src/README.md](README.md). Review notes and open questions live in [docs/ui-mockup.md](../docs/ui-mockup.md) and [docs/development.md](../docs/development.md); the stage 1 planning set is in [docs/feature-development/README.md](../docs/feature-development/README.md).

## Web scaffold

The user-selected implementation stack is Vite + TypeScript + JavaScript + CSS + HTML with Three.js. The default entry mounts the Stage 1 first-person functional verification environment under `src/stage1/`. Three preview entries are retained: `?preview=mockup#/start` mounts the landscape-only UI mockup, `?preview=shader` lazy-loads the standalone provisional shader preview under `src/shader-preview/`, and `?preview=measure&manifest=<url>` lazy-loads the developer measurement preview under `src/measure/`. `src/viewport.js` stays available for later production scene integration.

- `index.html` is the document shell for the Stage 1 entry and both previews.
- `src/main.ts` is the TypeScript entry point. It dynamically imports `src/stage1/main.ts` by default, mounts the mockup from `src/ui/app.ts` for `?preview=mockup`, or lazy-loads the shader preview for `?preview=shader`.
- `src/stage1/main.ts` imports the Stage 1 stylesheet and exposes `mountStage1App` from `src/stage1/app/controller.ts`.
- `src/stage1/app/controller.ts` is the app coordinator for the loading and Start flow, scene switching, interaction dispatch, panels, retry and error handling, settings wiring, and resource disposal. Keep orchestration there rather than in the UI view.
- `src/stage1/content/` holds the content contract types (`types.ts`), validator (`validate.ts`), and async package loader (`loader.ts`). `public/content/dev-sandbox/world.json` is the `testOnly` content package for the main sandbox and the three sub-scenes. Validate it on load; do not hard-code scene content in UI modules.
- `src/stage1/world/` holds the primitive geometry builder (`blockout.ts`), collision and out-of-bounds recovery (`collision.ts`), and interaction focus and doorway trigger logic (`interaction.ts`). Keep these modules DOM-independent.
- `src/stage1/input/input.ts` owns first-person movement, pointer-lock look, input contexts, and control guide data. `src/stage1/settings/settings.ts` owns the versioned `gvg.stage1.settings` local-storage setting for mouse sensitivity, with defaults, recovery, and reset.
- `src/stage1/ui/view.ts` and `src/stage1/ui/stage1.css` render the DOM screens, panels, and accessible states. Keep the visible `功能验证环境 · 非正式内容` marker, `testOnly` placeholder labeling, focus semantics, and token-driven styling intact.
- `src/viewport.js` is plain JavaScript with JSDoc types. It mounts an empty Three.js scene, camera, and renderer and is intentionally retained for later scene integration. Do not remove it from typechecking: `tsconfig.json` keeps `allowJs` and `checkJs` enabled.
- `src/shader-preview/` contains the standalone Three.js preview selected by `?preview=shader`: the request helper, time palettes, GLSL shaders, procedural world, debug UI, and preview styles.
- `src/measure/` contains the developer measurement preview selected by `?preview=measure&manifest=<url>`: `request.js` and `rules.js` are plain JavaScript with JSDoc types covered by Node tests, and `mount.ts` lazily loads glTF units from the manifest, applies the baseline 80/180/320 m tiers with courtyard 320/360 m residency, and records `renderer.info` and frame metrics for `scripts/e2e/asset-measure.mjs`. Keep it a measurement entry, not the production streaming loader; do not commit demonstration or test models, and keep `--fixture` output under `test-results/`.
- `src/styles.css` imports `src/styles/tokens.css` (the shared design tokens and complete `dark` / `light` theme blocks) and `src/styles/mockup.css` (the landscape desktop mockup layout).
- `src/ui/app.ts` renders the retained hash-routed mockup and review controls; `src/ui/router.js`, `src/ui/icons.ts`, and `src/ui/content.ts` hold routing, Lucide icon rendering, and provisional mockup copy.
- `vite.config.ts` configures the build with relative `base: './'` so the static output works at the domain root and beneath a subpath; `tsconfig.json` configures TypeScript and JavaScript checking.
- Illustrations live in `public/images/ui/` with their provenance manifest. Follow [public/images/ui/AGENTS.md](../public/images/ui/AGENTS.md) before changing them.
- `blender/` is reserved for editable Blender sources; `public/models/` is reserved for runtime model exports served by Vite. Follow [blender/AGENTS.md](../blender/AGENTS.md) for modeling work.

Use the locked dependency graph and these commands from the repository root:

```text
npm ci
npm run dev
npm run build
npm run typecheck
npm run preview
npm test
npm run check
```

`npm ci` requires Node.js 22.12.0 or newer and installs from `package-lock.json`. Run `npm install` only when intentionally changing dependencies, then commit the updated lockfile. `three` and `lucide` are runtime dependencies; `vite`, `typescript`, `@types/three`, and `playwright-core` are development dependencies. `playwright-core` (Apache-2.0, dev-only, no telemetry) drives an installed desktop Edge or Chrome for local browser verification and does not download a browser. Explain the need, license, maintenance status, and bundle or security impact of any dependency change in its pull request.

`npm run build` typechecks before Vite writes `dist/`; the relative `base: './'` output supports root and subpath hosting. `npm run check` typechecks and runs the documentation and policy validators. Stage 1 is a scoped functional verification environment: keep it primitive and `testOnly`, and do not add formal art, script, production content, or later-direction systems beyond the scoped Stage 1 work. Do not add deployment configuration or final localization without a scoped request. Keep the mockup and shader preview explicitly provisional. The `repository-policy` job in CI installs locked dependencies, runs the Node tests, builds the app, and runs the full check; the browser suites are local checks and are not part of required CI.

## UI mockup

The first UI mockup is a retained reference preview selected by `?preview=mockup#/start`; it is no longer the default entry. It is a landscape-only proposal for both the HTML and Windows application shells. Portrait/mobile layout is out of scope until the user asks for it. Treat the values in `src/styles/tokens.css`, the place labels, and the dialogue lines as reviewable mockup proposals, not a finished planning baseline.

### Themes, tokens, and routes

- The interface has two complete themes sharing one semantic token surface: `dark` (`玄夜`) and `light` (`晨笺`). Switching the theme must restyle scenes, surfaces, text, icons, borders, controls, and illustrations together. The choice is stored in local storage; `?theme=dark` or `?theme=light` may override it for review.
- Edit colours, type, spacing, motion, layer order, and illustration palettes in `src/styles/tokens.css`. Components consume tokens and must not introduce raw hex or `rgb()` colours. Tests assert that both theme blocks expose the same tokens and that every referenced token is defined.
- The prototype review chrome contains four canonical hash routes: `#/start`, `#/mainMap`, `#/insideMap`, and `#/dialogMap`; the kebab-case aliases are accepted by the router. Its review-only controls (`玄夜` / `晨笺`, `令牌`, `图层`) sit outside the in-world HUD and must not be treated as production UI.
- The mockup exposes `start`, `main`, `tipsPanel`, `personDialog`, `infoFloat`, `functionFloat`, and `miniMapFloat` through `data-component` attributes. Keep these identifiers when extending the prototype.
- Review guidance, detailed route behaviour, component scope, and open questions live in `docs/ui-mockup.md` with its paired Chinese counterpart. Keep that guide and the local [src/README.md](README.md) triplet current when user-visible behaviour changes.

### Icons and presentation

- Use Lucide icons via named imports from `lucide`; keep the icon library's ISC license and locked version traceable. `src/ui/icons.ts` is the single icon-rendering entry point. Do not replace icons with emoji, ad-hoc hand-drawn glyphs, or unlicensed sources.
- Icons inherit text colour and must not rely on colour alone to communicate state. Provide accessible names and pressed or current state through ARIA attributes.
- No emoji are allowed in formal project text or interfaces, including fallback or state indicators. The repository-policy validator rejects emoji in project text.
- Persist only non-sensitive presentation preferences such as the mockup theme. Never put credentials or service keys in the repository, prompts, screenshots, or client code.
- Keep new web or UI claims grounded in code and tests. The mockup itself is not a playable 3D client, a Windows wrapper, or a final art specification; the Stage 1 environment is a `testOnly` functional verification environment, not final production content.

### Shader preview

- `?preview=shader` is selected only by `src/shader-preview/request.js`; it is not another hash route. Do not add it to the four-route mockup router or alter the mockup route contracts.
- `src/shader-preview/` is a provisional procedural blockout for shader review. It is not production scene content or final art direction.
- `src/main.ts` must lazy-load the preview so the default Stage 1 entry does not include the shader preview chunk. Import Three.js members by name so tree-shaking stays effective.
- Keep the preview's shared palette colors, wind and water shaders, resize handling, resource disposal, and token-driven CSS intact. Do not add external models or textures without provenance and a scoped request.
- Update `docs/shader-preview.md`, its Chinese counterpart, and the preview test when the query rule, controls, scene elements, or verification scope change.

## Verification

- Run `npm test`, `npm run check`, and `npm run build` before proposing a code change. Report only commands actually run.
- Cover pure routing, token rules, Stage 1 pure logic, and content validation in `scripts/tests/`. For mockup visual or interaction changes, verify the affected routes and both themes in a desktop-width browser at `1280x720`, `1440x900`, and `1920x1080`, and check the console for errors.
- For Stage 1 runtime changes, run the relevant browser suites: `npm run test:e2e`, `npm run test:reliability`, `npm run test:a11y`, `npm run test:smoke`, and `npm run test:perf`. Each builds `dist/` first and drives the built app through a local static server. They require an installed desktop Edge or Chrome; pass `-- --browser=chrome` to select Chrome (Edge is default) or set `GVG_BROWSER_PATH` to another executable. Report the channel, WebGL mode, result, and artifact paths.
- Browser suites use Playwright Core only with locally installed browsers; never download or commit a browser. Hardware WebGL is the default, and `GVG_E2E_SOFTWARE=1` is an explicit software-WebGL opt-in for non-performance suites; `stage1-perf.mjs` is hardware-only. Do not commit `test-results/`, use deterministic condition waits instead of fixed sleeps, mutate application content, or call real services or credentials from tests.
- If a change modifies validators, tests, documentation scope, or scripts, read [scripts/AGENTS.md](../scripts/AGENTS.md). If it changes human-facing documentation, follow [docs/AGENTS.md](../docs/AGENTS.md#bilingual-documentation).
