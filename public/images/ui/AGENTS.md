# UI artwork agents handbook

This directory-level handbook owns the provenance and usage rules for generated UI artwork. Read the [root agent handbook](../../../AGENTS.md) first; its non-negotiable rules still apply. The human-facing local guide is [public/images/ui/README.md](README.md); the interface usage and style review are documented in [docs/ui-mockup.md](../../../docs/ui-mockup.md).

## Artwork provenance

- Illustrations under `public/images/ui/` are original AI-assisted project artwork. Each committed image must be registered in `public/images/ui/manifest.json` with its model, prompt, generation mode, variant reference, license, dimensions, byte count, and SHA-256 checksum.
- The user selected a Chinese visual direction and the *Black Myth: Wukong* UI as a mood reference. Borrow only broad qualities such as dark lacquer, restrained antique gold, brush-led typography, and composed negative space. Build original frames, ornament, layouts, and art; do not copy game UI assets or imitate a specific screen.
- Do not add unlicensed game screenshots, film stills, fonts, logos, scans, or actor likeness references. Night images and the portrait use text prompts only; each light image may reference only this project's own generated night counterpart.
- Keep the manifest and the reviewed files consistent. When replacing an image, update its dimensions, byte count, and SHA-256 in the same change, and record the model, prompt, generation mode, and variant relationship actually used.
- Prompts and metadata must not contain credentials, service keys, private contact details, internal addresses, or user data. Never commit credentials or generation-service responses containing them.
- Interface icons are a separate system: use Lucide through named imports from the locked `lucide` package as described in [src/AGENTS.md](../../../src/AGENTS.md#icons-and-presentation). Do not place interface icons or emoji in generated illustrations as substitutes for accessible UI controls.
- User-facing documentation screenshots belong under `docs/assets/`, not this directory. Capture them from the running application and follow [docs/AGENTS.md](../../../docs/AGENTS.md).

## Verification

- Run `npm test` to verify manifest entries, checksums, byte counts, theme variants, and reference relationships.
- Inspect every changed image visually before reporting completion. Check that no unintended text, logos, watermarks, or unlicensed likeness appears.
- Record the source, author, license, modifications, model, and verification evidence in the pull request. The artwork is released under the project MIT License.
