import { Color, Vector3 } from 'three';

/**
 * Semantic colour keys for the cel-first preview. Each material family keeps
 * three explicit tones (light, mid, dark) so the stepped shading reads as a
 * designed colour block rather than an ink wash.
 */
export const COLOR_KEYS = [
  'paper',
  'inkLine',
  'cinnabar',
  'gold',
  'skyTop',
  'skyHorizon',
  'sunDisc',
  'cloudLight',
  'cloudShadow',
  'ridgeFar',
  'ridgeMid',
  'ridgeNear',
  'groundLight',
  'groundMid',
  'groundDark',
  'groundPatch',
  'waterLight',
  'waterMid',
  'waterDark',
  'wallLight',
  'wallMid',
  'wallDark',
  'roofLight',
  'roofMid',
  'roofDark',
  'trimLight',
  'trimMid',
  'trimDark',
  'timberLight',
  'timberMid',
  'timberDark',
  'beamLight',
  'beamMid',
  'beamDark',
  'stoneLight',
  'stoneMid',
  'stoneDark',
  'rockLight',
  'rockMid',
  'rockDark',
  'bambooLight',
  'bambooMid',
  'bambooDark',
  'bambooNode',
  'leafLight',
  'leafMid',
  'leafDark',
  'lotusLight',
  'lotusMid',
  'lotusDark',
  'budLight',
  'budMid',
  'budDark',
] as const;

export type ColorKey = (typeof COLOR_KEYS)[number];

export interface Palette {
  colors: Record<ColorKey, Color>;
  /** Decorative sun-disc direction in the sky. */
  sunDirection: Vector3;
  /** Art-directed key-light direction used by the toon ramp and shadow map. */
  lightDirection: Vector3;
}

export type MoodId = 'plain' | 'dense' | 'cinnabar';

export const MOOD_PRESETS = [
  { id: 'plain', label: '清墨' },
  { id: 'dense', label: '浓墨' },
  { id: 'cinnabar', label: '朱砂' },
] as const satisfies ReadonlyArray<{ id: MoodId; label: string }>;

interface RawPreset {
  colors: Record<ColorKey, number>;
  sunDirection: readonly [number, number, number];
  lightDirection: readonly [number, number, number];
}

