# Blender agents handbook

This directory-level handbook owns Blender inspection, modeling, verification, export handoff, and provenance. Read the [root agent handbook](../AGENTS.md) first; its non-negotiable rules still apply. The human-facing local guide is [blender/README.md](README.md), and the broader setup guide is [docs/development.md](../docs/development.md).

## Blender modeling

Blender is the agent-facing intermediary for 3D modeling. Editable sources belong under `blender/`; reviewed runtime exports belong under `public/models/`. Use glTF 2.0 binary (`.glb`) as the default web handoff format unless the user approves another format. These locations and the default format are scaffold conventions, not an approved asset list, scene design, or art specification. No model content is requested yet: do not add demonstration or test assets to the repository just to exercise this skill.

### Tooling, inspection, and safety

- In DeepSeek Harness, live Blender access uses the `mcp__blender__*` tools together with `blender_status` and `blender_launch`. Check the supervisor status and `mcp__blender__get_addon_status` before attempting edits. If the add-on socket is closed, the MCP tools cannot modify Blender; report the blocker or launch only when the modeling task authorizes it. A local Blender executable responding to `--version` does not mean the live bridge is connected.
- Start read-only. Use `mcp__blender__get_scene_info` for file, object, transform, material, mesh, and rig facts, and `mcp__blender__look` to inspect the viewport or rendered views. Establish the open file and visual baseline before changing anything.
- `mcp__blender__execute_blender_code` runs `bpy` in the live Blender process with the host user's permissions. Work in small named steps, print the facts you need, and never run unreviewed destructive code. Do not overwrite an unrelated or unsaved scene, close the application, or write outside the authorized asset paths. If the open scene is not the intended target, stop and ask before replacing it.
- `mcp__blender__generate_3d` and `mcp__blender__generate_gaussian_world` can consume user credits. Use either only with explicit approval for that generator and task; never use them as a setup shortcut. `mcp__blender__search_assets` and `mcp__blender__import_asset` require a license and provenance review before any imported asset is committed.
- A local `blender --background` invocation may be used for non-interactive diagnostics or to test an export script when live MCP access is unavailable. It does not replace visual inspection of the actual model. Do not edit the user's open scene through a second process.

### Modeling and verification loop

1. Read the linked issue, set concrete acceptance checks, and state unverified assumptions such as unknown dimensions. Do not invent approved architectural measurements, character anatomy, scene lists, or art specifications.
2. After inspection, make one scoped change at a time. Prefer named collections, objects, and materials over anonymous scene clutter. Refresh the view layer before reading transforms or dimensions. Use document-supported proportions or explicitly label scale as unverified.
3. After each meaningful change, re-read scene data and inspect rendered views from relevant angles with `mcp__blender__look`. Check silhouette, proportions, floating or interpenetrating parts, camera framing, and lighting. A successful script call or non-empty mesh count is not proof that the model looks correct.
4. Save the editable source inside the repository as `blender/<asset>/<asset>.blend`, where `<asset>` is the catalog asset ID such as `asset-rock-008`. When geometry or revisions are produced through scripts, keep the reproducible `.py` source alongside it and record any manual steps. Use `.blend` as the source of truth, not an export or screenshot. Pipeline artifacts follow the [asset production pipeline](../docs/asset-production-pipeline.md): shared base files live under `blender/base/` and blockout sources under `blender/blockout/<scene-slug>/`.
5. For a scoped asset handoff, export only the reviewed model with Blender's glTF 2.0 exporter to `public/models/<asset>/<asset>-lod<n>.glb`, where `<asset>` is the catalog asset ID and `<n>` is the LOD level (`0` through `3`) registered in the model entry; paths stay lowercase and match the nested per-asset convention. Placement and set-dressing exports mark placement instances as glTF instanced meshes (`EXT_mesh_gpu_instancing`) or place non-instanced placement meshes under a node whose name contains `scatter` (case-insensitive); structural meshes stay non-instanced and outside `scatter` names. Query operator properties and render-engine identifiers instead of assuming them across Blender versions. Confirm the operator returns `FINISHED`, the export exists and is non-empty, and a clean re-import preserves the intended object names, extents, and materials. Inspect the exported result before calling it web-ready.
6. Record provenance in the pull request or the asset manifest once one exists: source `.blend`, scripts, exported files, author, license (project content is MIT unless a compatible source says otherwise), modifications, Blender version, and verification evidence. Never commit unlicensed third-party assets or generated downloads.

The complete human-facing summary is in [docs/development.md](../docs/development.md). This section is the agent-facing source for Blender procedure; the project skill is a pointer to it.

