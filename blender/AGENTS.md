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
4. Save the editable source inside the repository as `blender/<asset>/<asset>.blend`. When geometry or revisions are produced through scripts, keep the reproducible `.py` source alongside it and record any manual steps. Use `.blend` as the source of truth, not an export or screenshot.
5. For a scoped asset handoff, export only the reviewed model with Blender's glTF 2.0 exporter to `public/models/<asset>.glb`. Query operator properties and render-engine identifiers instead of assuming them across Blender versions. Confirm the operator returns `FINISHED`, the export exists and is non-empty, and a clean re-import preserves the intended object names, extents, and materials. Inspect the exported result before calling it web-ready.
6. Record provenance in the pull request or the asset manifest once one exists: source `.blend`, scripts, exported files, author, license (project content is MIT unless a compatible source says otherwise), modifications, Blender version, and verification evidence. Never commit unlicensed third-party assets or generated downloads.

The complete human-facing summary is in [docs/development.md](../docs/development.md). This section is the agent-facing source for Blender procedure; the project skill is a pointer to it.