const PRESET_DATA: Record<MoodId, RawPreset> = {
  plain: {
    colors: {
      paper: 0xfff4db,
      inkLine: 0x163a48,
      cinnabar: 0xe9533a,
      gold: 0xffcd58,
      skyTop: 0x4ba9c8,
      skyHorizon: 0xffefc6,
      sunDisc: 0xffd268,
      cloudLight: 0xfffbf1,
      cloudShadow: 0xa9d0da,
      ridgeFar: 0xa9dcd6,
      ridgeMid: 0x64b7b0,
      ridgeNear: 0x2f8286,
      groundLight: 0xd2e6a0,
      groundMid: 0x9fd28a,
      groundDark: 0x2d7d86,
      groundPatch: 0xb0daa4,
      waterLight: 0xc9f0e2,
      waterMid: 0x63cec7,
      waterDark: 0x237c96,
      wallLight: 0xfff3d2,
      wallMid: 0xf2d5a0,
      wallDark: 0xc28c77,
      roofLight: 0x7fcbb7,
      roofMid: 0x3d9a95,
      roofDark: 0x1f5b70,
      trimLight: 0xfdf0c8,
      trimMid: 0xe3cf96,
      trimDark: 0x9fb694,
      timberLight: 0xef724b,
      timberMid: 0xc34732,
      timberDark: 0x822d34,
      beamLight: 0x4f9296,
      beamMid: 0x2d6a7b,
      beamDark: 0x163f56,
      stoneLight: 0xf7ecd0,
      stoneMid: 0xc8dacb,
      stoneDark: 0x6e9f9f,
      rockLight: 0xe9e5c8,
      rockMid: 0xaabfb0,
      rockDark: 0x4e7a7f,
      bambooLight: 0xd2e88e,
      bambooMid: 0x86c66f,
      bambooDark: 0x2d7663,
      bambooNode: 0xf0e7a8,
      leafLight: 0xb9e272,
      leafMid: 0x5bb76e,
      leafDark: 0x1e6b68,
      lotusLight: 0x9fdeaf,
      lotusMid: 0x49ae93,
      lotusDark: 0x1c7080,
      budLight: 0xff8a6b,
      budMid: 0xe34f43,
      budDark: 0x8f2c3d,
    },
    sunDirection: [-0.48, 0.115, -0.86],
    lightDirection: [-0.55, 0.72, 0.42],
  },
  dense: {
    colors: {
      paper: 0xffefd0,
      inkLine: 0x102838,
      cinnabar: 0xe24b31,
      gold: 0xffc153,
      skyTop: 0x345b7c,
      skyHorizon: 0xf7c590,
      sunDisc: 0xffad55,
      cloudLight: 0xffeccb,
      cloudShadow: 0x8b9fbd,
      ridgeFar: 0x9bbcc5,
      ridgeMid: 0x4f899c,
      ridgeNear: 0x235a72,
      groundLight: 0xc6da98,
      groundMid: 0x8fba8c,
      groundDark: 0x254f6b,
      groundPatch: 0xa5cfa0,
      waterLight: 0xb9e9de,
      waterMid: 0x48b6bd,
      waterDark: 0x1a587b,
      wallLight: 0xffe9bd,
      wallMid: 0xecc78f,
      wallDark: 0xa97367,
      roofLight: 0x5eaaa5,
      roofMid: 0x2c7781,
      roofDark: 0x163f58,
      trimLight: 0xf9e1ab,
      trimMid: 0xd6ba80,
      trimDark: 0x8f9c8f,
      timberLight: 0xdd5b3b,
      timberMid: 0xa2362c,
      timberDark: 0x66232f,
      beamLight: 0x3f7d8a,
      beamMid: 0x235069,
      beamDark: 0x122f47,
      stoneLight: 0xf1e0bb,
      stoneMid: 0xbdd3c2,
      stoneDark: 0x5d8e96,
      rockLight: 0xdfdcc0,
      rockMid: 0x99b3a8,
      rockDark: 0x3e6a75,
      bambooLight: 0xc0dd8c,
      bambooMid: 0x70b57c,
      bambooDark: 0x22666b,
      bambooNode: 0xe6d998,
      leafLight: 0xa8d47e,
      leafMid: 0x4ea57f,
      leafDark: 0x1a5e6d,
      lotusLight: 0x8ed2a9,
      lotusMid: 0x3d9f98,
      lotusDark: 0x17657e,
      budLight: 0xf67d5e,
      budMid: 0xcf403b,
      budDark: 0x79253a,
    },
    sunDirection: [-0.6, 0.16, -0.78],
    lightDirection: [-0.62, 0.54, 0.30],
  },
  cinnabar: {
    colors: {
      paper: 0xfff0d4,
      inkLine: 0x2a1c2c,
      cinnabar: 0xf25b3a,
      gold: 0xffca5a,
      skyTop: 0x5489a3,
      skyHorizon: 0xffd09c,
      sunDisc: 0xff6b45,
      cloudLight: 0xfff0d8,
      cloudShadow: 0xe1a396,
      ridgeFar: 0xecd0b0,
      ridgeMid: 0xc49482,
      ridgeNear: 0x8a5a67,
      groundLight: 0xf0d792,
      groundMid: 0xd6b86f,
      groundDark: 0x6d4a5c,
      groundPatch: 0xe4cc97,
      waterLight: 0xffe6c2,
      waterMid: 0xe1b38f,
      waterDark: 0x79485c,
      wallLight: 0xfff0c5,
      wallMid: 0xf5d095,
      wallDark: 0xc48767,
      roofLight: 0x82ad9e,
      roofMid: 0x4b7f82,
      roofDark: 0x284b61,
      trimLight: 0xffe2a4,
      trimMid: 0xd9b076,
      trimDark: 0xa77a5e,
      timberLight: 0xf77a45,
      timberMid: 0xd4422c,
      timberDark: 0x8d272f,
      beamLight: 0x8b5d5d,
      beamMid: 0x5e3c50,
      beamDark: 0x362538,
      stoneLight: 0xf9e8c4,
      stoneMid: 0xdac4a2,
      stoneDark: 0x9f8176,
      rockLight: 0xe8d5b4,
      rockMid: 0xb79884,
      rockDark: 0x6f5662,
      bambooLight: 0xd6da8b,
      bambooMid: 0x8fb165,
      bambooDark: 0x4b6d58,
      bambooNode: 0xf1dda0,
      leafLight: 0xc2d378,
      leafMid: 0x7ca864,
      leafDark: 0x39675c,
      lotusLight: 0xb5d59a,
      lotusMid: 0x6ba485,
      lotusDark: 0x3a666c,
      budLight: 0xff936f,
      budMid: 0xe4563c,
      budDark: 0x8d2c36,
    },
    sunDirection: [-0.66, 0.085, -0.76],
    lightDirection: [-0.68, 0.46, 0.48],
  },
};

export function createPalette(mood: MoodId): Palette {
  const source = PRESET_DATA[mood];
  const colors = {} as Record<ColorKey, Color>;
  for (const key of COLOR_KEYS) colors[key] = new Color(source.colors[key]);
  return {
    colors,
    sunDirection: new Vector3(...source.sunDirection).normalize(),
    lightDirection: new Vector3(...source.lightDirection).normalize(),
  };
}

export function clonePalette(source: Palette): Palette {
  const colors = {} as Record<ColorKey, Color>;
  for (const key of COLOR_KEYS) colors[key] = source.colors[key].clone();
  return {
    colors,
    sunDirection: source.sunDirection.clone(),
    lightDirection: source.lightDirection.clone(),
  };
}

/** Mutate `output` in place so materials and shader uniforms can share its Color objects. */
export function mixPalette(output: Palette, from: Palette, to: Palette, t: number): void {
  const amount = Math.min(1, Math.max(0, t));
  for (const key of COLOR_KEYS) output.colors[key].copy(from.colors[key]).lerp(to.colors[key], amount);
  output.sunDirection.copy(from.sunDirection).lerp(to.sunDirection, amount).normalize();
  output.lightDirection.copy(from.lightDirection).lerp(to.lightDirection, amount).normalize();
}

export const MOOD_PALETTES: Record<MoodId, Palette> = {
  plain: createPalette('plain'),
  dense: createPalette('dense'),
  cinnabar: createPalette('cinnabar'),
};