## Asset production pipeline

The production methodology is fixed by the [asset production pipeline baseline](../docs/asset-production-pipeline.md). Read that baseline and the current milestone tracking issue before producing pipeline artifacts; the baseline remains authoritative for stage detail, numbers, and budgets, and this section holds the operating rules for agents executing it.

### Tooling baseline

- The baseline Blender version is 5.3.1. Record the exact Blender version in every model entry and in pull-request provenance.
- Generate scripted pipeline artifacts in Blender background mode with factory startup so runs do not depend on local user preferences, startup files, or third-party add-ons:

```text
blender --background --factory-startup --python <script>
```

- Keep the reproducible `.py` generator beside its outputs under `blender/` and record any manual step. Interactive sessions and live MCP inspection follow the modeling section above; scripted base and blockout stages never use interactive edits.
- Export and verify runtime models with the glTF 2.0 binary (`.glb`) handoff rules in the modeling section above.

### Stage order and gates

- Freeze the shared base before any courtyard work, then batch-produce blockout for all 19 scene units and the garden, run the Y2 Yihong Courtyard pilot through the full loop, and only then scale to the remaining courtyards and the garden.
- The stage order is blockout, white model, textures, placement, terrain, set dressing, and performance validation. Each stage ends at a gate recorded with its reviewed artifacts, checks, approval, and any waiver.
- Only gate-passing exports enter `public/models/` and register in catalog `models[]`; pre-gate `.blend`, `.glb`, and consistency artifacts stay under `blender/`.
- The textures gate cannot pass until a formal ink-wash 3D and cel-shaded art-direction decision and material and texture specification are recorded in the repository; before that, only the provisional placeholder materials from `?preview=shader` may be used for interim placeholder handoffs, and those placeholders never constitute a textures-gate pass.
- When a metric exceeds a baseline budget, return the artifact to the responsible stage and record the fix; never lower quality globally or change a budget without a recorded review decision.

### Artifacts, naming, and write scopes

| Artifact | Location and rule |
| --- | --- |
| Shared base | `blender/base/base.json` plus generated `terrain.glb` and `water.glb`, generated by `node blender/base/generate-base.mjs` (`npm run base:generate`) and checked by `npm run check:base`; approved change records at `blender/base/changes/<baseVersion>.json` approved by the maintainer or code owner; inspection scene `blender/base/shared-base.blend` and previews `blender/base/shared-base-preview.png` / `blender/base/shared-base-preview-detail.png` generated from the frozen base by `blender --background --factory-startup --python blender/base/generate-base-blend.py` |
| Blockout | `blender/blockout/<scene-slug>/<scene-slug>-blockout.blend`, `-blockout.glb`, `-consistency-report.json`, and `blender/blockout/consistency-summary.json`; lowercase scene slugs, `jy` and `tb` for the shared Y12 file, no `y12` unit |
| Type source | `blender/<asset>/<asset>.blend`, single-writer per type; courtyards reference the type instead of keeping private copies |
| Runtime export | `public/models/<asset>/<asset>-lod<n>.glb`, lowercase, registered in the owning type `models[]` with checksum, triangle count, source path, and Blender version |
| Placement lists | Each scene writes only its own `data/assets/placements/<sceneId>.json`; `JY` and `TB` keep separate `.blend` files and treat the shared Y12 data as read-only |
| Variant codes | Allocate variant codes through `data/assets/code-registry.json`; never rewrite or reassign a published code or `assetId` |

- Coordinates are metres; courtyard-local axes are x east, y north, z up, and runtime coordinates are `(x, z, -y)`. Use the baseline datum `z = 0.00 m`, water surface `z = -0.40 m`, and pond bed `z = -1.20 m`; a courtyard never sets its own elevation or water level.
- Never hand-edit generated base files, blockout outputs, or generated placement data; regenerate them through their scripts and keep the consistency reports reproducible. The shared base is `baseVersion: 1`; any approved change increments the version by one, validates `blender/base/changes/<baseVersion>.json`, and lands the regenerated base and change record in the same pull request approved by the maintainer or code owner.
- Hero models follow the baseline trigger and registration rules on a separate on-demand branch; they are not scheduled into the scripted batch.

### Verification

- Run `npm test`, `npm run check`, and `npm run build` before opening a pull request that changes pipeline scripts, generated data, or schemas.
- Attach gate evidence to the linked issue or pull request: stage, reviewed artifacts, checks performed, pass or fail, Blender version, base version, and source data revision.
