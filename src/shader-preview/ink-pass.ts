import {
  DepthTexture,
  LinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  NoBlending,
  NoColorSpace,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget,
  type Color,
  type PerspectiveCamera,
  type Scene as ThreeScene,
  type WebGLRenderer,
} from 'three';
import { inkPostFragmentShader, inkPostVertexShader } from './shaders';
import type { ShaderSettings } from './world';

export interface InkPostPass {
  render(scene: ThreeScene, camera: PerspectiveCamera): void;
  setSize(width: number, height: number, pixelRatio: number): void;
  setSettings(settings: Pick<ShaderSettings, 'lineWeight' | 'paperGrain'>): void;
  dispose(): void;
}

export interface InkPostPalette {
  ink: Color;
  paper: Color;
}

/**
 * Renders the cel-tone scene to an off-screen target, then draws restrained
 * ink-coloured outlines and a layered paper grain to the canvas. The depth
 * texture keeps silhouettes crisp and is lifted back to world space so the
 * paper grain sticks to the scene rather than to the screen.
 */
export function createInkPostPass(renderer: WebGLRenderer, palette: InkPostPalette): InkPostPass {
  const depthTexture = new DepthTexture(1, 1, UnsignedIntType);
  depthTexture.minFilter = NearestFilter;
  depthTexture.magFilter = NearestFilter;
  depthTexture.generateMipmaps = false;

  const target = new WebGLRenderTarget(1, 1, {
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    format: RGBAFormat,
    type: UnsignedByteType,
    colorSpace: NoColorSpace,
    depthBuffer: true,
    stencilBuffer: false,
    samples: 4,
    depthTexture,
  });

  const material = new ShaderMaterial({
    vertexShader: inkPostVertexShader,
    fragmentShader: inkPostFragmentShader,
    uniforms: {
      tColor: { value: target.texture },
      tDepth: { value: depthTexture },
      uResolution: { value: new Vector2(1, 1) },
      uPixelRatio: { value: 1 },
      uAspect: { value: 1 },
      uNear: { value: 0.1 },
      uFar: { value: 420 },
      uLineWeight: { value: 1 },
      uPaperGrain: { value: 1 },
      uInk: { value: palette.ink },
      uPaper: { value: palette.paper },
      uInverseProjection: { value: new Matrix4() },
      uCameraMatrixWorld: { value: new Matrix4() },
    },
    depthTest: false,
    depthWrite: false,
    blending: NoBlending,
  });

  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const postScene = new Scene();
  postScene.add(quad);
  const postCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  return {
    render(scene, camera) {
      material.uniforms.uNear.value = camera.near;
      material.uniforms.uFar.value = camera.far;
      renderer.info.reset();
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      // The main render refreshes camera.matrixWorld; pass the same camera to
      // the composite so depth can be lifted back to world space for paper.
      material.uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);
      material.uniforms.uCameraMatrixWorld.value.copy(camera.matrixWorld);
      renderer.render(postScene, postCamera);
    },
    setSize(width, height, pixelRatio) {
      const pixelWidth = Math.max(1, Math.floor(width * pixelRatio));
      const pixelHeight = Math.max(1, Math.floor(height * pixelRatio));
      target.setSize(pixelWidth, pixelHeight);
      material.uniforms.uResolution.value.set(pixelWidth, pixelHeight);
      material.uniforms.uPixelRatio.value = pixelRatio;
      material.uniforms.uAspect.value = pixelWidth / pixelHeight;
    },
    setSettings(settings) {
      material.uniforms.uLineWeight.value = settings.lineWeight;
      material.uniforms.uPaperGrain.value = settings.paperGrain;
    },
    dispose() {
      quad.geometry.dispose();
      material.dispose();
      target.dispose();
      depthTexture.dispose();
    },
  };
}
