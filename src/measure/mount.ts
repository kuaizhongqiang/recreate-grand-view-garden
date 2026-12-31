import {
  AmbientLight,
  Color,
  DirectionalLight,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
  type Mesh,
  type Object3D,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { parseMeasureRequest } from './request.js';
import {
  distanceToBounds,
  estimateTextureBytes,
  parseMeasureManifest,
  placementMeshContribution,
  residencyForDistance,
  resolveLodFile,
} from './rules.js';
import './measure.css';

type LodLevel = 'lod0' | 'lod1' | 'lod2' | 'lod3';
type UnitKind = 'terrain' | 'courtyard';

interface RuntimeBounds {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

interface MeasureUnit {
  id: string;
  kind: UnitKind;
  bounds: RuntimeBounds;
  lodFiles: Partial<Record<LodLevel, string>>;
  lodSwitchDistance?: number;
  instances?: { count: number; scatterDrawCalls: number; scatterTriangles: number };
}

interface MeasureView {
  id: string;
  position: [number, number, number];
  target: [number, number, number];
}

interface MeasureManifest {
  schemaVersion: 1;
  baseVersion: string | number | null;
  sourceRevision: string | null;
  units: MeasureUnit[];
  views: MeasureView[];
}

interface ResidencyResult {
  loaded: boolean;
  lod: LodLevel | null;
}

interface ResolvedFile {
  lod: LodLevel;
  file: string;
  fallback: boolean;
}

interface TransitionRecord {
  sequence: number;
  unitId: string;
  from: LodLevel | null;
  to: LodLevel | null;
  distance: number;
}

interface UnitState {
  spec: MeasureUnit;
  resident: boolean;
  loaded: boolean;
  requestedLod: LodLevel | null;
  loadedLod: LodLevel | null;
  loadedFile: string | null;
  loadingFile: string | null;
  failedFiles: Set<string>;
  root: Object3D | null;
  triangles: number;
  meshCount: number;
  estimatedDrawCalls: number;
  instanceCount: number;
  scatterDrawCalls: number;
  scatterTriangles: number;
  textureCount: number;
  textureBytes: number;
  lastDistance: number;
  error: string | null;
}

interface FrameSample {
  frames: number;
  durationMs: number;
  avgFps: number;
  avgMs: number;
  p95Ms: number;
  maxMs: number;
}

interface MeasureState {
  status: string;
  message: string;
  manifestUrl: string;
  view: string | null;
  views: string[];
  manifest: {
    baseVersion: string | number | null;
    sourceRevision: string | null;
    unitCount: number;
    viewCount: number;
  } | null;
  camera: { position: [number, number, number] };
  renderer: { vendor: string; renderer: string; webglVersion: string };
  metrics: {
    triangles: number;
    drawCalls: number;
    texturesInMemory: number;
    geometriesInMemory: number;
    loadedTextureCount: number;
    estimatedTextureBytes: number;
    estimatedTextureMiB: number;
    loadedUnitCount: number;
    residentUnitCount: number;
    estimatedDrawCalls: number;
    instanceCount: number;
    scatterDrawCalls: number;
    scatterTriangles: number;
    declaredInstanceCount: number;
    declaredScatterDrawCalls: number;
    declaredScatterTriangles: number;
  };
  units: Array<{
    id: string;
    kind: UnitKind;
    resident: boolean;
    loaded: boolean;
    requestedLod: LodLevel | null;
    loadedLod: LodLevel | null;
    loadedFile: string | null;
    distance: number;
    triangles: number;
    meshCount: number;
    estimatedDrawCalls: number;
    instanceCount: number;
    scatterDrawCalls: number;
    scatterTriangles: number;
    declaredInstances: { count: number; scatterDrawCalls: number; scatterTriangles: number } | null;
    textureCount: number;
    estimatedTextureBytes: number;
    error: string | null;
  }>;
  transitions: TransitionRecord[];
  pending: number;
}

interface MeasureApi {
  getState: () => MeasureState;
  setView: (viewId: string) => Promise<MeasureState>;
  sampleFrames: (durationMs: number) => Promise<FrameSample>;
}

declare global {
  interface Window {
    __gvgMeasure?: MeasureApi;
  }
}

function round(value: number, digits = 2): number {
  if (!Number.isFinite(value)) return value;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function collectTextures(root: Object3D): Texture[] {
  const seen = new Set<Texture>();
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const materials: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (!material) continue;
      for (const value of Object.values(material as unknown as Record<string, unknown>)) {
        if (value && typeof value === 'object' && (value as Texture).isTexture) {
          seen.add(value as Texture);
        }
      }
    }
  });
  return [...seen];
}

