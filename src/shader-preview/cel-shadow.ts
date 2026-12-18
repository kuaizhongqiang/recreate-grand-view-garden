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

export const SHADOW_MAP_SIZE = 2048;

const SHADOW_EXTENT = 30;
const SHADOW_DISTANCE = 55;
const SHADOW_CENTER = new Vector3(0, 1, -3);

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
}

export interface CelShadow {
  readonly uniforms: CelShadowUniforms;
  readonly camera: OrthographicCamera;
  setDirection(direction: Vector3): void;
  render(renderer: WebGLRenderer, scene: Scene): void;
  dispose(): void;
}

/**
 * A single art-directed key light renders casters on layer 1 into a depth map.
 * Scene materials sample that map inside their stepped toon ramp: one hard
 * shadow block for cast and received shadows, with a small 3x3 edge resolve.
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

  const camera = new OrthographicCamera(-SHADOW_EXTENT, SHADOW_EXTENT, SHADOW_EXTENT, -SHADOW_EXTENT, 1, 120);
  camera.layers.set(1);
  camera.matrixAutoUpdate = true;

  const depthMaterial = new MeshDepthMaterial({ side: DoubleSide });

  const uniforms: CelShadowUniforms = {
    uShadowMatrix: { value: new Matrix4() },
    tShadowMap: { value: depthTexture },
    uShadowTexel: { value: new Vector2(1 / SHADOW_MAP_SIZE, 1 / SHADOW_MAP_SIZE) },
    uShadowStrength: { value: 1 },
    uShadowBias: { value: 0.0009 },
    uShadowNormalBias: { value: 0.035 },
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
