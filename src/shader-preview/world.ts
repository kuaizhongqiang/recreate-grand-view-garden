import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  DirectionalLight,
  DodecahedronGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Fog,
  FrontSide,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  NearestFilter,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Quaternion,
  RedFormat,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three';
import type { ColorKey, Palette } from './palette';
import {
  cloudFragmentShader,
  cloudVertexShader,
  foliageFragmentShader,
  foliageVertexShader,
  groundFragmentShader,
  groundVertexShader,
  skyFragmentShader,
  skyVertexShader,
  stalkFragmentShader,
  stalkVertexShader,
  waterFragmentShader,
  waterVertexShader,
} from './shaders';

export interface ShaderSettings {
  wind: number;
  waves: number;
  clouds: number;
}

export interface ShaderWorld {
  scene: Scene;
  camera: PerspectiveCamera;
  update(time: number, settings: ShaderSettings): void;
  applyPalette(palette: Palette): void;
  dispose(): void;
}

const TAU = Math.PI * 2;
const UP = new Vector3(0, 1, 0);
const WATER_LEVEL = -0.16;
const POND_RX = 9.4;
const POND_RZ = 6.6;
const POND_CZ = -0.7;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function fract(value: number): number {
  return value - Math.floor(value);
}

function hash2(x: number, z: number): number {
  return fract(Math.sin(x * 127.1 + z * 311.7 + 19.19) * 43758.5453123);
}

