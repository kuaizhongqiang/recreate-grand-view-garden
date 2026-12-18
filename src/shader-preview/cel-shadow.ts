import {
  DepthTexture,
  DoubleSide,
  Matrix4,
  MeshDepthMaterial,
  NearestFilter,
  OrthographicCamera,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type Scene,
  type WebGLRenderer,
} from 'three';

export const SHADOW_MAP_SIZE = 4096;

const SHADOW_EXTENT = 28;
const SHADOW_DISTANCE = 55;
const SHADOW_NEAR = 1;
const SHADOW_FAR = 110;
const SHADOW_DEPTH_RANGE = SHADOW_FAR - SHADOW_NEAR;
const SHADOW_TEXEL_WORLD = (SHADOW_EXTENT * 2) / SHADOW_MAP_SIZE;
const SHADOW_CENTER = new Vector3(0, 1, -3);

/** Art-directed size of the key light, expressed as the tangent of its angular radius. */
const SHADOW_LIGHT_SIZE = 0.055;
/** Minimum penumbra radius in world units so contact edges stay softly resolved. */
const SHADOW_MIN_RADIUS_WORLD = 0.035;
/** Cap for both the blocker search and the penumbra filter, in shadow-map texels. */
const SHADOW_MAX_FILTER_TEXELS = 36;

const BIAS_MATRIX = new Matrix4().set(
  0.5, 0, 0, 0.5,
  0, 0.5, 0, 0.5,
  0, 0, 0.5, 0.5,
  0, 0, 0, 1,
);

export interface CelShadowUniforms {
  uShadowMatrix: { value: Matrix4 };
  tShadowMap: { value: DepthTexture };
  uShadowTexel: { value: Vector2 };
  uShadowStrength: { value: number };
  uShadowBias: { value: number };
  uShadowNormalBias: { value: number };
  uShadowTexelWorld: { value: number };
  uShadowDepthRange: { value: number };
  uShadowLightSize: { value: number };
  uShadowMinRadius: { value: number };
  uShadowMaxFilterTexels: { value: number };
}

export interface CelShadow {
  readonly uniforms: CelShadowUniforms;
  readonly camera: OrthographicCamera;
  setDirection(direction: Vector3): void;
  render(renderer: WebGLRenderer, scene: Scene): void;
  dispose(): void;
}

/**
 * A single art-directed key light renders casters on layer 1 into a 4096 px
 * orthographic depth map. Scene materials run a PCSS-style filter on that map:
 * a rotated low-discrepancy blocker search estimates how far the occluder is,
 * then a dense penumbra filter widens with that distance while staying tight at
 * contact. Occluded colour still resolves to the material dark tone, so shadow
 * shapes remain flat cel blocks with soft boundaries.
 */
export function createCelShadow(): CelShadow {
  const depthTexture = new DepthTexture(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  depthTexture.minFilter = NearestFilter;
  depthTexture.magFilter = NearestFilter;
  depthTexture.generateMipmaps = false;

  const target = new WebGLRenderTarget(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE, {
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: true,
    stencilBuffer: false,
    depthTexture,
  });
  target.texture.generateMipmaps = false;

  const camera = new OrthographicCamera(
    -SHADOW_EXTENT,
    SHADOW_EXTENT,
    SHADOW_EXTENT,
    -SHADOW_EXTENT,
    SHADOW_NEAR,
    SHADOW_FAR,
  );
  camera.layers.set(1);
  camera.matrixAutoUpdate = true;

  const depthMaterial = new MeshDepthMaterial({ side: DoubleSide });

  const uniforms: CelShadowUniforms = {
    uShadowMatrix: { value: new Matrix4() },
    tShadowMap: { value: depthTexture },
    uShadowTexel: { value: new Vector2(1 / SHADOW_MAP_SIZE, 1 / SHADOW_MAP_SIZE) },
    uShadowStrength: { value: 1 },
    uShadowBias: { value: 0.00075 },
    uShadowNormalBias: { value: 0.03 },
    uShadowTexelWorld: { value: SHADOW_TEXEL_WORLD },
    uShadowDepthRange: { value: SHADOW_DEPTH_RANGE },
    uShadowLightSize: { value: SHADOW_LIGHT_SIZE },
    uShadowMinRadius: { value: SHADOW_MIN_RADIUS_WORLD },
    uShadowMaxFilterTexels: { value: SHADOW_MAX_FILTER_TEXELS },
  };

  const direction = new Vector3();
  const nextDirection = new Vector3();
  let hasDirection = false;
  let dirty = true;

  const setDirection = (next: Vector3): void => {
    nextDirection.copy(next).normalize();
    if (hasDirection && nextDirection.distanceToSquared(direction) < 1e-7) return;
    hasDirection = true;
    direction.copy(nextDirection);
    camera.position.copy(SHADOW_CENTER).addScaledVector(direction, SHADOW_DISTANCE);
    camera.lookAt(SHADOW_CENTER);
    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    uniforms.uShadowMatrix.value
      .copy(BIAS_MATRIX)
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse);
    dirty = true;
  };

  return {
    uniforms,
    camera,
    setDirection,
    render(renderer, scene) {
      if (!dirty || uniforms.uShadowStrength.value <= 0.001) return;
      const previousTarget = renderer.getRenderTarget();
      const previousOverride = scene.overrideMaterial;
      try {
        scene.overrideMaterial = depthMaterial;
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene, camera);
        dirty = false;
      } finally {
        scene.overrideMaterial = previousOverride;
        renderer.setRenderTarget(previousTarget);
      }
    },
    dispose() {
      target.dispose();
      depthTexture.dispose();
      depthMaterial.dispose();
    },
  };
}