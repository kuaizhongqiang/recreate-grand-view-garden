# UI Artwork

English | [中文](README.zh.md)

This directory holds the original AI-assisted illustrations used by the interactive UI mockup, together with their machine-readable provenance manifest. The mockup and artwork remain review proposals for visual direction, not a final art specification.

## Artwork set

| Artwork | Theme files | Generation mode |
| --- | --- | --- |
| Start key art | `start-dark.webp`, `start-light.webp` | Night text-to-image; light image-to-image from the night image |
| Garden overview map | `garden-map-dark.webp`, `garden-map-light.webp` | Night text-to-image; light image-to-image from the night image |
| Xiaoxiang Lodge scene | `xiaoxiang-dark.webp`, `xiaoxiang-light.webp` | Night text-to-image; light image-to-image from the night image |
| Lin Daiyu portrait | `daiyu-portrait.webp` | Text-to-image |

## Provenance and rights

- The manifest [`manifest.json`](manifest.json) records the generator model, requested parameters, post-processing, role, dimensions, byte count, SHA-256 checksum, complete prompt, generation mode, reference relationship, author, and license for each image.
- The illustrations were generated for this repository with Volcengine Ark model `doubao-seedream-5-5-261028` and released under the project MIT License. Night images and the portrait used text prompts only; each light variant used this project's own generated night counterpart as its only reference.
- No game screenshots, film stills, fonts, logos, actor likenesses, or existing adaptation images were used. The *Black Myth: Wukong* UI reference was limited to broad mood qualities such as lacquer-dark surfaces, restrained gold, brush-led type, and composed negative space.
- Do not edit or replace a file without updating its manifest entry and checksum. Do not add third-party images whose license and provenance are unverified.

## Related guides

- [Root project README](../../../README.md): product overview, screenshots, quick start, and repository map.
- [UI mockup guide](../../../docs/ui-mockup.md): route and component scope, themes, tokens, and artwork usage.
- [public/images/ui/AGENTS.md](AGENTS.md): agent-facing provenance and verification rules.
