# Web UI agents handbook

This directory-level handbook owns implementation rules for the web application. It applies to `src/` and the supporting root files `index.html`, `vite.config.ts`, `tsconfig.json`, `package.json`, and `package-lock.json`. Read the [root agent handbook](../AGENTS.md) first; its non-negotiable rules still apply. The human-facing local guide is [src/README.md](README.md). Review notes and open questions live in [docs/ui-mockup.md](../docs/ui-mockup.md) and [docs/development.md](../docs/development.md).

## Web scaffold

The user-selected implementation stack is Vite + TypeScript + JavaScript + CSS + HTML. Three.js remains the initial 3D runtime direction; the default entry displays the interactive UI mockup, and `?preview=shader` lazy-loads the standalone provisional shader preview under `src/shader-preview/`. `src/viewport.js` stays available for later production scene integration.

- `index.html` is the document shell for the UI mockup.
- `src/main.ts` is the TypeScript entry point. It imports the stylesheets and either mounts the mockup from `src/ui/app.ts` or lazy-loads the shader preview.
- `src/viewport.js` is plain JavaScript with JSDoc types. It mounts an empty Three.js scene, camera, and renderer and is intentionally retained for later scene integration. Do not remove it from typechecking: `tsconfig.json` keeps `allowJs` and `checkJs` enabled.
- `src/shader-preview/` contains the standalone Three.js preview selected by `?preview=shader`: the request helper, time palettes, GLSL shaders, procedural world, debug UI, and preview styles.
- `src/styles.css` imports `src/styles/tokens.css` (the shared design tokens and complete `dark` / `light` theme blocks) and `src/styles/mockup.css` (the landscape desktop mockup layout).
- `src/ui/app.ts` renders the hash-routed prototype and review controls; `src/ui/router.js`, `src/ui/icons.ts`, and `src/ui/content.ts` hold routing, Lucide icon rendering, and provisional mockup copy.
- `vite.config.ts` configures the build; `tsconfig.json` configures TypeScript and JavaScript checking.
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

`npm ci` requires Node.js 22.12.0 or newer and installs from `package-lock.json`. Run `npm install` only when intentionally changing dependencies, then commit the updated lockfile. `three` and `lucide` are runtime dependencies; `vite`, `typescript`, and `@types/three` are development dependencies. Explain the need, license, maintenance status, and bundle or security impact of any dependency change in its pull request.

`npm run build` typechecks before Vite writes `dist/`. `npm run check` typechecks and runs the documentation and policy validators. Do not expand 3D scene geometry beyond the scoped `src/shader-preview/` blockout, or add deployment configuration or final localization, without a scoped request. Keep preview and mockup content explicitly provisional. The `repository-policy` job in CI must install locked dependencies and verify the production build.

## UI mockup

The first UI mockup is a landscape-only proposal for both the HTML and Windows application shells. Portrait/mobile layout is out of scope until the user asks for it. Treat the values in `src/styles/tokens.css`, the place labels, and the dialogue lines as reviewable mockup proposals, not a finished planning baseline.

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
- Keep new web or UI claims grounded in code and tests. The mockup is not a playable 3D client, a Windows wrapper, or a final art specification until a scoped change and review say otherwise.

### Shader preview

- `?preview=shader` is selected only by `src/shader-preview/request.js`; it is not another hash route. Do not add it to the four-route router or alter the mockup route contracts.
- `src/shader-preview/` is a provisional procedural blockout for shader review. It is not production scene content or final art direction.
- `src/main.ts` must lazy-load the preview so the default mockup does not include the Three.js chunk. Import Three.js members by name so tree-shaking stays effective.
- Keep the preview's shared palette colors, wind and water shaders, resize handling, resource disposal, and token-driven CSS intact. Do not add external models or textures without provenance and a scoped request.
- Update `docs/shader-preview.md`, its Chinese counterpart, and the preview test when the query rule, controls, scene elements, or verification scope change.

## Verification

- Run `npm test`, `npm run check`, and `npm run build` before proposing a code change. Report only commands actually run.
- Cover pure routing or token rules in `scripts/tests/`. For visual or interaction changes, verify the affected routes and both themes in a desktop-width browser at `1280x720`, `1440x900`, and `1920x1080`, and check the console for errors.
- If a change modifies validators, tests, documentation scope, or scripts, read [scripts/AGENTS.md](../scripts/AGENTS.md). If it changes human-facing documentation, follow [docs/AGENTS.md](../docs/AGENTS.md#bilingual-documentation).
