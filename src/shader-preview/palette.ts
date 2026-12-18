import { Color, Vector3 } from 'three';

export const COLOR_KEYS = [
  'skyTop',
  'skyHorizon',
  'skyGlow',
  'sunDisc',
  'cloudLight',
  'cloudShadow',
  'fog',
  'sunLight',
  'ambientSky',
  'ambientGround',
  'groundEarth',
  'groundMoss',
  'groundStone',
  'groundInk',
  'leafLight',
  'leafDark',
  'grassLight',
  'grassDark',
  'bambooStem',
  'lotusLeaf',
  'lotusPetal',
  'roof',
  'roofRidge',
  'timberRed',
  'timberDark',
  'wall',
  'stone',
  'stoneDark',
  'gold',
  'window',
  'lantern',
  'waterDeep',
  'waterShallow',
  'waterFoam',
  'waterSparkle',
  'mountainNear',
  'mountainFar',
] as const;

export type ColorKey = (typeof COLOR_KEYS)[number];

export const NUMBER_KEYS = [
  'sunIntensity',
  'ambientIntensity',
  'lanternIntensity',
  'fogNear',
  'fogFar',
] as const;

export type NumberKey = (typeof NUMBER_KEYS)[number];

export interface Palette {
  colors: Record<ColorKey, Color>;
  numbers: Record<NumberKey, number>;
  sunDirection: Vector3;
}

export type TimeId = 'morning' | 'noon' | 'dusk';

export const TIME_PRESETS = [
  { id: 'morning', label: '晨岚' },
  { id: 'noon', label: '晴昼' },
  { id: 'dusk', label: '暮色' },
] as const satisfies ReadonlyArray<{ id: TimeId; label: string }>;

interface RawPreset {
  colors: Record<ColorKey, number>;
  numbers: Record<NumberKey, number>;
  sunDirection: readonly [number, number, number];
}

