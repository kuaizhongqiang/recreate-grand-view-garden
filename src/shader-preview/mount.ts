import { PerspectiveCamera, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { icon, type IconName } from '../ui/icons';
import {
  MOOD_PALETTES,
  MOOD_PRESETS,
  clonePalette,
  mixPalette,
  type MoodId,
  type Palette,
} from './palette';
import { createInkPostPass } from './ink-pass';
import { createCelShadow } from './cel-shadow';
import {
  SHADER_CONTROL_DEFINITIONS,
  SHADER_DEFAULT_SETTINGS,
  clampShaderSetting,
} from './settings.js';
import { createShaderWorld, type ShaderSettings } from './world';
import './preview.css';

type CameraId = 'overview' | 'water' | 'pavilion' | 'bamboo';
type RangeControl = keyof ShaderSettings;

interface CameraPreset {
  id: CameraId;
  label: string;
  icon: IconName;
  position: readonly [number, number, number];
  target: readonly [number, number, number];
}

const CAMERA_PRESETS: readonly CameraPreset[] = [
  { id: 'overview', label: '全景', icon: 'Mountain', position: [17.5, 8.0, 26.5], target: [-2.2, 2.9, -7.4] },
  { id: 'water', label: '近水', icon: 'Droplets', position: [10.5, 3.4, 12.6], target: [-1.0, 1.6, -8.4] },
  { id: 'pavilion', label: '水榭', icon: 'Landmark', position: [6.4, 5.2, 2.6], target: [-0.9, 4.2, -11.4] },
  { id: 'bamboo', label: '竹林', icon: 'Trees', position: [-3.0, 3.8, 8.0], target: [-14.0, 4.0, 0.2] },
];

const MOOD_ICONS: Record<MoodId, IconName> = {
  plain: 'Feather',
  dense: 'Cloud',
  cinnabar: 'Sunset',
};

const DEFAULT_SETTINGS: ShaderSettings = { ...SHADER_DEFAULT_SETTINGS };
const MOOD_TRANSITION_SECONDS = 0.85;
const CAMERA_TRANSITION_SECONDS = 0.95;

const RANGE_ICONS: Record<RangeControl, IconName> = {
  wind: 'Wind',
  waves: 'Waves',
  clouds: 'Cloud',
  shadowStrength: 'Sun',
  lineWeight: 'Feather',
  paperGrain: 'Layers',
};
const RANGE_DEFINITIONS = SHADER_CONTROL_DEFINITIONS.map((definition) => ({
  ...definition,
  icon: RANGE_ICONS[definition.key],
}));

interface CameraMove {
  fromPosition: Vector3;
  toPosition: Vector3;
  fromTarget: Vector3;
  toTarget: Vector3;
  elapsed: number;
  duration: number;
}

function previewMarkup(): string {
  const moodButtons = MOOD_PRESETS.map((preset) => `
    <button class="sp-choice${preset.id === 'plain' ? ' is-active' : ''}" type="button" data-sp-mood="${preset.id}" aria-pressed="${preset.id === 'plain'}">
      ${icon(MOOD_ICONS[preset.id], 16)}
      <span>${preset.label}</span>
    </button>`).join('');
  const cameraButtons = CAMERA_PRESETS.map((preset) => `
    <button class="sp-choice${preset.id === 'overview' ? ' is-active' : ''}" type="button" data-sp-camera="${preset.id}" aria-pressed="${preset.id === 'overview'}">
      ${icon(preset.icon, 15)}
      <span>${preset.label}</span>
    </button>`).join('');
  const sliders = RANGE_DEFINITIONS.map((definition) => `
    <label class="sp-range">
      <span class="sp-range__top">
        <span class="sp-range__label">${icon(definition.icon, 14)}<span>${definition.label}</span></span>
        <output data-sp-output="${definition.key}">${DEFAULT_SETTINGS[definition.key].toFixed(2)}</output>
      </span>
      <input type="range" min="${definition.min}" max="${definition.max}" step="${definition.step}" value="${DEFAULT_SETTINGS[definition.key]}" data-sp-control="${definition.key}" />
    </label>`).join('');
  return `<div class="shader-preview" data-component="shaderPreview">
    <div class="shader-stage" data-shader-stage></div>
    <div class="shader-veil" aria-hidden="true"></div>
    <header class="shader-header">
      <div class="shader-brand">
        <span class="shader-brand__seal" aria-hidden="true">观</span>
        <div>
          <p class="shader-brand__eyebrow">三渲二 · 水墨点染</p>
          <h1 class="shader-brand__title">Shader 预览</h1>
        </div>
      </div>
      <a class="shader-back" href="./">${icon('ArrowLeft', 16)}<span>返回界面原型</span></a>
    </header>
    <div class="shader-intro">
      <p class="shader-intro__kicker">小场景 · 02</p>
      <p class="shader-intro__copy">三渲二为骨，水墨为韵。<br />分阶明暗、柔和投影，色块晕染，纸纹点染。</p>
    </div>
    <aside class="shader-panel" data-shader-panel aria-label="三渲二预览调试面板">
      <header class="shader-panel__head">
        <div>
          <p class="shader-panel__kicker">${icon('SlidersHorizontal', 14)}<span>实时调试</span></p>
          <h2 class="shader-panel__title">渲染参数</h2>
        </div>
        <button class="shader-icon-button" type="button" data-sp-action="collapse-panel" aria-label="收起参数面板" title="收起参数面板">${icon('PanelRightClose', 17)}</button>
      </header>
      <div class="shader-panel__body">
        <section class="sp-group" aria-labelledby="sp-mood-title">
          <div class="sp-group__head"><h3 id="sp-mood-title">墨调</h3><span data-sp-mood-readout>清墨</span></div>
          <div class="sp-choice-row sp-choice-row--three" role="group" aria-label="选择墨调">${moodButtons}</div>
        </section>
        <section class="sp-group" aria-labelledby="sp-camera-title">
          <div class="sp-group__head"><h3 id="sp-camera-title">镜头视角</h3><span>${icon('Camera', 14)}<span>可拖动</span></span></div>
          <div class="sp-choice-grid" role="group" aria-label="选择镜头视角">${cameraButtons}</div>
        </section>
        <section class="sp-group" aria-labelledby="sp-controls-title">
          <div class="sp-group__head"><h3 id="sp-controls-title">光影与风物</h3><span>实时生效</span></div>
          <div class="sp-ranges">${sliders}</div>
        </section>
        <div class="sp-actions">
          <label class="sp-switch">
            <input type="checkbox" data-sp-autorotate />
            <span class="sp-switch__track" aria-hidden="true"><span></span></span>
            <span class="sp-switch__label">自动环绕</span>
          </label>
          <button class="sp-reset" type="button" data-sp-action="reset">${icon('RotateCcw', 14)}<span>重置</span></button>
        </div>
      </div>
      <footer class="shader-panel__stats" aria-label="渲染统计">
        <span><b data-sp-stat="fps">--</b><small>FPS</small></span>
        <span><b data-sp-stat="calls">--</b><small>绘制调用</small></span>
        <span><b data-sp-stat="triangles">--</b><small>三角面</small></span>
      </footer>
    </aside>
    <button class="shader-panel-open" type="button" data-sp-action="open-panel" hidden>${icon('SlidersHorizontal', 16)}<span>渲染参数</span></button>
    <div class="shader-caption"><span class="shader-caption__dot" aria-hidden="true"></span><span data-sp-caption>清墨 · 全景</span></div>
    <div class="shader-hint" aria-hidden="true">拖动旋转 · 滚轮缩放 · 右键平移</div>
    <div class="shader-error" data-sp-error role="alert" hidden>当前浏览器无法初始化 WebGL。请启用硬件加速，或换用支持 WebGL 2 的桌面浏览器。</div>
  </div>`;
}

function formatTriangles(value: number): string {
  if (value >= 10000) return `${(value / 1000).toFixed(0)}k`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return String(value);
}

export function mountShaderPreview(root: HTMLElement): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  const previousTheme = document.documentElement.dataset.theme;
  const previousTitle = document.title;
  document.documentElement.dataset.theme = 'dark';
  document.title = 'Shader 预览 · 大观园';
  root.innerHTML = previewMarkup();

  const query = <T extends Element>(selector: string): T => {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error(`Shader preview element is missing: ${selector}`);
    return element;
  };

  const stage = query<HTMLElement>('[data-shader-stage]');
  const panel = query<HTMLElement>('[data-shader-panel]');
  const openPanelButton = query<HTMLButtonElement>('[data-sp-action="open-panel"]');
  const collapsePanelButton = query<HTMLButtonElement>('[data-sp-action="collapse-panel"]');
  const errorMessage = query<HTMLElement>('[data-sp-error]');
  const moodReadout = query<HTMLElement>('[data-sp-mood-readout]');
  const caption = query<HTMLElement>('[data-sp-caption]');
  const autoRotateInput = query<HTMLInputElement>('[data-sp-autorotate]');
  const stats = {
    fps: query<HTMLElement>('[data-sp-stat="fps"]'),
    calls: query<HTMLElement>('[data-sp-stat="calls"]'),
    triangles: query<HTMLElement>('[data-sp-stat="triangles"]'),
  };

  const restoreDocument = (): void => {
    if (previousTheme === undefined) delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = previousTheme;
    document.title = previousTitle;
  };

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    errorMessage.hidden = false;
    return () => {
      controller.abort();
      root.replaceChildren();
      restoreDocument();
    };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.domElement.setAttribute('aria-label', '三渲二场景：分阶光影、水榭、荷塘与竹林');
  stage.append(renderer.domElement);

  let moodId: MoodId = 'plain';
  let cameraId: CameraId = 'overview';
  const settings: ShaderSettings = { ...DEFAULT_SETTINGS };
  const palette: Palette = clonePalette(MOOD_PALETTES[moodId]);
  let paletteFrom = clonePalette(palette);
  let paletteTo = MOOD_PALETTES[moodId];
  let paletteProgress = 1;

  const shadow = createCelShadow();
  const world = createShaderWorld(palette, shadow);
  const camera = world.camera as PerspectiveCamera;
  const inkPass = createInkPostPass(renderer, {
    ink: palette.colors.inkLine,
    paper: palette.colors.paper,
  });
  inkPass.setSettings(settings);

  const controls = new OrbitControls(camera, renderer.domElement);
  const overview = CAMERA_PRESETS[0];
  if (overview) {
    controls.target.set(...overview.target);
    camera.position.set(...overview.position);
    camera.lookAt(controls.target);
  }
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.75;
  controls.panSpeed = 0.65;
  controls.minDistance = 7;
  controls.maxDistance = 46;
  controls.minPolarAngle = 0.18;
  controls.maxPolarAngle = 1.47;
  controls.autoRotateSpeed = 0.55;
  controls.update();

  let cameraMove: CameraMove | null = null;
  const moodButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-sp-mood]')];
  const cameraButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-sp-camera]')];
  const rangeInputs = [...root.querySelectorAll<HTMLInputElement>('[data-sp-control]')];

  const updateRangeFill = (input: HTMLInputElement): void => {
    const min = Number(input.min);
    const max = Number(input.max);
    const percent = max > min ? ((Number(input.value) - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--sp-fill', `${Math.round(percent)}%`);
  };

  const updateCaption = (): void => {
    const mood = MOOD_PRESETS.find((preset) => preset.id === moodId);
    const cameraPreset = CAMERA_PRESETS.find((preset) => preset.id === cameraId);
    const moodLabel = mood?.label ?? moodId;
    const cameraLabel = cameraPreset?.label ?? cameraId;
    moodReadout.textContent = moodLabel;
    caption.textContent = `${moodLabel} · ${cameraLabel}`;
  };

  const setMood = (nextId: MoodId): void => {
    if (nextId === moodId && paletteProgress >= 1) return;
    moodId = nextId;
    paletteFrom = clonePalette(palette);
    paletteTo = MOOD_PALETTES[nextId];
    paletteProgress = 0;
    for (const button of moodButtons) {
      const active = button.dataset.spMood === nextId;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    updateCaption();
  };

  const moveCamera = (nextId: CameraId): void => {
    const preset = CAMERA_PRESETS.find((entry) => entry.id === nextId);
    if (!preset) return;
    cameraId = nextId;
    cameraMove = {
      fromPosition: camera.position.clone(),
      toPosition: new Vector3(...preset.position),
      fromTarget: controls.target.clone(),
      toTarget: new Vector3(...preset.target),
      elapsed: 0,
      duration: CAMERA_TRANSITION_SECONDS,
    };
    controls.enabled = false;
    for (const button of cameraButtons) {
      const active = button.dataset.spCamera === nextId;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    updateCaption();
  };

  const applySliderValue = (key: RangeControl, value: number): void => {
    const definition = RANGE_DEFINITIONS.find((entry) => entry.key === key);
    if (!definition) return;
    const safeValue = clampShaderSetting(key, value) ?? definition.defaultValue;
    settings[key] = safeValue;
    const output = root.querySelector<HTMLOutputElement>(`[data-sp-output="${key}"]`);
    if (output) output.textContent = safeValue.toFixed(2);
    const input = root.querySelector<HTMLInputElement>(`[data-sp-control="${key}"]`);
    if (input) {
      input.value = String(safeValue);
      updateRangeFill(input);
    }
    inkPass.setSettings(settings);
  };

  for (const input of rangeInputs) updateRangeFill(input);

  const resetPreview = (): void => {
    setMood('plain');
    for (const definition of RANGE_DEFINITIONS) applySliderValue(definition.key, DEFAULT_SETTINGS[definition.key]);
    controls.autoRotate = false;
    autoRotateInput.checked = false;
    moveCamera('overview');
  };

  root.addEventListener(
    'click',
    (event) => {
      const target = event.target instanceof Element
        ? event.target.closest<HTMLElement>('[data-sp-action], [data-sp-mood], [data-sp-camera]')
        : null;
      if (!target || !root.contains(target)) return;
      const action = target.dataset.spAction;
      if (action === 'collapse-panel') {
        panel.hidden = true;
        openPanelButton.hidden = false;
        openPanelButton.focus({ preventScroll: true });
        return;
      }
      if (action === 'open-panel') {
        panel.hidden = false;
        openPanelButton.hidden = true;
        collapsePanelButton.focus({ preventScroll: true });
        return;
      }
      if (action === 'reset') {
        resetPreview();
        return;
      }
      if (target.dataset.spMood) setMood(target.dataset.spMood as MoodId);
      else if (target.dataset.spCamera) moveCamera(target.dataset.spCamera as CameraId);
    },
    { signal },
  );

  root.addEventListener(
    'input',
    (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || !input.dataset.spControl) return;
      applySliderValue(input.dataset.spControl as RangeControl, Number(input.value));
    },
    { signal },
  );

  root.addEventListener(
    'change',
    (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input !== autoRotateInput) return;
      controls.autoRotate = input.checked;
    },
    { signal },
  );

  renderer.domElement.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      errorMessage.textContent = 'WebGL 上下文已丢失，请刷新页面后重新进入。';
      errorMessage.hidden = false;
    },
    { signal },
  );

  const resize = (): void => {
    const rect = stage.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(Math.floor(rect.width), Math.floor(rect.height), false);
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
    inkPass.setSize(rect.width, rect.height, renderer.getPixelRatio());
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);
  resize();

  let animationFrame = 0;
  let lastTime = performance.now();
  let elapsed = 0;
  let frameCount = 0;
  let statsStarted = lastTime;
  renderer.info.autoReset = false;

  const tick = (now: number): void => {
    animationFrame = requestAnimationFrame(tick);
    const rawDelta = Math.min(0.25, Math.max(0.001, (now - lastTime) / 1000));
    const delta = Math.min(0.05, rawDelta);
    lastTime = now;
    elapsed += delta;

    if (paletteProgress < 1) {
      paletteProgress = Math.min(1, paletteProgress + rawDelta / MOOD_TRANSITION_SECONDS);
      const eased = paletteProgress * paletteProgress * (3 - 2 * paletteProgress);
      mixPalette(palette, paletteFrom, paletteTo, eased);
    }

    if (cameraMove) {
      cameraMove.elapsed += rawDelta;
      const progress = Math.min(1, cameraMove.elapsed / cameraMove.duration);
      const eased = progress * progress * (3 - 2 * progress);
      camera.position.lerpVectors(cameraMove.fromPosition, cameraMove.toPosition, eased);
      controls.target.lerpVectors(cameraMove.fromTarget, cameraMove.toTarget, eased);
      camera.lookAt(controls.target);
      if (progress >= 1) {
        cameraMove = null;
        controls.enabled = true;
        controls.update();
      }
    } else if (controls.enabled) {
      controls.update(delta);
    }

    world.update(elapsed, settings);
    shadow.render(renderer, world.scene);
    inkPass.render(world.scene, camera);

    frameCount += 1;
    const statsElapsed = now - statsStarted;
    if (statsElapsed >= 500) {
      stats.fps.textContent = String(Math.round((frameCount * 1000) / statsElapsed));
      stats.calls.textContent = String(renderer.info.render.calls);
      stats.triangles.textContent = formatTriangles(renderer.info.render.triangles);
      frameCount = 0;
      statsStarted = now;
    }
  };
  animationFrame = requestAnimationFrame(tick);

  return () => {
    controller.abort();
    cancelAnimationFrame(animationFrame);
    resizeObserver.disconnect();
    controls.dispose();
    inkPass.dispose();
    shadow.dispose();
    world.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
    root.replaceChildren();
    restoreDocument();
  };
}