function estimateTextureTotal(textures: Texture[]): number {
  let bytes = 0;
  for (const texture of textures) {
    const image = texture.image as { width?: number; height?: number } | undefined;
    const width = typeof image?.width === 'number' ? image.width : 0;
    const height = typeof image?.height === 'number' ? image.height : 0;
    bytes += estimateTextureBytes(width, height);
  }
  return bytes;
}

function collectStats(root: Object3D): {
  triangles: number;
  meshCount: number;
  estimatedDrawCalls: number;
  instanceCount: number;
  scatterDrawCalls: number;
  scatterTriangles: number;
} {
  let triangles = 0;
  let meshCount = 0;
  let estimatedDrawCalls = 0;
  let instanceCount = 0;
  let scatterDrawCalls = 0;
  let scatterTriangles = 0;
  root.traverse((object) => {
    const mesh = object as Mesh & { isInstancedMesh?: boolean; count?: number };
    if (!mesh.isMesh) return;
    meshCount += 1;
    const geometry = mesh.geometry as BufferGeometry;
    const index = geometry.getIndex();
    const position = geometry.getAttribute('position');
    const base = index && index.count > 0 ? index.count / 3 : position && position.count > 0 ? position.count / 3 : 0;
    const instances = mesh.isInstancedMesh && typeof mesh.count === 'number' ? mesh.count : 1;
    const materialCount = Array.isArray(mesh.material) ? mesh.material.length : 1;
    const drawCalls = Math.max(1, materialCount);
    const meshTriangles = Math.round(base) * instances;
    triangles += meshTriangles;
    estimatedDrawCalls += drawCalls;
    let scatterNamed = /scatter/i.test(mesh.name ?? '');
    let parent = mesh.parent;
    while (!scatterNamed && parent) {
      if (/scatter/i.test(parent.name ?? '')) scatterNamed = true;
      parent = parent.parent;
    }
    const contribution = placementMeshContribution({
      isInstancedMesh: Boolean(mesh.isInstancedMesh),
      count: instances,
      drawCalls,
      triangles: meshTriangles,
      scatterNamed,
    });
    instanceCount += contribution.instanceCount;
    scatterDrawCalls += contribution.scatterDrawCalls;
    scatterTriangles += contribution.scatterTriangles;
  });
  return { triangles, meshCount, estimatedDrawCalls, instanceCount, scatterDrawCalls, scatterTriangles };
}

function disposeRoot(root: Object3D): void {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const list: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) {
      if (material) materials.add(material);
    }
  });
  const textures = new Set<Texture>(collectTextures(root));
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}