const PRESET_DATA: Record<TimeId, RawPreset> = {
  morning: {
    colors: {
      skyTop: 0x67a1a8,
      skyHorizon: 0xf5e7c8,
      skyGlow: 0xf5bd78,
      sunDisc: 0xfff3d4,
      cloudLight: 0xfff6e4,
      cloudShadow: 0xa9bfc0,
      fog: 0xd7e2d5,
      sunLight: 0xfff0d1,
      ambientSky: 0xdbeae4,
      ambientGround: 0x5d6250,
      groundEarth: 0x928b6c,
      groundMoss: 0x61825b,
      groundStone: 0xb8ae96,
      groundInk: 0x2e4037,
      leafLight: 0x8dbb76,
      leafDark: 0x3d6950,
      grassLight: 0xaac57b,
      grassDark: 0x50774f,
      bambooStem: 0x7b975d,
      lotusLeaf: 0x4d886a,
      lotusPetal: 0xf2adb3,
      roof: 0x354a47,
      roofRidge: 0x9a947b,
      timberRed: 0x8f4a36,
      timberDark: 0x4b2f25,
      wall: 0xddd2ba,
      stone: 0xb0ab9a,
      stoneDark: 0x686b61,
      gold: 0xd1aa65,
      window: 0xf5d9a0,
      lantern: 0xffcb72,
      waterDeep: 0x225566,
      waterShallow: 0x77ae9d,
      waterFoam: 0xe5ede0,
      waterSparkle: 0xfff0c8,
      mountainNear: 0x507576,
      mountainFar: 0x84a4a5,
    },
    numbers: {
      sunIntensity: 2.5,
      ambientIntensity: 1.25,
      lanternIntensity: 0.2,
      fogNear: 45,
      fogFar: 120,
    },
    sunDirection: [0.62, 0.28, -0.68],
  },
  noon: {
    colors: {
      skyTop: 0x4a90b3,
      skyHorizon: 0xd9e9e2,
      skyGlow: 0xffe2a0,
      sunDisc: 0xfff9e9,
      cloudLight: 0xfffcf3,
      cloudShadow: 0xb6cfd1,
      fog: 0xcbdcd8,
      sunLight: 0xfff8e5,
      ambientSky: 0xddeceb,
      ambientGround: 0x5c644e,
      groundEarth: 0x958e6a,
      groundMoss: 0x608557,
      groundStone: 0xbbb49d,
      groundInk: 0x314137,
      leafLight: 0x95c074,
      leafDark: 0x3d6c47,
      grassLight: 0xb3c77c,
      grassDark: 0x53754a,
      bambooStem: 0x748f56,
      lotusLeaf: 0x4d8463,
      lotusPetal: 0xf7bcc2,
      roof: 0x314649,
      roofRidge: 0xa5a289,
      timberRed: 0x98442f,
      timberDark: 0x4d2c22,
      wall: 0xe6dcc7,
      stone: 0xb5b19f,
      stoneDark: 0x6a6e64,
      gold: 0xd6ae68,
      window: 0xffe4ae,
      lantern: 0xffd481,
      waterDeep: 0x1f617a,
      waterShallow: 0x72b3a5,
      waterFoam: 0xe2f0e7,
      waterSparkle: 0xfff9de,
      mountainNear: 0x5f7e82,
      mountainFar: 0x95afb0,
    },
    numbers: {
      sunIntensity: 2.9,
      ambientIntensity: 1.45,
      lanternIntensity: 0.06,
      fogNear: 50,
      fogFar: 145,
    },
    sunDirection: [0.32, 0.75, -0.45],
  },
  dusk: {
    colors: {
      skyTop: 0x1e3353,
      skyHorizon: 0xef9f73,
      skyGlow: 0xf47f58,
      sunDisc: 0xffd8a6,
      cloudLight: 0xffd4b2,
      cloudShadow: 0x746583,
      fog: 0xc28f86,
      sunLight: 0xffd2a0,
      ambientSky: 0x8b93a8,
      ambientGround: 0x3e3b3b,
      groundEarth: 0x7b6c5d,
      groundMoss: 0x4b5e52,
      groundStone: 0x9f8f84,
      groundInk: 0x262e34,
      leafLight: 0x8f9163,
      leafDark: 0x3c4c41,
      grassLight: 0x9f9667,
      grassDark: 0x485944,
      bambooStem: 0x76805b,
      lotusLeaf: 0x547565,
      lotusPetal: 0xe6a29b,
      roof: 0x2c383f,
      roofRidge: 0x9c7d6c,
      timberRed: 0x7a392e,
      timberDark: 0x3f2423,
      wall: 0xcdb8a5,
      stone: 0x9c9088,
      stoneDark: 0x53525a,
      gold: 0xd9a46d,
      window: 0xffbd72,
      lantern: 0xffb260,
      waterDeep: 0x1f3454,
      waterShallow: 0xbd7b72,
      waterFoam: 0xf2cfb8,
      waterSparkle: 0xffc98c,
      mountainNear: 0x464b60,
      mountainFar: 0x7e6e82,
    },
    numbers: {
      sunIntensity: 2.3,
      ambientIntensity: 0.75,
      lanternIntensity: 2.4,
      fogNear: 38,
      fogFar: 110,
    },
    sunDirection: [-0.6, 0.18, -0.72],
  },
};

export function createPalette(time: TimeId): Palette {
  const source = PRESET_DATA[time];
  const colors = {} as Record<ColorKey, Color>;
  for (const key of COLOR_KEYS) colors[key] = new Color(source.colors[key]);
  return {
    colors,
    numbers: { ...source.numbers },
    sunDirection: new Vector3(...source.sunDirection).normalize(),
  };
}

export function clonePalette(source: Palette): Palette {
  const colors = {} as Record<ColorKey, Color>;
  for (const key of COLOR_KEYS) colors[key] = source.colors[key].clone();
  return {
    colors,
    numbers: { ...source.numbers },
    sunDirection: source.sunDirection.clone(),
  };
}

/** Mutate `output` in place so materials and shader uniforms can share its Color objects. */
export function mixPalette(output: Palette, from: Palette, to: Palette, t: number): void {
  const amount = Math.min(1, Math.max(0, t));
  for (const key of COLOR_KEYS) output.colors[key].copy(from.colors[key]).lerp(to.colors[key], amount);
  for (const key of NUMBER_KEYS) {
    output.numbers[key] = from.numbers[key] + (to.numbers[key] - from.numbers[key]) * amount;
  }
  output.sunDirection.copy(from.sunDirection).lerp(to.sunDirection, amount).normalize();
}

export const TIME_PALETTES: Record<TimeId, Palette> = {
  morning: createPalette('morning'),
  noon: createPalette('noon'),
  dusk: createPalette('dusk'),
};