function valueNoise2(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pondRadius(x: number, z: number): number {
  return Math.hypot(x / POND_RX, (z - POND_CZ) / POND_RZ);
}

/** Provisional blockout terrain: a shallow pond basin, a flat pavilion pad, and soft outer hills. */
export function terrainHeight(x: number, z: number): number {
  const r = pondRadius(x, z);
  let height: number;
  if (r < 1) {
    height = -0.82 * Math.pow(1 - r * r, 1.1);
  } else {
    const shore = smoothstep(0, 0.42, r - 1);
    height = shore * (0.1 + 0.08 * valueNoise2(x * 0.35 + 5, z * 0.35 - 2));
    const distance = Math.hypot(x, z + 1);
    const hill = smoothstep(14, 36, distance);
    const rolling = valueNoise2(x * 0.075 + 10, z * 0.075 + 4) * 0.65
      + valueNoise2(x * 0.17 - 2, z * 0.17 + 7) * 0.35;
    height += hill * hill * (1.45 + 3.0 * rolling);
  }

  if (r > 1) {
    const padDistance = Math.max(Math.abs(x) / 5.2, Math.abs(z + 11.4) / 4.0);
    const pad = 1 - smoothstep(0.82, 1.25, padDistance);
    height = height * (1 - pad) + 0.18 * pad;
  }
  return height;
}

function createRoofGeometry(half: number, eaveY: number, apexY: number, lift: number, segments: number): BufferGeometry {
  const positions: number[] = [];
  const point = (side: number, t: number, u: number): [number, number, number] => {
    const radius = half * t;
    let x: number;
    let z: number;
    if (side === 0) {
      x = u * radius;
      z = radius;
    } else if (side === 1) {
      x = radius;
      z = -u * radius;
    } else if (side === 2) {
      x = -u * radius;
      z = -radius;
    } else {
      x = -radius;
      z = u * radius;
    }
    const y = apexY - (apexY - eaveY) * Math.pow(t, 0.85) + lift * Math.pow(Math.abs(u), 6) * Math.pow(t, 4);
    return [x, y, z];
  };
  const push = (vertex: [number, number, number]): void => {
    positions.push(...vertex);
  };
  for (let side = 0; side < 4; side += 1) {
    for (let i = 0; i < segments; i += 1) {
      const t0 = i === 0 ? 0.015 : i / segments;
      const t1 = (i + 1) / segments;
      for (let j = 0; j < segments; j += 1) {
        const u0 = -1 + (2 * j) / segments;
        const u1 = -1 + (2 * (j + 1)) / segments;
        const p00 = point(side, t0, u0);
        const p01 = point(side, t0, u1);
        const p10 = point(side, t1, u0);
        const p11 = point(side, t1, u1);
        push(p00);
        push(p10);
        push(p01);
        push(p10);
        push(p11);
        push(p01);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createRockGeometry(seed: number): BufferGeometry {
  const geometry = new DodecahedronGeometry(1, 0);
  const position = geometry.attributes.position;
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const factor = 0.78
      + valueNoise2(x * 2.1 + seed, y * 2.4 - seed) * 0.32
      + valueNoise2(z * 2.3 + seed * 0.7, x * 1.4 + seed) * 0.18;
    position.setXYZ(index, x * factor, y * factor * 1.08, z * factor);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function createRidgeGeometry(radius: number, baseHeight: number, amplitude: number, seed: number, segments = 180): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let index = 0; index < segments; index += 1) {
    const angle = (index / segments) * TAU;
    const nx = Math.cos(angle);
    const nz = Math.sin(angle);
    const ridge = valueNoise2(nx * 2.35 + seed, nz * 2.35 - seed * 0.7) * 0.62
      + valueNoise2(nx * 5.2 - seed * 0.8, nz * 5.2 + seed * 1.4) * 0.27
      + valueNoise2(nx * 11.3 + seed * 1.2, nz * 11.3 - seed) * 0.11;
    const height = baseHeight + amplitude * Math.pow(clamp01(ridge), 1.85);
    const radialOffset = (valueNoise2(nx * 3.8 + seed * 2.1, nz * 3.8 - seed) - 0.5) * radius * 0.055;
    const currentRadius = radius + radialOffset;
    const x = nx * currentRadius;
    const z = nz * currentRadius;
    positions.push(x, -3, z, x, -3 + height, z);
    const next = (index + 1) % segments;
    const bottom = index * 2;
    const top = bottom + 1;
    const nextBottom = next * 2;
    const nextTop = nextBottom + 1;
    indices.push(bottom, nextBottom, top, nextBottom, nextTop, top);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

interface BladeGeometrySink {
  positions: number[];
  flex: number[];
}

function appendBlade(
  sink: BladeGeometrySink,
  origin: Vector3,
  direction: Vector3,
  length: number,
  width: number,
  curl: number,
  roll: number,
  segments = 4,
): void {
  const align = new Quaternion().setFromUnitVectors(UP, direction.clone().normalize());
  const twist = new Quaternion().setFromAxisAngle(UP, roll);
  const quaternion = align.multiply(twist);
  const rows: Array<{ left: Vector3; right: Vector3; flex: number }> = [];
  for (let index = 0; index <= segments; index += 1) {
    const t = index / segments;
    const center = new Vector3(0, t * length, curl * t * t).applyQuaternion(quaternion).add(origin);
    const halfWidth = width * Math.sin(Math.PI * Math.pow(t, 0.8)) * (1 - t * 0.12);
    const side = new Vector3(halfWidth, 0, 0).applyQuaternion(quaternion);
    rows.push({ left: center.clone().sub(side), right: center.clone().add(side), flex: t });
  }
  const pushVertex = (vector: Vector3, flex: number): void => {
    sink.positions.push(vector.x, vector.y, vector.z);
    sink.flex.push(flex);
  };
  for (let index = 0; index < segments; index += 1) {
    const lower = rows[index];
    const upper = rows[index + 1];
    if (!lower || !upper) continue;
    pushVertex(lower.left, lower.flex);
    pushVertex(lower.right, lower.flex);
    pushVertex(upper.left, upper.flex);
    pushVertex(lower.right, lower.flex);
    pushVertex(upper.right, upper.flex);
    pushVertex(upper.left, upper.flex);
  }
}

function finishBladeGeometry(sink: BladeGeometrySink): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(sink.positions, 3));
  geometry.setAttribute('aFlex', new Float32BufferAttribute(sink.flex, 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function createShaderWorld(palette: Palette): ShaderWorld {
  const scene = new Scene();
  scene.background = palette.colors.fog;
  const fog = new Fog(palette.colors.fog.getHex(), palette.numbers.fogNear, palette.numbers.fogFar);
  fog.color = palette.colors.fog;
  scene.fog = fog;

  const camera = new PerspectiveCamera(43, 1, 0.1, 420);
  camera.position.set(21.0, 11.2, 23.5);
  camera.lookAt(1.6, 2.8, -4.5);

  const timeUniform = { value: 0 };
  const windUniform = { value: 0.65 };
  const waveUniform = { value: 0.85 };
  const cloudUniform = { value: 0.95 };
  const fogUniform = { value: palette.colors.fog };
  const fogNearUniform = { value: palette.numbers.fogNear };
  const fogFarUniform = { value: palette.numbers.fogFar };
  const sunDirectionUniform = { value: palette.sunDirection };
  const sunLightUniform = { value: palette.colors.sunLight };

  const gradientMap = new DataTexture(new Uint8Array([48, 108, 176, 240, 255]), 5, 1, RedFormat);
  gradientMap.minFilter = NearestFilter;
  gradientMap.magFilter = NearestFilter;
  gradientMap.generateMipmaps = false;
  gradientMap.needsUpdate = true;

  const toonCache = new Map<ColorKey, MeshToonMaterial>();
  const toon = (key: ColorKey): MeshToonMaterial => {
    const cached = toonCache.get(key);
    if (cached) return cached;
    const material = new MeshToonMaterial({
      color: 0xffffff,
      gradientMap,
    });
    material.color = palette.colors[key];
    toonCache.set(key, material);
    return material;
  };

  const basicCache = new Map<ColorKey, MeshBasicMaterial>();
  const basic = (key: ColorKey): MeshBasicMaterial => {
    const cached = basicCache.get(key);
    if (cached) return cached;
    const material = new MeshBasicMaterial({ color: 0xffffff });
    material.color = palette.colors[key];
    basicCache.set(key, material);
    return material;
  };

  const unitBox = new BoxGeometry(1, 1, 1);
  const unitCylinder = new CylinderGeometry(1, 1, 1, 8, 1, false);

  const addBox = (
    parent: Object3D,
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    material: Material,
    rotationY = 0,
  ): Mesh => {
    const mesh = new Mesh(unitBox, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    mesh.rotation.y = rotationY;
    parent.add(mesh);
    return mesh;
  };

  const addCylinder = (
    parent: Object3D,
    radiusTop: number,
    radiusBottom: number,
    height: number,
    x: number,
    y: number,
    z: number,
    material: Material,
    segments = 12,
  ): Mesh => {
    const mesh = new Mesh(new CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  const addCylinderBetween = (
    parent: Object3D,
    start: Vector3,
    end: Vector3,
    radius: number,
    material: Material,
  ): Mesh => {
    const direction = end.clone().sub(start);
    const length = direction.length();
    const mesh = new Mesh(unitCylinder, material);
    mesh.position.copy(start).addScaledVector(direction, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, direction.normalize());
    mesh.scale.set(radius, length, radius);
    parent.add(mesh);
    return mesh;
  };

  const addSphere = (
    parent: Object3D,
    radius: number,
    x: number,
    y: number,
    z: number,
    material: Material,
    scaleY = 1,
  ): Mesh => {
    const mesh = new Mesh(new SphereGeometry(radius, 14, 10), material);
    mesh.position.set(x, y, z);
    mesh.scale.y = scaleY;
    parent.add(mesh);
    return mesh;
  };

  // Lights
  const hemisphere = new HemisphereLight(0xffffff, 0x444444, palette.numbers.ambientIntensity);
  hemisphere.color = palette.colors.ambientSky;
  hemisphere.groundColor = palette.colors.ambientGround;
  scene.add(hemisphere);

  const sunLight = new DirectionalLight(0xffffff, palette.numbers.sunIntensity);
  sunLight.color = palette.colors.sunLight;
  sunLight.position.copy(palette.sunDirection).multiplyScalar(58);
  scene.add(sunLight);
  scene.add(sunLight.target);

  const warmLights: Array<{ light: PointLight; weight: number }> = [];
  const addWarmLight = (x: number, y: number, z: number, weight = 1): void => {
    const light = new PointLight(0xffffff, 0, 9, 2);
    light.color = palette.colors.lantern;
    light.position.set(x, y, z);
    scene.add(light);
    warmLights.push({ light, weight });
  };

  // Sky
  const sky = new Mesh(
    new SphereGeometry(180, 32, 20),
    new ShaderMaterial({
      vertexShader: skyVertexShader,
      fragmentShader: skyFragmentShader,
      uniforms: {
        uTime: timeUniform,
        uSunDirection: sunDirectionUniform,
        uSkyTop: { value: palette.colors.skyTop },
        uSkyHorizon: { value: palette.colors.skyHorizon },
        uSkyGlow: { value: palette.colors.skyGlow },
        uSunDisc: { value: palette.colors.sunDisc },
        uFog: fogUniform,
      },
      side: BackSide,
      depthTest: false,
      depthWrite: false,
      fog: false,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);

  // Clouds
  const cloudGeometry = new PlaneGeometry(1, 1);
  const cloudSites = [
    { x: -42, y: 18.0, z: -60, width: 28, height: 10, seed: 0.13, opacity: 0.86 },
    { x: -12, y: 18.5, z: -68, width: 34, height: 12, seed: 0.37, opacity: 0.86 },
    { x: 24, y: 19.5, z: -64, width: 34, height: 12, seed: 0.59, opacity: 0.88 },
    { x: 55, y: 17.0, z: -40, width: 24, height: 9, seed: 0.73, opacity: 0.8 },
    { x: -64, y: 17.0, z: -24, width: 26, height: 10, seed: 0.81, opacity: 0.76 },
    { x: 60, y: 20.0, z: 14, width: 28, height: 11, seed: 0.89, opacity: 0.76 },
    { x: -34, y: 19.0, z: 48, width: 28, height: 10, seed: 0.23, opacity: 0.7 },
    { x: 20, y: 19.0, z: 64, width: 28, height: 10, seed: 0.49, opacity: 0.68 },
  ];
  const clouds: Mesh[] = [];
  cloudSites.forEach((site) => {
    const material = new ShaderMaterial({
      vertexShader: cloudVertexShader,
      fragmentShader: cloudFragmentShader,
      uniforms: {
        uTime: timeUniform,
        uCloudAmount: cloudUniform,
        uWind: windUniform,
        uSeed: { value: site.seed },
        uOpacity: { value: site.opacity },
        uCloudLight: { value: palette.colors.cloudLight },
        uCloudShadow: { value: palette.colors.cloudShadow },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: DoubleSide,
      fog: false,
    });
    const cloud = new Mesh(cloudGeometry, material);
    cloud.position.set(site.x, site.y, site.z);
    cloud.scale.set(site.width, site.height, 1);
    cloud.renderOrder = -10;
    cloud.frustumCulled = false;
    scene.add(cloud);
    clouds.push(cloud);
  });

  // Terrain
  const groundGeometry = new PlaneGeometry(84, 84, 168, 168);
  groundGeometry.rotateX(-Math.PI / 2);
  const groundPositions = groundGeometry.attributes.position;
  if (groundPositions) {
    for (let index = 0; index < groundPositions.count; index += 1) {
      const x = groundPositions.getX(index);
      const z = groundPositions.getZ(index);
      groundPositions.setY(index, terrainHeight(x, z));
    }
    groundPositions.needsUpdate = true;
  }
  groundGeometry.computeVertexNormals();
  const groundMaterial = new ShaderMaterial({
    vertexShader: groundVertexShader,
    fragmentShader: groundFragmentShader,
    uniforms: {
      uGroundEarth: { value: palette.colors.groundEarth },
      uGroundMoss: { value: palette.colors.groundMoss },
      uGroundStone: { value: palette.colors.groundStone },
      uGroundInk: { value: palette.colors.groundInk },
      uSunLight: sunLightUniform,
      uSunDirection: sunDirectionUniform,
      uFog: fogUniform,
      uFogNear: fogNearUniform,
      uFogFar: fogFarUniform,
    },
  });
  scene.add(new Mesh(groundGeometry, groundMaterial));

  // Water
  const waterGeometry = new PlaneGeometry(21, 15.2);
  waterGeometry.rotateX(-Math.PI / 2);
  const water = new Mesh(
    waterGeometry,
    new ShaderMaterial({
      vertexShader: waterVertexShader,
      fragmentShader: waterFragmentShader,
      uniforms: {
        uTime: timeUniform,
        uWave: waveUniform,
        uWaterDeep: { value: palette.colors.waterDeep },
        uWaterShallow: { value: palette.colors.waterShallow },
        uWaterFoam: { value: palette.colors.waterFoam },
        uWaterSparkle: { value: palette.colors.waterSparkle },
        uSunDirection: sunDirectionUniform,
        uSunLight: sunLightUniform,
        uFog: fogUniform,
        uFogNear: fogNearUniform,
        uFogFar: fogFarUniform,
      },
      transparent: true,
      depthWrite: false,
      side: FrontSide,
    }),
  );
  water.position.set(0, WATER_LEVEL, POND_CZ);
  water.renderOrder = 1;
  scene.add(water);

  // Pavilion
  const baseY = terrainHeight(0, -11.4);
  const pavilion = new Group();
  pavilion.position.set(0, baseY, -11.4);
  scene.add(pavilion);

  const floorY = 0.95;
  addBox(pavilion, 8.8, 0.46, 6.8, 0, 0.23, 0, toon('stoneDark'));
  addBox(pavilion, 7.9, 0.5, 5.9, 0, 0.7, 0, toon('stone'));
  addBox(pavilion, 2.6, 0.3, 0.58, 0, 0.16, 3.58, toon('stone'));
  addBox(pavilion, 2.5, 0.3, 0.52, 0, 0.46, 3.15, toon('stone'));

  for (const x of [-2.7, 2.7]) {
    for (const z of [-2, 2]) {
      addCylinder(pavilion, 0.15, 0.17, 3.15, x, floorY + 3.15 / 2, z, toon('timberRed'), 10);
      addCylinder(pavilion, 0.23, 0.27, 0.14, x, floorY + 0.07, z, toon('stoneDark'), 12);
      addCylinder(pavilion, 0.18, 0.18, 0.14, x, floorY + 3.07, z, toon('gold'), 10);
    }
  }
  for (const z of [-2, 2]) addBox(pavilion, 5.92, 0.26, 0.28, 0, 4.13, z, toon('timberDark'));
  for (const x of [-2.7, 2.7]) addBox(pavilion, 0.28, 0.26, 4.3, x, 4.13, 0, toon('timberDark'));

  addBox(pavilion, 5.2, 2.95, 0.14, 0, floorY + 2.95 / 2, -2.02, toon('wall'));
  for (const x of [-1.45, 1.45]) {
    addBox(pavilion, 1.5, 1.65, 0.08, x, 2.7, -1.93, toon('timberDark'));
    addBox(pavilion, 1.28, 1.42, 0.04, x, 2.7, -1.88, basic('window'));
    for (const dx of [-0.32, 0, 0.32]) {
      addBox(pavilion, 0.055, 1.42, 0.07, x + dx, 2.7, -1.845, toon('timberDark'));
    }
    addBox(pavilion, 1.28, 0.055, 0.07, x, 2.7, -1.842, toon('timberDark'));
  }

  const addRail = (x1: number, z1: number, x2: number, z2: number): void => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const length = Math.hypot(dx, dz);
    const centerX = (x1 + x2) / 2;
    const centerZ = (z1 + z2) / 2;
    const alongX = Math.abs(dx) >= Math.abs(dz);
    addBox(pavilion, alongX ? length : 0.075, 0.075, alongX ? 0.075 : length, centerX, 1.82, centerZ, toon('timberRed'));
    addBox(pavilion, alongX ? length : 0.055, 0.055, alongX ? 0.055 : length, centerX, 1.34, centerZ, toon('timberDark'));
    const count = Math.max(2, Math.round(length / 0.3));
    for (let index = 1; index < count; index += 1) {
      const t = index / count;
      addBox(pavilion, 0.05, 0.86, 0.05, x1 + dx * t, 1.38, z1 + dz * t, toon('timberDark'));
    }
  };
  addRail(-2.7, -2, -2.7, 2);
  addRail(2.7, -2, 2.7, 2);
  addRail(-2.7, 2, -1.25, 2);
  addRail(1.25, 2, 2.7, 2);

  addCylinder(pavilion, 0.62, 0.62, 0.075, 0, 1.555, 0, toon('timberRed'), 18);
  addCylinder(pavilion, 0.13, 0.2, 0.5, 0, 1.27, 0, toon('timberDark'), 10);
  addCylinder(pavilion, 0.27, 0.3, 0.34, -0.9, 1.2, 0.35, toon('timberDark'), 12);
  addCylinder(pavilion, 0.27, 0.3, 0.34, 0.9, 1.2, 0.35, toon('timberDark'), 12);

  const roof = new Mesh(createRoofGeometry(4.36, 4.72, 7.15, 0.52, 10), toon('roof'));
  pavilion.add(roof);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const samples = [0.1, 0.32, 0.56, 0.8, 1];
      const points = samples.map((t) => new Vector3(
        sx * 4.36 * t,
        7.15 - (7.15 - 4.72) * Math.pow(t, 0.85) + 0.52 * Math.pow(t, 4),
        sz * 4.36 * t,
      ));
      for (let index = 0; index < points.length - 1; index += 1) {
        const start = points[index];
        const end = points[index + 1];
        if (start && end) addCylinderBetween(pavilion, start, end, 0.052, toon('roofRidge'));
      }
    }
  }
  addSphere(pavilion, 0.2, 0, 7.24, 0, toon('roofRidge'));
  addCylinder(pavilion, 0.065, 0.1, 0.55, 0, 7.57, 0, toon('gold'), 8);
  const roofTip = new Mesh(new ConeGeometry(0.17, 0.48, 8), toon('gold'));
  roofTip.position.set(0, 7.99, 0);
  pavilion.add(roofTip);

  for (const x of [-2.15, 2.15]) {
    const lantern = addSphere(pavilion, 0.19, x, 3.82, 2.32, basic('lantern'), 1.18);
    lantern.renderOrder = 0;
    addCylinder(pavilion, 0.105, 0.105, 0.055, x, 4.05, 2.32, toon('gold'), 10);
    addCylinder(pavilion, 0.017, 0.017, 0.34, x, 3.43, 2.32, toon('gold'), 5);
    addWarmLight(x, baseY + 3.55, 2.32 - 11.4, 1);
  }

  // Stone lantern beside the pond
  const lanternX = 6.8;
  const lanternZ = 7.2;
  const lanternY = terrainHeight(lanternX, lanternZ);
  const stoneLantern = new Group();
  stoneLantern.position.set(lanternX, lanternY, lanternZ);
  scene.add(stoneLantern);
  addCylinder(stoneLantern, 0.38, 0.44, 0.22, 0, 0.11, 0, toon('stoneDark'), 10);
  addCylinder(stoneLantern, 0.15, 0.19, 1.25, 0, 0.84, 0, toon('stone'), 10);
  addBox(stoneLantern, 0.68, 0.12, 0.68, 0, 1.52, 0, toon('stoneDark'));
  addBox(stoneLantern, 0.44, 0.42, 0.44, 0, 1.8, 0, basic('lantern'));
  for (const x of [-0.23, 0.23]) {
    for (const z of [-0.23, 0.23]) addBox(stoneLantern, 0.055, 0.48, 0.055, x, 1.8, z, toon('stoneDark'));
  }
  const lanternRoof = new Mesh(new ConeGeometry(0.52, 0.38, 4), toon('stoneDark'));
  lanternRoof.position.set(0, 2.25, 0);
  lanternRoof.rotation.y = Math.PI / 4;
  stoneLantern.add(lanternRoof);
  addSphere(stoneLantern, 0.09, 0, 2.49, 0, toon('stone'));
  addWarmLight(lanternX, lanternY + 1.8, lanternZ, 0.8);

  // Rocks
  const rockGeometries = [createRockGeometry(3.1), createRockGeometry(9.4), createRockGeometry(17.7)];
  const rockMaterials = [toon('stone'), toon('stoneDark')];
  const rockSites: Array<{ x: number; z: number; sx: number; sy: number; sz: number; ry: number; material: number; geometry: number }> = [
    { x: -5.2, z: -8.6, sx: 0.9, sy: 1.48, sz: 0.75, ry: 0.4, material: 0, geometry: 0 },
    { x: -5.95, z: -8.25, sx: 0.55, sy: 0.95, sz: 0.55, ry: 1.15, material: 1, geometry: 1 },
    { x: -4.55, z: -8.95, sx: 0.66, sy: 0.62, sz: 0.6, ry: 0.15, material: 0, geometry: 2 },
    { x: -6.65, z: -8.0, sx: 0.36, sy: 0.5, sz: 0.4, ry: 0.7, material: 1, geometry: 0 },
    { x: 8.45, z: -4.3, sx: 0.5, sy: 0.72, sz: 0.48, ry: 0.35, material: 1, geometry: 2 },
  ];
  rockSites.forEach((site, index) => {
    const rock = new Mesh(rockGeometries[site.geometry], rockMaterials[site.material]);
    rock.position.set(site.x, terrainHeight(site.x, site.z) + site.sy * 0.72, site.z);
    rock.scale.set(site.sx, site.sy, site.sz);
    rock.rotation.y = site.ry;
    rock.rotation.z = (index % 2 === 0 ? 1 : -1) * 0.1;
    scene.add(rock);
  });
  const shoreRng = mulberry32(801);
  for (let index = 0; index < 10; index += 1) {
    const angle = (index / 10) * TAU + 0.4;
    const radiusFactor = 1.02 + shoreRng() * 0.13;
    const x = Math.cos(angle) * POND_RX * radiusFactor;
    const z = POND_CZ + Math.sin(angle) * POND_RZ * radiusFactor;
    if (Math.hypot(x - lanternX, z - lanternZ) < 1.3) continue;
    const scale = 0.22 + shoreRng() * 0.36;
    const rock = new Mesh(rockGeometries[index % rockGeometries.length], rockMaterials[index % 2]);
    rock.position.set(x, terrainHeight(x, z) + scale * 0.52, z);
    rock.scale.set(scale * (0.8 + shoreRng() * 0.5), scale, scale * (0.8 + shoreRng() * 0.4));
    rock.rotation.y = shoreRng() * TAU;
    scene.add(rock);
  }

  // Distant ink-wash ridge silhouettes, built as two ring curtains so the
  // skyline stays organic instead of reading as a row of cones.
  const ridgeMaterials = new Map<string, MeshBasicMaterial>();
  const ridgeMaterial = (key: ColorKey): MeshBasicMaterial => {
    const cached = ridgeMaterials.get(key);
    if (cached) return cached;
    const material = new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide });
    material.color = palette.colors[key];
    ridgeMaterials.set(key, material);
    return material;
  };
  const farRidge = new Mesh(createRidgeGeometry(91, 5, 21, 5.4), ridgeMaterial('mountainFar'));
  farRidge.frustumCulled = false;
  scene.add(farRidge);
  const nearRidge = new Mesh(createRidgeGeometry(65, 3.4, 11.5, 12.8), ridgeMaterial('mountainNear'));
  nearRidge.frustumCulled = false;
  scene.add(nearRidge);

  // Stepping-stone path around the east bank to the pavilion steps
  const path = new CatmullRomCurve3(
    [
      new Vector3(13.2, 0, 18.5),
      new Vector3(11.7, 0, 12.8),
      new Vector3(12.4, 0, 8.2),
      new Vector3(12.5, 0, 4.3),
      new Vector3(11.4, 0, 0.2),
      new Vector3(9.3, 0, -3.9),
      new Vector3(6.2, 0, -6.9),
      new Vector3(2.8, 0, -8.25),
      new Vector3(0.55, 0, -8.15),
    ],
    false,
    'centripetal',
  );
  const stoneCount = 28;
  const pathStones = new InstancedMesh(
    new CylinderGeometry(0.5, 0.56, 0.12, 9),
    toon('stone'),
    stoneCount,
  );
  const dummy = new Object3D();
  const pathRng = mulberry32(403);
  for (let index = 0; index < stoneCount; index += 1) {
    const t = (index + 0.5) / stoneCount;
    const point = path.getPointAt(t);
    const angle = pathRng() * TAU;
    dummy.position.set(point.x + (pathRng() - 0.5) * 0.25, terrainHeight(point.x, point.z) + 0.06, point.z + (pathRng() - 0.5) * 0.25);
    dummy.rotation.set(0, angle, 0);
    const widthScale = 0.78 + pathRng() * 0.42;
    dummy.scale.set(widthScale, 1, 0.8 + pathRng() * 0.35);
    dummy.updateMatrix();
    pathStones.setMatrixAt(index, dummy.matrix);
  }
  pathStones.instanceMatrix.needsUpdate = true;
  pathStones.frustumCulled = false;
  scene.add(pathStones);

  // Bamboo grove
  const stalkGeometry = new CylinderGeometry(0.052, 0.095, 1, 6, 4, true);
  stalkGeometry.translate(0, 0.5, 0);
  const stalkFlex = new Float32Array(stalkGeometry.attributes.position.count);
  for (let index = 0; index < stalkFlex.length; index += 1) {
    stalkFlex[index] = stalkGeometry.attributes.position.getY(index);
  }
  stalkGeometry.setAttribute('aFlex', new BufferAttribute(stalkFlex, 1));
  const stalkMaterial = new ShaderMaterial({
    vertexShader: stalkVertexShader,
    fragmentShader: stalkFragmentShader,
    uniforms: {
      uTime: timeUniform,
      uWind: windUniform,
      uStemColor: { value: palette.colors.bambooStem },
      uSunLight: sunLightUniform,
      uSunDirection: sunDirectionUniform,
      uFog: fogUniform,
      uFogNear: fogNearUniform,
      uFogFar: fogFarUniform,
    },
  });
  const leafMaterial = new ShaderMaterial({
    vertexShader: foliageVertexShader,
    fragmentShader: foliageFragmentShader,
    uniforms: {
      uTime: timeUniform,
      uWind: windUniform,
      uFoliageLight: { value: palette.colors.leafLight },
      uFoliageDark: { value: palette.colors.leafDark },
      uSunLight: sunLightUniform,
      uSunDirection: sunDirectionUniform,
      uFog: fogUniform,
      uFogNear: fogNearUniform,
      uFogFar: fogFarUniform,
    },
    side: DoubleSide,
  });

  const bambooSites: Array<[number, number]> = [
    [-13.5, -8.5], [-11.2, -9.6], [-15.4, -4.8], [-12.6, -6.2],
    [-16.3, -0.8], [-13.5, -1.7], [-15.2, 3.0], [-12.3, 3.4],
    [-15.0, 6.8], [-11.8, 7.6], [-16.4, 9.2], [-9.8, 6.2],
    [-8.6, 9.8], [-11.2, 11.6],
    [13.6, -10.6], [15.8, -8.0], [12.8, -12.4], [15.2, -4.6],
    [17.0, -1.0], [15.5, 2.6], [17.2, 6.2], [16.0, 10.4],
  ];
  const leafSink: BladeGeometrySink = { positions: [], flex: [] };
  const bambooRng = mulberry32(271828);
  bambooSites.forEach(([x, z], siteIndex) => {
    const height = 4.1 + bambooRng() * 2.4;
    const thickness = 0.72 + bambooRng() * 0.5;
    const base = terrainHeight(x, z);
    const stalk = new Mesh(stalkGeometry, stalkMaterial);
    stalk.position.set(x, base - 0.03, z);
    stalk.scale.set(thickness, height, thickness);
    stalk.rotation.z = (bambooRng() - 0.5) * 0.08;
    stalk.rotation.x = (bambooRng() - 0.5) * 0.06;
    scene.add(stalk);

    const clusters = 11 + Math.floor(bambooRng() * 4);
    for (let cluster = 0; cluster < clusters; cluster += 1) {
      const theta = bambooRng() * TAU;
      const clusterHeight = base + height * (0.5 + bambooRng() * 0.46);
      const reach = 0.06 + bambooRng() * 0.18;
      const origin = new Vector3(x + Math.cos(theta) * reach, clusterHeight, z + Math.sin(theta) * reach);
      const blades = 5 + Math.floor(bambooRng() * 3);
      for (let blade = 0; blade < blades; blade += 1) {
        const az = theta + (bambooRng() - 0.5) * 2.1;
        const tilt = 0.88 + bambooRng() * 0.62;
        const direction = new Vector3(Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az));
        appendBlade(
          leafSink,
          origin,
          direction,
          0.48 + bambooRng() * 0.42,
          0.085 + bambooRng() * 0.065,
          0.1 + bambooRng() * 0.22,
          (bambooRng() - 0.5) * 2.2 + siteIndex * 0.17,
          4,
        );
      }
    }
  });
  const leaves = new Mesh(finishBladeGeometry(leafSink), leafMaterial);
  leaves.frustumCulled = false;
  scene.add(leaves);

  // Grass tufts around the pond and meadow
  const grassSink: BladeGeometrySink = { positions: [], flex: [] };
  const grassRng = mulberry32(314159);
  let grassSites = 0;
  let grassAttempts = 0;
  while (grassSites < 44 && grassAttempts < 700) {
    grassAttempts += 1;
    let x: number;
    let z: number;
    if (grassAttempts % 3 !== 0) {
      const angle = grassRng() * TAU;
      const radial = 1.005 + grassRng() * 0.36;
      x = Math.cos(angle) * POND_RX * radial;
      z = POND_CZ + Math.sin(angle) * POND_RZ * radial;
    } else {
      x = (grassRng() * 2 - 1) * 21;
      z = (grassRng() * 2 - 1) * 17;
    }
    if (terrainHeight(x, z) < 0.055) continue;
    if (x > -4.7 && x < 4.7 && z > -15.2 && z < -7.1) continue;
    if (Math.hypot(x - lanternX, z - lanternZ) < 0.95) continue;
    if (Math.hypot(x - 6.8, z - 7.2) < 0.95) continue;
    grassSites += 1;
    const blades = 8 + Math.floor(grassRng() * 6);
    for (let blade = 0; blade < blades; blade += 1) {
      const angle = grassRng() * TAU;
      const tilt = 0.12 + grassRng() * 0.7;
      const direction = new Vector3(Math.sin(tilt) * Math.cos(angle), Math.cos(tilt), Math.sin(tilt) * Math.sin(angle));
      const origin = new Vector3(x + (grassRng() - 0.5) * 0.28, terrainHeight(x, z) + 0.015, z + (grassRng() - 0.5) * 0.28);
      appendBlade(
        grassSink,
        origin,
        direction,
        0.32 + grassRng() * 0.55,
        0.03 + grassRng() * 0.035,
        (grassRng() - 0.35) * 0.24,
        grassRng() * TAU,
        3,
      );
    }
  }
  const grassMaterial = new ShaderMaterial({
    vertexShader: foliageVertexShader,
    fragmentShader: foliageFragmentShader,
    uniforms: {
      uTime: timeUniform,
      uWind: windUniform,
      uFoliageLight: { value: palette.colors.grassLight },
      uFoliageDark: { value: palette.colors.grassDark },
      uSunLight: sunLightUniform,
      uSunDirection: sunDirectionUniform,
      uFog: fogUniform,
      uFogNear: fogNearUniform,
      uFogFar: fogFarUniform,
    },
    side: DoubleSide,
  });
  const grass = new Mesh(finishBladeGeometry(grassSink), grassMaterial);
  grass.frustumCulled = false;
  scene.add(grass);

  // Lotus leaves and buds on the pond
  const padGeometry = new CircleGeometry(1, 20, 0.22, TAU - 0.44);
  padGeometry.rotateX(-Math.PI / 2);
  const padSites: Array<[number, number, number, number]> = [
    [3.5, 2.1, 0.72, 0.4],
    [4.4, 1.1, 0.54, 1.7],
    [-3.2, 2.7, 0.66, 2.4],
    [-4.6, 1.6, 0.58, 0.9],
    [5.4, -1.5, 0.6, 3.0],
    [4.2, -2.6, 0.74, 2.3],
    [-2.8, -2.9, 0.6, 1.1],
    [-5.5, -1.8, 0.5, 0.2],
    [2.1, 3.6, 0.55, 2.8],
    [-1.2, -3.9, 0.65, 0.7],
  ];
  padSites.forEach(([x, z, radius, rotation]) => {
    const pad = new Mesh(padGeometry, toon('lotusLeaf'));
    pad.position.set(x, WATER_LEVEL + 0.012, z);
    pad.scale.set(radius, 1, radius);
    pad.rotation.y = rotation;
    scene.add(pad);
  });
  for (const [x, z] of [[3.45, 1.9], [-3.25, 2.75]] as Array<[number, number]>) {
    addCylinder(scene, 0.012, 0.016, 0.3, x, WATER_LEVEL + 0.13, z, toon('lotusLeaf'), 6);
    const bud = addSphere(scene, 0.13, x, WATER_LEVEL + 0.27, z, toon('lotusPetal'), 1.55);
    bud.rotation.z = 0.08;
  }

  const applyPalette = (next: Palette): void => {
    sunLight.position.copy(next.sunDirection).multiplyScalar(58);
    sunLight.intensity = next.numbers.sunIntensity;
    hemisphere.intensity = next.numbers.ambientIntensity;
    for (const { light, weight } of warmLights) {
      light.intensity = next.numbers.lanternIntensity * 8 * weight;
    }
    fogNearUniform.value = next.numbers.fogNear;
    fogFarUniform.value = next.numbers.fogFar;
    fog.near = next.numbers.fogNear;
    fog.far = next.numbers.fogFar;
  };
  applyPalette(palette);

  const update = (time: number, settings: ShaderSettings): void => {
    timeUniform.value = time;
    windUniform.value = settings.wind;
    waveUniform.value = settings.waves;
    cloudUniform.value = settings.clouds;
    for (const cloud of clouds) cloud.quaternion.copy(camera.quaternion);
  };

  const dispose = (): void => {
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    scene.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      if (mesh.geometry) geometries.add(mesh.geometry);
      const material = mesh.material;
      if (Array.isArray(material)) material.forEach((entry) => materials.add(entry));
      else materials.add(material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    gradientMap.dispose();
  };

  return { scene, camera, update, applyPalette, dispose };
}