export function mountMeasurePreview(container: HTMLElement): () => void {
  const { manifestUrl } = parseMeasureRequest(window.location.search);
  container.innerHTML = `
    <section class="measure-root" data-component="measure-preview">
      <div class="measure-canvas" data-role="canvas"></div>
      <aside class="measure-panel">
        <h1>三维资产测量场景</h1>
        <p class="measure-status" data-role="status" role="status">正在准备测量场景</p>
        <dl class="measure-metrics">
          <div><dt>当前视图</dt><dd data-role="view">-</dd></div>
          <div><dt>已加载单元</dt><dd data-role="loaded">-</dd></div>
          <div><dt>三角面</dt><dd data-role="triangles">-</dd></div>
          <div><dt>Draw call</dt><dd data-role="calls">-</dd></div>
          <div><dt>纹理 / 估算</dt><dd data-role="textures">-</dd></div>
          <div><dt>最近采样</dt><dd data-role="fps">-</dd></div>
        </dl>
        <p class="measure-note">本入口仅用于开发测量，不代表最终场景或正式内容。</p>
      </aside>
    </section>
  `;
  const statusElement = container.querySelector<HTMLElement>('[data-role="status"]');
  const canvasHost = container.querySelector<HTMLElement>('[data-role="canvas"]');
  if (!statusElement || !canvasHost) {
    throw new Error('The measurement preview shell is incomplete.');
  }
  const statusNode: HTMLElement = statusElement;

  let status: 'no-manifest' | 'loading-manifest' | 'ready' | 'error' = 'loading-manifest';
  let statusMessage = '';
  let manifest: MeasureManifest | null = null;
  let activeViewId: string | null = null;
  let pending = 0;
  let disposed = false;
  let animationHandle = 0;
  let lastSample: FrameSample | null = null;
  const units: UnitState[] = [];
  const transitions: TransitionRecord[] = [];

  function setStatus(next: typeof status, message: string): void {
    status = next;
    statusMessage = message;
    statusNode.textContent = message;
    statusNode.dataset.status = next;
  }

  if (!manifestUrl) {
    setStatus('no-manifest', '缺少 manifest 查询参数：使用 ?preview=measure&manifest=<测量清单地址>。');
    return () => undefined;
  }
  const manifestRequestUrl: string = manifestUrl;

  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.domElement.classList.add('measure-viewport');
  canvasHost.appendChild(renderer.domElement);

  const scene = new Scene();
  const surfaceColor = getComputedStyle(document.documentElement).getPropertyValue('--surface-canvas').trim();
  scene.background = new Color(surfaceColor || 'black');
  const camera = new PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 5000);
  camera.position.set(0, 20, 80);
  camera.lookAt(0, 0, 0);
  scene.add(new AmbientLight(0xffffff, 1.6));
  const keyLight = new DirectionalLight(0xfff2dc, 2.2);
  keyLight.position.set(60, 120, 40);
  scene.add(keyLight);

  const loader = new GLTFLoader();

  const resolveAssetUrl = (file: string): string => new URL(file, new URL(manifestRequestUrl, window.location.href)).href;

  function applyView(view: MeasureView): void {
    camera.position.set(view.position[0], view.position[1], view.position[2]);
    camera.lookAt(view.target[0], view.target[1], view.target[2]);
    camera.updateMatrixWorld();
    activeViewId = view.id;
  }

  function unloadUnit(state: UnitState): void {
    if (state.root) {
      scene.remove(state.root);
      disposeRoot(state.root);
      state.root = null;
    }
    if (state.loadedLod !== null) {
      transitions.push({
        sequence: transitions.length + 1,
        unitId: state.spec.id,
        from: state.loadedLod,
        to: null,
        distance: state.lastDistance,
      });
    }
    state.resident = false;
    state.loaded = false;
    state.loadingFile = null;
    state.loadedLod = null;
    state.loadedFile = null;
    state.triangles = 0;
    state.meshCount = 0;
    state.estimatedDrawCalls = 0;
    state.instanceCount = 0;
    state.scatterDrawCalls = 0;
    state.scatterTriangles = 0;
    state.textureCount = 0;
    state.textureBytes = 0;
  }

  async function loadUnit(state: UnitState, file: string, lod: LodLevel, distance: number): Promise<void> {
    state.loadingFile = file;
    pending += 1;
    try {
      const gltf = await loader.loadAsync(resolveAssetUrl(file));
      if (disposed || state.loadingFile !== file || !state.resident) {
        disposeRoot(gltf.scene);
        return;
      }
      const previousRoot = state.root;
      const previousLod = state.loadedLod;
      const textures = collectTextures(gltf.scene);
      const stats = collectStats(gltf.scene);
      scene.add(gltf.scene);
      if (previousRoot) {
        scene.remove(previousRoot);
        disposeRoot(previousRoot);
      }
      state.root = gltf.scene;
      state.loaded = true;
      state.loadedLod = lod;
      state.loadedFile = file;
      state.triangles = stats.triangles;
      state.meshCount = stats.meshCount;
      state.estimatedDrawCalls = stats.estimatedDrawCalls;
      state.instanceCount = stats.instanceCount;
      state.scatterDrawCalls = stats.scatterDrawCalls;
      state.scatterTriangles = stats.scatterTriangles;
      state.textureCount = textures.length;
      state.textureBytes = estimateTextureTotal(textures);
      state.error = null;
      state.loadingFile = null;
      if (previousLod !== lod) {
        transitions.push({
          sequence: transitions.length + 1,
          unitId: state.spec.id,
          from: previousLod,
          to: lod,
          distance,
        });
      }
    } catch (error) {
      state.loadingFile = null;
      state.failedFiles.add(file);
      state.error = error instanceof Error ? error.message : String(error);
    } finally {
      pending -= 1;
    }
  }

  function updateStreaming(): void {
    if (!manifest) return;
    for (const state of units) {
      if (!manifest) return;
      const distance = distanceToBounds(state.spec.bounds, camera.position.x, camera.position.z);
      state.lastDistance = distance;
      const next = residencyForDistance(state.spec, distance, state.resident) as ResidencyResult;
      if (!next.loaded) {
        if (state.resident || state.loaded || state.root) unloadUnit(state);
        else state.requestedLod = null;
        continue;
      }
      state.resident = true;
      const wantedLod = next.lod ?? 'lod0';
      state.requestedLod = wantedLod;
      const resolved = resolveLodFile(state.spec, wantedLod) as ResolvedFile | null;
      if (!resolved) {
        state.error = `No lod file for ${wantedLod}.`;
        continue;
      }
      if (state.loaded && state.loadedLod === resolved.lod && state.loadedFile === resolved.file) continue;
      if (state.loadingFile === resolved.file || state.failedFiles.has(resolved.file)) continue;
      void loadUnit(state, resolved.file, resolved.lod, distance);
    }
  }

  function renderFrame(): void {
    if (disposed) return;
    updateStreaming();
    renderer.render(scene, camera);
  }

  function getState(): MeasureState {
    renderFrame();
    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuRenderer = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    const gpuVendor = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL)) : String(gl.getParameter(gl.VENDOR));
    const info = renderer.info;
    const loadedUnits = units.filter((unit) => unit.loaded);
    const estimatedTextureBytes = loadedUnits.reduce((sum, unit) => sum + unit.textureBytes, 0);
    return {
      status,
      message: statusMessage,
      manifestUrl: manifestRequestUrl,
      view: activeViewId,
      views: manifest?.views.map((view) => view.id) ?? [],
      manifest: manifest
        ? {
            baseVersion: manifest.baseVersion,
            sourceRevision: manifest.sourceRevision,
            unitCount: manifest.units.length,
            viewCount: manifest.views.length,
          }
        : null,
      camera: { position: [round(camera.position.x), round(camera.position.y), round(camera.position.z)] },
      renderer: {
        vendor: gpuVendor,
        renderer: gpuRenderer,
        webglVersion: String(gl.getParameter(gl.VERSION)),
      },
      metrics: {
        triangles: info.render.triangles,
        drawCalls: info.render.calls,
        texturesInMemory: info.memory.textures,
        geometriesInMemory: info.memory.geometries,
        loadedTextureCount: loadedUnits.reduce((sum, unit) => sum + unit.textureCount, 0),
        estimatedTextureBytes,
        estimatedTextureMiB: round(estimatedTextureBytes / (1024 * 1024), 3),
        loadedUnitCount: loadedUnits.length,
        residentUnitCount: units.filter((unit) => unit.resident).length,
        estimatedDrawCalls: loadedUnits.reduce((sum, unit) => sum + unit.estimatedDrawCalls, 0),
        instanceCount: loadedUnits.reduce((sum, unit) => sum + unit.instanceCount, 0),
        scatterDrawCalls: loadedUnits.reduce((sum, unit) => sum + unit.scatterDrawCalls, 0),
        scatterTriangles: loadedUnits.reduce((sum, unit) => sum + unit.scatterTriangles, 0),
        declaredInstanceCount: loadedUnits.reduce((sum, unit) => sum + (unit.spec.instances?.count ?? 0), 0),
        declaredScatterDrawCalls: loadedUnits.reduce((sum, unit) => sum + (unit.spec.instances?.scatterDrawCalls ?? 0), 0),
        declaredScatterTriangles: loadedUnits.reduce((sum, unit) => sum + (unit.spec.instances?.scatterTriangles ?? 0), 0),
      },
      units: units.map((state) => ({
        id: state.spec.id,
        kind: state.spec.kind,
        resident: state.resident,
        loaded: state.loaded,
        requestedLod: state.requestedLod,
        loadedLod: state.loadedLod,
        loadedFile: state.loadedFile,
        distance: round(state.lastDistance, 3),
        triangles: state.triangles,
        meshCount: state.meshCount,
        estimatedDrawCalls: state.estimatedDrawCalls,
        instanceCount: state.instanceCount,
        scatterDrawCalls: state.scatterDrawCalls,
        scatterTriangles: state.scatterTriangles,
        declaredInstances: state.spec.instances ?? null,
        textureCount: state.textureCount,
        estimatedTextureBytes: state.textureBytes,
        error: state.error,
      })),
      transitions: transitions.map((entry) => ({ ...entry, distance: round(entry.distance, 3) })),
      pending,
    };
  }

  function refreshPanel(): void {
    const state = getState();
    const viewElement = container.querySelector<HTMLElement>('[data-role="view"]');
    const loadedElement = container.querySelector<HTMLElement>('[data-role="loaded"]');
    const trianglesElement = container.querySelector<HTMLElement>('[data-role="triangles"]');
    const callsElement = container.querySelector<HTMLElement>('[data-role="calls"]');
    const texturesElement = container.querySelector<HTMLElement>('[data-role="textures"]');
    const fpsElement = container.querySelector<HTMLElement>('[data-role="fps"]');
    if (viewElement) viewElement.textContent = state.view ?? '-';
    if (loadedElement) loadedElement.textContent = `${state.metrics.loadedUnitCount} / ${state.units.length}`;
    if (trianglesElement) trianglesElement.textContent = String(state.metrics.triangles);
    if (callsElement) callsElement.textContent = String(state.metrics.drawCalls);
    if (texturesElement) {
      texturesElement.textContent = `${state.metrics.texturesInMemory} / ${state.metrics.estimatedTextureMiB} MiB`;
    }
    if (fpsElement) fpsElement.textContent = lastSample ? `${round(lastSample.avgFps, 1)} FPS` : '-';
  }

  async function waitForIdle(): Promise<void> {
    const deadline = performance.now() + 30000;
    for (;;) {
      updateStreaming();
      if (pending === 0) {
        renderFrame();
        return;
      }
      if (performance.now() > deadline) {
        throw new Error('Timed out waiting for glb loads to finish.');
      }
      await new Promise<void>((resolve) => setTimeout(resolve, 10));
    }
  }

  async function setView(viewId: string): Promise<MeasureState> {
    if (!manifest) throw new Error('The measurement manifest is not ready.');
    const view = manifest.views.find((entry) => entry.id === viewId);
    if (!view) throw new Error(`Unknown measurement view ${viewId}.`);
    applyView(view);
    updateStreaming();
    await waitForIdle();
    refreshPanel();
    return getState();
  }

  async function sampleFrames(durationMs: number): Promise<FrameSample> {
    const durations: number[] = [];
    const startedAt = performance.now();
    await new Promise<void>((resolve) => {
      let previous = performance.now();
      const tick = (now: number): void => {
        durations.push(now - previous);
        previous = now;
        if (now - startedAt >= durationMs) {
          resolve();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame((now) => {
        previous = now;
        requestAnimationFrame(tick);
      });
    });
    const sorted = [...durations].sort((left, right) => left - right);
    const total = durations.reduce((sum, value) => sum + value, 0);
    const avgMs = durations.length > 0 ? total / durations.length : 0;
    const p95Ms = sorted.length > 0 ? sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] : 0;
    const maxMs = sorted.length > 0 ? sorted[sorted.length - 1] : 0;
    lastSample = {
      frames: durations.length,
      durationMs: round(performance.now() - startedAt, 1),
      avgFps: avgMs > 0 ? round(1000 / avgMs, 2) : 0,
      avgMs: round(avgMs, 3),
      p95Ms: round(p95Ms, 3),
      maxMs: round(maxMs, 3),
    };
    refreshPanel();
    return lastSample;
  }

  function onResize(): void {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', onResize);

  function loop(): void {
    if (disposed) return;
    renderFrame();
    animationHandle = requestAnimationFrame(loop);
  }

  const api: MeasureApi = { getState, setView, sampleFrames };
  window.__gvgMeasure = api;

  async function boot(): Promise<void> {
    setStatus('loading-manifest', `正在读取测量清单：${manifestRequestUrl}`);
    try {
      const response = await fetch(manifestRequestUrl, { cache: 'no-store' });
      if (!response.ok) throw new Error(`清单请求失败：HTTP ${response.status}`);
      const json: unknown = await response.json();
      manifest = parseMeasureManifest(json) as unknown as MeasureManifest;
      for (const spec of manifest.units) {
        units.push({
          spec,
          resident: false,
          loaded: false,
          requestedLod: null,
          loadedLod: null,
          loadedFile: null,
          loadingFile: null,
          failedFiles: new Set<string>(),
          root: null,
          triangles: 0,
          meshCount: 0,
          estimatedDrawCalls: 0,
          instanceCount: 0,
          scatterDrawCalls: 0,
          scatterTriangles: 0,
          textureCount: 0,
          textureBytes: 0,
          lastDistance: 0,
          error: null,
        });
      }
      applyView(manifest.views[0]);
      updateStreaming();
      await waitForIdle();
      setStatus('ready', `测量清单已就绪：${manifest.units.length} 个单元，${manifest.views.length} 个视图。`);
      refreshPanel();
      loop();
    } catch (error) {
      setStatus('error', `测量清单不可用：${error instanceof Error ? error.message : String(error)}`);
      renderFrame();
    }
  }
  void boot();

  return () => {
    disposed = true;
    cancelAnimationFrame(animationHandle);
    window.removeEventListener('resize', onResize);
    if (window.__gvgMeasure === api) delete window.__gvgMeasure;
    for (const state of units) {
      if (state.root) {
        scene.remove(state.root);
        disposeRoot(state.root);
        state.root = null;
      }
    }
    renderer.dispose();
    renderer.domElement.remove();
    container.replaceChildren();
  };
}
