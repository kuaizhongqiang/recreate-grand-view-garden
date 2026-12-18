import { Color, Vector3 } from 'three';

export const COLOR_KEYS = [
  'paper',
  'paperWarm',
  'paperShade',
  'inkDeep',
  'inkDark',
  'inkMid',
  'inkSoft',
  'inkWash',
  'inkMist',
  'cinnabar',
  'cinnabarDeep',
  'gold',
  'goldDeep',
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
  'waterLight',
  'waterMid',
  'waterDark',
] as const;

export type ColorKey = (typeof COLOR_KEYS)[number];

export interface Palette {
  colors: Record<ColorKey, Color>;
  sunDirection: Vector3;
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
}

const PRESET_DATA: Record<MoodId, RawPreset> = {
  plain: {
    colors: {
      paper: 0xf2ead8,
      paperWarm: 0xe8d9be,
      paperShade: 0xd0c9b9,
      inkDeep: 0x111715,
      inkDark: 0x1b2522,
      inkMid: 0x3a4a44,
      inkSoft: 0x66746c,
      inkWash: 0x9ba49b,
      inkMist: 0xc9cbc0,
      cinnabar: 0xba3e2a,
      cinnabarDeep: 0x7e2d24,
      gold: 0xd0a160,
      goldDeep: 0x996c42,
      skyTop: 0xdcd6c6,
      skyHorizon: 0xf3ecd9,
      sunDisc: 0xc0462e,
      cloudLight: 0xf8f2e4,
      cloudShadow: 0xbfc5bb,
      ridgeFar: 0xb9beb3,
      ridgeMid: 0x87938c,
      ridgeNear: 0x4e5d56,
      groundLight: 0xe9e1ce,
      groundMid: 0xb8b8a8,
      groundDark: 0x727c72,
      waterLight: 0xf4eddd,
      waterMid: 0xcacbc0,
      waterDark: 0x53645c,
    },
    sunDirection: [-0.48, 0.115, -0.86],
  },
  dense: {
    colors: {
      paper: 0xe3dfd2,
      paperWarm: 0xd4cebe,
      paperShade: 0xb6b5a9,
      inkDeep: 0x0b100f,
      inkDark: 0x141c1b,
      inkMid: 0x2b3a36,
      inkSoft: 0x4d5f59,
      inkWash: 0x7f9088,
      inkMist: 0xb3bbb2,
      cinnabar: 0x9a3d2f,
      cinnabarDeep: 0x642921,
      gold: 0xb78d59,
      goldDeep: 0x7e603c,
      skyTop: 0xaab8b2,
      skyHorizon: 0xd6d9ce,
      sunDisc: 0xe9e2cc,
      cloudLight: 0xecebe0,
      cloudShadow: 0x8f9f98,
      ridgeFar: 0x9ca9a2,
      ridgeMid: 0x61756d,
      ridgeNear: 0x233630,
      groundLight: 0xd6d6c9,
      groundMid: 0x99a399,
      groundDark: 0x4a5a52,
      waterLight: 0xdcddd1,
      waterMid: 0xa6b0a7,
      waterDark: 0x2f453f,
    },
    sunDirection: [0.42, 0.13, -0.88],
  },
  cinnabar: {
    colors: {
      paper: 0xf0dfc5,
      paperWarm: 0xe4c7a2,
      paperShade: 0xc8b298,
      inkDeep: 0x181511,
      inkDark: 0x261e1a,
      inkMid: 0x4c3c34,
      inkSoft: 0x78665a,
      inkWash: 0xad9d90,
      inkMist: 0xd5c7b1,
      cinnabar: 0xc9482f,
      cinnabarDeep: 0x8c2d23,
      gold: 0xe3ac59,
      goldDeep: 0xa76e3e,
      skyTop: 0xe2c6a5,
      skyHorizon: 0xf3e1c4,
      sunDisc: 0xc43d28,
      cloudLight: 0xf7e8cf,
      cloudShadow: 0xc4a796,
      ridgeFar: 0xc4a995,
      ridgeMid: 0x927a6e,
      ridgeNear: 0x504139,
      groundLight: 0xead5b8,
      groundMid: 0xb8a08a,
      groundDark: 0x746457,
      waterLight: 0xf1e1ca,
      waterMid: 0xc9ae98,
      waterDark: 0x5b4d45,
    },
    sunDirection: [-0.66, 0.085, -0.76],
  },
};

export function createPalette(mood: MoodId): Palette {
  const source = PRESET_DATA[mood];
  const colors = {} as Record<ColorKey, Color>;
  for (const key of COLOR_KEYS) colors[key] = new Color(source.colors[key]);
  return {
    colors,
    sunDirection: new Vector3(...source.sunDirection).normalize(),
  };
}

export function clonePalette(source: Palette): Palette {
  const colors = {} as Record<ColorKey, Color>;
  for (const key of COLOR_KEYS) colors[key] = source.colors[key].clone();
  return {
    colors,
    sunDirection: source.sunDirection.clone(),
  };
}

/** Mutate `output` in place so materials and shader uniforms can share its Color objects. */
export function mixPalette(output: Palette, from: Palette, to: Palette, t: number): void {
  const amount = Math.min(1, Math.max(0, t));
  for (const key of COLOR_KEYS) output.colors[key].copy(from.colors[key]).lerp(to.colors[key], amount);
  output.sunDirection.copy(from.sunDirection).lerp(to.sunDirection, amount).normalize();
}

export const MOOD_PALETTES: Record<MoodId, Palette> = {
  plain: createPalette('plain'),
  dense: createPalette('dense'),
  cinnabar: createPalette('cinnabar'),
};
