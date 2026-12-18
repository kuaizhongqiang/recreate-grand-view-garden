# Blender Workspace

English | [中文](README.zh.md)

The `blender/` directory is reserved for editable Blender sources as the project moves toward 3D garden scenes. No `.blend` files, modeling scripts, exported models, or garden scenes have been committed yet; the directory currently contains only a placeholder.

## Layout

| Path | Purpose |
| --- | --- |
| `blender/` | Editable `.blend` sources, reproducible modeling `.py` scripts, and recorded manual steps. |
| `public/models/` | Reviewed runtime exports served by Vite, normally glTF 2.0 binary (`.glb`). |
| `docs/development.md` | Prerequisites, dependency setup, verification, and the human-facing modeling workflow summary. |

## Workflow at a glance

- Inspect the live scene read-only and capture a visual baseline before making a scoped change.
- Prefer named collections, objects, and materials; treat unknown dimensions as unverified instead of inventing approved measurements.
- Re-read scene data and inspect rendered views from relevant angles after meaningful changes; a non-empty mesh is not proof of visual correctness.
- Export only reviewed assets, confirm the exporter finishes, and re-import the `.glb` to check names, extents, and materials before calling it web-ready.

## Asset requirements

- Use only original, public-domain, or properly licensed content. Record source, author, license, modifications, Blender version, and verification evidence for every asset.
- Paid generators and external asset libraries require explicit approval and a provenance review before any resulting asset is committed.
- The default handoff is glTF 2.0 binary (`.glb`) unless the user approves another format. Keep source `.blend` files as the source of truth.
- Do not add demonstration or test models to the repository merely to exercise the workflow. This directory remains a reserved convention until a scoped modeling task is approved.

## Related guides

- [Root project README](../README.md): product overview, quick start, and repository map.
- [Development guide](../docs/development.md): setup, verification, and the full modeling workflow.
- [blender/AGENTS.md](AGENTS.md): agent-facing inspection, modeling, export, and provenance rules.
