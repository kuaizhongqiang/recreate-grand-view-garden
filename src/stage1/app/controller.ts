import {
  AmbientLight,
  Color,
  DirectionalLight,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three';
import type {
  InteractionDefinition,
  SceneAnchor,
  SceneRecord,
  ValidationError,
  WorldManifest,
} from '../content/types';
import { ContentLoadError, ContentPackageLoader } from '../content/loader';
import { buildBlockoutScene, type BuiltScene } from '../world/blockout';
import {
  DEFAULT_MOVEMENT_CONFIG,
  isPositionValid,
  stepMovement,
  type CollisionGeometry,
  type PlayerPose,
} from '../world/collision';
import {
  evaluateInteractions,
  findTriggeredDoor,
  resolveInteractionAction,
  selectInteractionFocus,
  type InteractionCandidate,
} from '../world/interaction';
import {
  CONTROL_GUIDE,
  FirstPersonInput,
  InputContextManager,
  clampPitch,
} from '../input/input';
import {
  MOUSE_SENSITIVITY_MAX,
  MOUSE_SENSITIVITY_MIN,
  MOUSE_SENSITIVITY_STEP,
  createSettingsStore,
  type SettingsStore,
} from '../settings/settings';
import {
  renderFocusPrompt,
  renderStage1Chrome,
  type ErrorView,
  type ModalView,
  type Stage1ViewModel,
  type WorldView,
} from '../ui/view';

type Phase = 'loading' | 'start' | 'error' | 'roaming';
type ErrorContext = 'boot' | 'enter' | 'travel';

interface LoadingView {
  title: string;
  message: string;
  hint?: string;
}

interface ActiveModalBase {
  inputId: string;
  openerAction: string | null;
  openerId: string | null;
  openerInteractionId: string | null;
}

type ModalPayload =
    | { kind: 'info'; info: { title: string; body: string } }
    | {
        kind: 'dialogue';
        dialogue: { lines: string[]; speakerName: string };
        lineIndex: number;
      }
    | { kind: 'pause' }
    | { kind: 'help' }
    | { kind: 'settings' };

type ActiveModal = ActiveModalBase & ModalPayload;

interface ErrorState {
  context: ErrorContext;
  view: ErrorView;
}

interface PendingTravel {
  sceneId: string;
  anchorId: string;
}

interface FrameMetrics {
  count: number;
  lastMs: number;
  avgMs: number;
  p95Ms: number;
  maxMs: number;
  over33: number;
}

const TEST_LABEL = '功能验证环境 · 非正式内容';
const LOADING_DELAY_MS = 140;
const FOCUS_INTERVAL_MS = 90;
const FOCUS_SAMPLE_LIMIT = 900;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function toErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return '发生了未识别的错误。';
}

function validationDetails(errors: ValidationError[]): string[] {
  return errors.map((item) => {
    const scope = [item.file, item.recordId, item.field].filter(Boolean).join(' · ');
    return (scope ? scope + ': ' : '') + item.message;
  });
}

function errorDetails(error: unknown): string[] {
  if (error instanceof ContentLoadError) {
    if (error.errors && error.errors.length > 0) return validationDetails(error.errors);
    return [error.file + ': ' + error.message];
  }
  if (error instanceof Error && error.name && error.name !== 'Error') {
    return [error.name + ': ' + error.message];
  }
  return [];
}

function createInitialViewModel(): Stage1ViewModel {
  return {
    screen: 'loading',
    loading: { title: '正在准备大观园', message: '正在初始化渲染器与功能验证环境。' },
    error: null,
    world: null,
    modal: null,
    notice: null,
    testLabel: TEST_LABEL,
  };
}

/**
 * Stage 1 application coordinator. It owns the persistent WebGL canvas,
 * translates input and content-driven commands into state, and replaces only
 * the DOM chrome around the canvas. Three.js scene resources live in the
 * active BuiltScene and are disposed on every travel and when returning to
 * Start.
 */
export async function mountStage1App(root: HTMLElement): Promise<() => void> {
  const search = new URLSearchParams(window.location.search);
  const e2eEnabled = search.get('e2e') === '1' || search.get('test') === '1';
  const shell = document.createElement('div');
  shell.id = 'stage1-shell';
  shell.className = 'stage1-shell';
  const worldHost = document.createElement('div');
  worldHost.id = 'stage1-world';
  const canvas = document.createElement('canvas');
  canvas.id = 'stage1-canvas';
  canvas.tabIndex = -1;
  canvas.setAttribute('aria-label', '大观园三维漫游画布');
  const uiHost = document.createElement('div');
  uiHost.id = 'stage1-ui';
  worldHost.append(canvas);
  shell.append(worldHost, uiHost);
  root.replaceChildren(shell);

  const contextManager = new InputContextManager('loading');
  let input: FirstPersonInput | null = null;
  let settingsStore: SettingsStore | null = null;
  let manifest: WorldManifest | null = null;
  let loader: ContentPackageLoader | null = null;

  let phase: Phase = 'loading';
  let loadingView: LoadingView | null = { title: '正在准备大观园', message: '正在加载内容包。' };
  let errorState: ErrorState | null = null;
  let pendingTravel: PendingTravel | null = null;
  let autoStartAfterBoot = false;
  let noticeOverride: string | null = null;

  let renderer: WebGLRenderer | null = null;
  let scene: Scene | null = null;
  let camera: PerspectiveCamera | null = null;
  let built: BuiltScene | null = null;
  let collision: CollisionGeometry | null = null;
  let activeSceneId: string | null = null;
  let player: PlayerPose = { x: 0, z: 0, yaw: 0, pitch: 0 };
  let spawnPose: PlayerPose | null = null;
  let modalStack: ActiveModal[] = [];
  let modalSequence = 0;

  let focusView: WorldView['focus'] = null;
  let focusId: string | null = null;
  let lastFocusEvaluation = -Infinity;
  let frameHandle = 0;
  let lastFrameTime = 0;
  let disposed = false;
  let firstOperableMs: number | null = null;
  let firstRoamMs: number | null = null;
  let frameTotal = 0;
  const frameSamples: number[] = [];
  let framesOver33 = 0;
  let lastFrameMs = 0;
  let buildCount = 0;
  let disposeCount = 0;
  let failNextTravelBuild = e2eEnabled && search.get('failTravel') === '1';
  let bootAttempt = 0;
  let ignoreEscapeUntil = 0;

  const raycaster = new Raycaster();
  const pointerNdc = new Vector2();

  function getSettingsState() {
    return settingsStore?.getState() ?? null;
  }

  function currentNotice(): string | null {
    if (noticeOverride) return noticeOverride;
    return getSettingsState()?.notice ?? null;
  }

  function getAnchor(record: SceneRecord, anchorId: string): SceneAnchor | null {
    return record.anchors.find((anchor) => anchor.id === anchorId) ?? null;
  }

  function getScene(sceneId: string): SceneRecord | null {
    return manifest?.scenes.find((item) => item.id === sceneId) ?? null;
  }

  function nonSolidIds(sceneId: string): string[] {
    if (!manifest) return [];
    return manifest.interactions
      .filter(
        (item) =>
          item.sceneId === sceneId &&
          item.trigger === 'click' &&
          typeof item.targetPrimitiveId === 'string',
      )
      .map((item) => item.targetPrimitiveId as string);
  }

  function modalToView(modal: ActiveModal): ModalView {
    if (modal.kind === 'info') {
      return { kind: 'info', title: modal.info.title, body: modal.info.body };
    }
    if (modal.kind === 'dialogue') {
      return {
        kind: 'dialogue',
        speakerName: modal.dialogue.speakerName,
        line: modal.dialogue.lines[modal.lineIndex] ?? '',
        lineIndex: modal.lineIndex,
        lineCount: modal.dialogue.lines.length,
        placeholder: true,
      };
    }
    if (modal.kind === 'settings') {
      const state = getSettingsState();
      return {
        kind: 'settings',
        mouseSensitivity: state?.settings.mouseSensitivity ?? 1,
        min: MOUSE_SENSITIVITY_MIN,
        max: MOUSE_SENSITIVITY_MAX,
        step: MOUSE_SENSITIVITY_STEP,
        notice: state?.notice ?? null,
      };
    }
    if (modal.kind === 'help') {
      return {
        kind: 'help',
        guide: CONTROL_GUIDE.map((item) => ({ keys: item.keys, label: item.label })),
      };
    }
    return { kind: 'pause' };
  }

  function buildViewModel(): Stage1ViewModel {
    if (phase === 'loading') {
      return {
        screen: 'loading',
        loading: loadingView ?? { title: '正在加载', message: '请稍候。' },
        error: null,
        world: null,
        modal: null,
        notice: null,
        testLabel: TEST_LABEL,
      };
    }
    if (phase === 'error') {
      return {
        screen: 'error',
        loading: null,
        error: errorState?.view ?? {
          title: '无法继续',
          message: '发生了未识别的错误。',
          details: [],
          retryLabel: '重试',
          returnLabel: '返回 Start',
        },
        world: null,
        modal: null,
        notice: null,
        testLabel: TEST_LABEL,
      };
    }
    if (phase === 'start') {
      const state = getSettingsState();
      return {
        screen: 'start',
        loading: null,
        error: null,
        world: null,
        modal: null,
        notice: state?.notice ?? null,
        testLabel: TEST_LABEL,
      };
    }
    const record = activeSceneId ? getScene(activeSceneId) : null;
    const roadList =
      manifest && record?.kind === 'main'
        ? manifest.roadList
            .filter((entry) => entry.enabled)
            .slice()
            .sort((first, second) => first.order - second.order)
            .map((entry) => ({
              id: entry.id,
              label: entry.label,
              sceneId: entry.targetSceneId,
              anchorId: entry.targetAnchorId,
            }))
        : [];
    const topModal = modalStack.length > 0 ? modalStack[modalStack.length - 1] : null;
    return {
      screen: 'roaming',
      loading: null,
      error: null,
      world: {
        sceneTitle: record?.title ?? '大观园',
        isMain: record?.kind === 'main',
        testLabel: TEST_LABEL,
        roadList,
        focus: focusView,
        pauseAvailable: true,
      },
      modal: topModal ? modalToView(topModal) : null,
      notice: currentNotice(),
      testLabel: TEST_LABEL,
    };
  }

  function renderUi(): void {
    uiHost.innerHTML = renderStage1Chrome(buildViewModel());
    if (phase === 'roaming') updateFocusLayer(true);
  }

  function focusSelector(key: string | null): HTMLElement | null {
    if (!key) return null;
    const safe =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(key)
        : key.replace(/"/g, '\\"');
    return (
      uiHost.querySelector<HTMLElement>('[data-action="' + safe + '"]') ??
      uiHost.querySelector<HTMLElement>('#' + safe) ??
      uiHost.querySelector<HTMLElement>('[data-interaction-id="' + safe + '"]')
    );
  }

  function focusAutofocus(): void {
    const target = uiHost.querySelector<HTMLElement>('[data-autofocus]');
    if (target && !target.hasAttribute('disabled')) target.focus({ preventScroll: true });
  }

  function captureOpener(): { action: string | null; id: string | null; interactionId: string | null } {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !uiHost.contains(active)) {
      return { action: null, id: null, interactionId: null };
    }
    const actionTarget = active.closest<HTMLElement>('[data-action]');
    return {
      action: actionTarget?.getAttribute('data-action') ?? null,
      id: active.id || null,
      interactionId:
        actionTarget?.getAttribute('data-action') === 'activate-interaction'
          ? actionTarget.dataset.interactionId ?? null
          : null,
    };
  }

  function focusAfterModalClose(openerAction: string | null, openerId: string | null): void {
    const target = focusSelector(openerAction) ?? (openerId ? document.getElementById(openerId) : null);
    if (target && target.isConnected && !target.hasAttribute('disabled')) {
      target.focus({ preventScroll: true });
      return;
    }
    if (modalStack.length > 0) focusAutofocus();
    else canvas.focus({ preventScroll: true });
  }

  function pushModal(modal: ModalPayload): void {
    if (phase !== 'roaming') return;
    const opener = captureOpener();
    modalSequence += 1;
    const inputId = 'modal-' + modal.kind + '-' + String(modalSequence);
    const entry = {
      ...modal,
      inputId,
      openerAction: opener.action,
      openerId: opener.id,
      openerInteractionId: opener.interactionId,
    } as ActiveModal;
    modalStack.push(entry);
    input?.releasePointerLock();
    contextManager.push(inputId, entry.kind === 'info' || entry.kind === 'dialogue' ? 'ui' : 'paused');
    focusView = null;
    focusId = null;
    renderUi();
    focusAutofocus();
  }

  function closeTopModal(): void {
    const entry = modalStack.pop();
    if (!entry) return;
    contextManager.remove(entry.inputId);
    focusView = null;
    focusId = null;
    lastFocusEvaluation = -Infinity;
    renderUi();
    if (entry.openerInteractionId && contextManager.current === 'world') {
      computeFocus();
      const prompt = focusSelector(entry.openerInteractionId);
      if (prompt && prompt.dataset.action === 'activate-interaction') {
        prompt.focus({ preventScroll: true });
        return;
      }
    }
    focusAfterModalClose(entry.openerAction, entry.openerId);
  }

  function closeAllModals(): void {
    for (const entry of modalStack) contextManager.remove(entry.inputId);
    modalStack = [];
  }

  function openPause(): void {
    if (phase !== 'roaming' || modalStack.length > 0) return;
    pushModal({ kind: 'pause' });
  }

  function syncCamera(): void {
    if (!camera) return;
    camera.position.set(player.x, DEFAULT_MOVEMENT_CONFIG.eyeHeight, player.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.x = player.pitch;
    camera.rotation.y = player.yaw;
    camera.rotation.z = 0;
  }

  function applyResize(): void {
    if (!renderer || !camera) return;
    const width = Math.max(1, worldHost.clientWidth || window.innerWidth);
    const height = Math.max(1, worldHost.clientHeight || window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function initRenderer(): void {
    if (renderer) return;
    const nextRenderer = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer = nextRenderer;
    renderer.setClearColor(0x0d1211, 1);
    scene = new Scene();
    scene.background = new Color(0x0d1211);
    scene.add(new AmbientLight(0xffffff, 2.2));
    const sun = new DirectionalLight(0xfff4dc, 2.4);
    sun.position.set(6, 12, 7);
    scene.add(sun);
    camera = new PerspectiveCamera(68, 1, 0.05, 120);
    camera.rotation.order = 'YXZ';
    applyResize();
  }

  function removeBuiltScene(): void {
    if (built) {
      if (scene) scene.remove(built.root);
      try {
        built.dispose();
        disposeCount += 1;
      } catch {
        // A disposal failure must not keep the old root attached.
      }
      built = null;
    }
    if (renderer) renderer.clear();
  }

  function attachBuiltScene(record: SceneRecord, nextBuilt: BuiltScene): void {
    if (!scene) throw new Error('Three.js scene is not initialized.');
    built = nextBuilt;
    collision = nextBuilt.collisionGeometry;
    activeSceneId = record.id;
    scene.add(nextBuilt.root);
    buildCount += 1;
  }

  function readableErrorTitle(contextValue: ErrorContext): string {
    if (contextValue === 'boot') return '无法启动功能验证环境';
    if (contextValue === 'travel') return '无法进入目标场景';
    return '无法进入漫游场景';
  }

  function readableErrorMessage(contextValue: ErrorContext): string {
    if (contextValue === 'boot') {
      return '功能验证环境或渲染器未能就绪。请检查内容资源是否存在，或重试加载。';
    }
    if (contextValue === 'travel') {
      return '场景切换未完成，旧场景已安全卸载，不会显示半加载场景。请重试或返回 Start。';
    }
    return '漫游场景未能完成加载。请重试，或返回 Start 后重新进入。';
  }

  function setErrorState(contextValue: ErrorContext, error: unknown): void {
    if (error instanceof DOMException && error.name === 'AbortError') return;
    if (error instanceof ContentLoadError && (error.code === 'cancelled' || error.code === 'stale')) return;
    phase = 'error';
    loadingView = null;
    focusView = null;
    focusId = null;
    input?.releasePointerLock();
    input?.clearKeys();
    contextManager.reset('loading');
    errorState = {
      context: contextValue,
      view: {
        title: readableErrorTitle(contextValue),
        message: readableErrorMessage(contextValue) + ' ' + toErrorMessage(error),
        details: errorDetails(error),
        retryLabel: contextValue === 'travel' ? '重试进入' : '重试',
        returnLabel: '返回 Start',
      },
    };
    renderUi();
    focusAutofocus();
  }

  async function initializeRuntimeAndContent(): Promise<boolean> {
    if (disposed) return false;
    bootAttempt += 1;
    const attempt = bootAttempt;
    phase = 'loading';
    manifest = null;
    errorState = null;
    loadingView = { title: '正在准备大观园', message: '正在初始化渲染器与功能验证环境。' };
    renderUi();
    try {
      initRenderer();
      loader?.cancel();
      const nextLoader = new ContentPackageLoader();
      loader = nextLoader;
      const nextManifest = await nextLoader.load();
      if (disposed || attempt !== bootAttempt) return false;
      manifest = nextManifest;
      settingsStore = createSettingsStore(nextManifest.worldId);
      settingsStore.load();
      phase = 'start';
      loadingView = null;
      errorState = null;
      noticeOverride = null;
      if (firstOperableMs === null) firstOperableMs = performance.now();
      renderUi();
      focusAutofocus();
      if (autoStartAfterBoot) {
        autoStartAfterBoot = false;
        await enterRoam();
      }
      return true;
    } catch (error) {
      if (attempt !== bootAttempt) return false;
      setErrorState('boot', error);
      return false;
    }
  }

  function anchorPose(record: SceneRecord, anchorId: string): PlayerPose | null {
    const anchor = getAnchor(record, anchorId);
    if (!anchor) return null;
    return { x: anchor.position[0], z: anchor.position[2], yaw: anchor.rotationY, pitch: 0 };
  }

  async function enterRoam(): Promise<void> {
    if (phase !== 'start') return;
    if (!manifest || !settingsStore || !renderer || !scene || !camera) {
      autoStartAfterBoot = true;
      await initializeRuntimeAndContent();
      return;
    }
    const mainScene = getScene(manifest.entrySceneId);
    const entryPose = mainScene ? anchorPose(mainScene, manifest.entryAnchorId) : null;
    if (!mainScene || !entryPose) {
      setErrorState('enter', new Error('内容包缺少有效的入口场景或出生锚点。'));
      return;
    }
    phase = 'loading';
    errorState = null;
    loadingView = { title: '正在进入大观园', message: '正在加载功能验证环境主场景。' };
    contextManager.reset('loading');
    input?.releasePointerLock();
    input?.clearKeys();
    focusView = null;
    focusId = null;
    renderUi();
    await wait(LOADING_DELAY_MS);
    if (disposed) return;
    try {
      removeBuiltScene();
      const nextBuilt = buildBlockoutScene(mainScene, { excludeIds: nonSolidIds(mainScene.id) });
      if (!isPositionValid(entryPose.x, entryPose.z, nextBuilt.collisionGeometry, DEFAULT_MOVEMENT_CONFIG.playerRadius)) {
        nextBuilt.dispose();
        throw new Error('入口出生锚点不在可行走区域内。');
      }
      attachBuiltScene(mainScene, nextBuilt);
      player = { ...entryPose };
      spawnPose = { ...entryPose };
      syncCamera();
      phase = 'roaming';
      loadingView = null;
      errorState = null;
      contextManager.reset('world');
      input?.clearKeys();
      if (firstRoamMs === null) firstRoamMs = performance.now();
      lastFocusEvaluation = -Infinity;
      renderUi();
      focusAutofocus();
      lastFrameTime = 0;
    } catch (error) {
      removeBuiltScene();
      activeSceneId = null;
      collision = null;
      setErrorState('enter', error);
    }
  }

  async function beginTravel(sceneId: string, anchorId: string): Promise<boolean> {
    if (!manifest) return false;
    if (phase === 'roaming') {
      if (contextManager.current !== 'world' || modalStack.length > 0) return false;
    } else if (!(phase === 'error' && errorState?.context === 'travel' && pendingTravel?.sceneId === sceneId)) {
      return false;
    }
    const targetScene = getScene(sceneId);
    if (!targetScene) {
      setErrorState('travel', new Error('目标场景不存在：' + sceneId));
      return false;
    }
    pendingTravel = { sceneId, anchorId };
    errorState = null;
    phase = 'loading';
    loadingView = { title: '正在前往' + targetScene.title, message: '正在释放旧场景并载入目标场景。' };
    closeAllModals();
    contextManager.reset('loading');
    input?.releasePointerLock();
    input?.clearKeys();
    focusView = null;
    focusId = null;
    renderUi();
    await wait(LOADING_DELAY_MS);
    if (disposed) return false;
    try {
      if (failNextTravelBuild) {
        failNextTravelBuild = false;
        throw new Error('已注入的 travel 构建失败，用于验证恢复路径。');
      }
      removeBuiltScene();
      const nextBuilt = buildBlockoutScene(targetScene, { excludeIds: nonSolidIds(targetScene.id) });
      const anchor = getAnchor(targetScene, anchorId);
      if (!anchor) {
        nextBuilt.dispose();
        throw new Error('目标到达锚点不存在：' + anchorId);
      }
      const nextPose: PlayerPose = {
        x: anchor.position[0],
        z: anchor.position[2],
        yaw: anchor.rotationY,
        pitch: 0,
      };
      if (!isPositionValid(nextPose.x, nextPose.z, nextBuilt.collisionGeometry, DEFAULT_MOVEMENT_CONFIG.playerRadius)) {
        nextBuilt.dispose();
        throw new Error('目标到达锚点不在可行走区域内：' + anchorId);
      }
      attachBuiltScene(targetScene, nextBuilt);
      player = nextPose;
      spawnPose = { x: nextPose.x, z: nextPose.z, yaw: nextPose.yaw, pitch: 0 };
      syncCamera();
      phase = 'roaming';
      loadingView = null;
      errorState = null;
      pendingTravel = null;
      contextManager.reset('world');
      input?.clearKeys();
      lastFocusEvaluation = -Infinity;
      renderUi();
      focusAutofocus();
      lastFrameTime = 0;
      return true;
    } catch (error) {
      removeBuiltScene();
      activeSceneId = null;
      collision = null;
      setErrorState('travel', error);
      return false;
    }
  }

  function endJourney(): void {
    closeAllModals();
    contextManager.reset('loading');
    input?.releasePointerLock();
    input?.clearKeys();
    removeBuiltScene();
    activeSceneId = null;
    collision = null;
    player = { x: 0, z: 0, yaw: 0, pitch: 0 };
    spawnPose = null;
    pendingTravel = null;
    errorState = null;
    loadingView = null;
    focusView = null;
    focusId = null;
    noticeOverride = null;
    phase = 'start';
    lastFocusEvaluation = -Infinity;
    renderUi();
    focusAutofocus();
  }

  function describeInteraction(interaction: InteractionDefinition): { label: string; actionLabel: string } {
    if (!manifest) return { label: '', actionLabel: '' };
    if (interaction.action === 'talk') {
      const dialogue = manifest.dialogues.find((item) => item.id === interaction.targetId);
      const character = dialogue
        ? manifest.fixtures.characters.find((item) => item.id === dialogue.speakerCharacterId)
        : null;
      return { label: character?.canonicalName ?? '人物', actionLabel: '交谈' };
    }
    if (interaction.action === 'inspect') {
      const info = manifest.infos.find((item) => item.id === interaction.targetId);
      return { label: info?.title ?? '物品', actionLabel: '查看' };
    }
    return { label: '前往', actionLabel: '前往' };
  }

  function candidateTargetPoint(candidate: InteractionCandidate): Vector3 | null {
    if (!activeSceneId) return null;
    const record = getScene(activeSceneId);
    if (!record) return null;
    const primitive = record.layout.find((item) => item.id === candidate.interaction.targetPrimitiveId);
    if (!primitive) return null;
    return new Vector3(primitive.position[0], primitive.position[1] + 0.1, primitive.position[2]);
  }

  function updateFocusLayer(forceRender: boolean): void {
    const layer = uiHost.querySelector<HTMLElement>('[data-focus-layer]');
    if (!layer) return;
    if (forceRender) {
      layer.innerHTML = renderFocusPrompt(focusView);
      return;
    }
    if (!focusView) {
      if (layer.childElementCount > 0) layer.innerHTML = '';
      return;
    }
    const existing = layer.querySelector<HTMLElement>('[data-action="activate-interaction"]');
    if (existing && existing.dataset.interactionId === focusView.interactionId) {
      // Keep the same node so keyboard focus and Playwright's stability check
      // are not invalidated by every projection refresh.
      existing.style.left = String(focusView.xPct) + '%';
      existing.style.top = String(focusView.yPct) + '%';
      return;
    }
    layer.innerHTML = renderFocusPrompt(focusView);
  }

  function computeFocus(): void {
    if (!manifest || !collision || !activeSceneId || !camera || phase !== 'roaming' || contextManager.current !== 'world') {
      return;
    }
    const candidates = evaluateInteractions({
      manifest,
      sceneId: activeSceneId,
      player: { x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch },
      eyeHeight: DEFAULT_MOVEMENT_CONFIG.eyeHeight,
      geometry: collision,
    });
    const selected = selectInteractionFocus(candidates);
    if (!selected || selected.available !== true) {
      if (focusId !== null || focusView !== null) {
        focusId = null;
        focusView = null;
        updateFocusLayer(false);
      }
      return;
    }
    const point = candidateTargetPoint(selected);
    if (!point) return;
    camera.updateMatrixWorld();
    const projected = point.clone().project(camera);
    if (!Number.isFinite(projected.z) || projected.z < -1 || projected.z > 1) {
      if (focusId !== null) {
        focusId = null;
        focusView = null;
        updateFocusLayer(false);
      }
      return;
    }
    const interaction = selected.interaction;
    const description = describeInteraction(interaction);
    focusId = interaction.id;
    focusView = {
      interactionId: interaction.id,
      label: description.label,
      prompt: interaction.prompt,
      actionLabel: description.actionLabel,
      xPct: Math.max(5, Math.min(95, (projected.x * 0.5 + 0.5) * 100)),
      yPct: Math.max(6, Math.min(92, (-projected.y * 0.5 + 0.5) * 100)),
    };
    updateFocusLayer(false);
  }

  function evaluateCurrentCandidates(): InteractionCandidate[] {
    if (!manifest || !collision || !activeSceneId) return [];
    return evaluateInteractions({
      manifest,
      sceneId: activeSceneId,
      player: { x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch },
      eyeHeight: DEFAULT_MOVEMENT_CONFIG.eyeHeight,
      geometry: collision,
    });
  }

  function currentAvailableCandidate(): InteractionCandidate | null {
    return selectInteractionFocus(evaluateCurrentCandidates());
  }

  function activateResolvedInteraction(interaction: InteractionDefinition): void {
    if (!manifest || phase !== 'roaming' || contextManager.current !== 'world') return;
    const resolved = resolveInteractionAction(manifest, interaction);
    if (!resolved.ok) return;
    if (resolved.kind === 'inspect') {
      pushModal({ kind: 'info', info: { title: resolved.info.title, body: resolved.info.body } });
      return;
    }
    if (resolved.kind === 'talk') {
      pushModal({
        kind: 'dialogue',
        dialogue: { lines: resolved.dialogue.lines.slice(), speakerName: resolved.speakerName },
        lineIndex: 0,
      });
      return;
    }
    if (resolved.kind === 'travel') {
      void beginTravel(resolved.targetSceneId, resolved.targetAnchorId);
    }
  }

  function activateFocusedInteraction(): void {
    if (phase !== 'roaming' || contextManager.current !== 'world') return;
    const candidate = currentAvailableCandidate();
    if (!candidate || candidate.available !== true) return;
    activateResolvedInteraction(candidate.interaction);
  }

  function activateInteractionById(interactionId: string): void {
    if (!manifest || phase !== 'roaming' || contextManager.current !== 'world') return;
    const interaction = manifest.interactions.find((item) => item.id === interactionId);
    if (!interaction) return;
    const candidate = currentAvailableCandidate();
    if (!candidate || candidate.interaction.id !== interactionId || candidate.available !== true) return;
    activateResolvedInteraction(interaction);
  }

  function handleCanvasPointerDown(event: PointerEvent): void {
    if (event.button !== 0 || phase !== 'roaming' || contextManager.current !== 'world' || modalStack.length > 0) return;
    if (!manifest || !camera || !activeSceneId || !built) return;
    const locked = document.pointerLockElement === canvas;
    if (locked) {
      pointerNdc.set(0, 0);
    } else {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
    }
    camera.updateMatrixWorld();
    raycaster.setFromCamera(pointerNdc, camera);
    const available = evaluateCurrentCandidates().filter((item) => item.available === true);
    const meshes = available
      .map((item) => built?.meshesByPrimitiveId.get(item.interaction.targetPrimitiveId ?? ''))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
    if (meshes.length > 0) {
      const hits = raycaster.intersectObjects(meshes, true);
      for (const hit of hits) {
        let node: Object3D | null = hit.object;
        while (node && !node.userData.primitiveId) node = node.parent;
        const primitiveId = node?.userData.primitiveId as string | undefined;
        if (!primitiveId) continue;
        const candidate = available.find((item) => item.interaction.targetPrimitiveId === primitiveId);
        if (candidate) {
          activateResolvedInteraction(candidate.interaction);
          return;
        }
      }
    }
    input?.requestPointerLock();
  }

  function handleUiClick(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-action]') : null;
    if (!target || !uiHost.contains(target)) return;
    const action = target.dataset.action;
    if (!action) return;
    if (action === 'start-roam') {
      void enterRoam();
      return;
    }
    if (action === 'retry-load') {
      if (phase !== 'error' || !errorState) return;
      const contextValue = errorState.context;
      if (contextValue === 'travel' && pendingTravel) {
        void beginTravel(pendingTravel.sceneId, pendingTravel.anchorId);
      } else if (contextValue === 'enter') {
        errorState = null;
        phase = 'start';
        void enterRoam();
      } else {
        errorState = null;
        void initializeRuntimeAndContent();
      }
      return;
    }
    if (action === 'return-start') {
      endJourney();
      return;
    }
    if (phase !== 'roaming') return;
    if (action === 'open-pause') {
      openPause();
    } else if (action === 'travel') {
      const sceneId = target.dataset.sceneId;
      const anchorId = target.dataset.anchorId;
      if (sceneId && anchorId) void beginTravel(sceneId, anchorId);
    } else if (action === 'activate-interaction') {
      const interactionId = target.dataset.interactionId;
      if (interactionId) activateInteractionById(interactionId);
    } else if (action === 'close-info' || action === 'close-dialogue') {
      if (modalStack.length > 0) closeTopModal();
    } else if (action === 'dialogue-next') {
      const top = modalStack[modalStack.length - 1];
      if (top && top.kind === 'dialogue') {
        if (top.lineIndex + 1 < top.dialogue.lines.length) {
          top.lineIndex += 1;
          renderUi();
          focusAutofocus();
        } else {
          closeTopModal();
        }
      }
    } else if (action === 'resume') {
      if (modalStack.length > 0) closeTopModal();
    } else if (action === 'open-help') {
      if (modalStack.length > 0 && modalStack[modalStack.length - 1].kind === 'pause') pushModal({ kind: 'help' });
    } else if (action === 'open-settings') {
      if (modalStack.length > 0 && modalStack[modalStack.length - 1].kind === 'pause') pushModal({ kind: 'settings' });
    } else if (action === 'close-overlay') {
      if (modalStack.length > 1) closeTopModal();
    } else if (action === 'reset-sensitivity') {
      if (!settingsStore) return;
      settingsStore.restoreDefaults();
      renderUi();
      focusAutofocus();
    } else if (action === 'end-journey') {
      endJourney();
    }
  }

  function updateSensitivityDom(value: number): void {
    const output = uiHost.querySelector<HTMLElement>('#stage1-sensitivity-value');
    if (output) output.textContent = value.toFixed(2) + '×';
    const slider = uiHost.querySelector<HTMLInputElement>('[data-setting="mouseSensitivity"]');
    if (slider) slider.setAttribute('aria-valuetext', value.toFixed(2) + ' 倍');
  }

  function handleUiInput(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.dataset.setting !== 'mouseSensitivity') return;
    if (!settingsStore) return;
    const value = Number(target.value);
    const state = settingsStore.setMouseSensitivity(value);
    updateSensitivityDom(state.settings.mouseSensitivity);
  }

  function handleUiChange(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.dataset.setting !== 'mouseSensitivity') return;
    renderUi();
    focusAutofocus();
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.repeat) return;
    if (modalStack.length > 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (performance.now() < ignoreEscapeUntil && modalStack[modalStack.length - 1]?.kind === 'pause') return;
      closeTopModal();
      return;
    }
    if (phase === 'roaming' && contextManager.current === 'world') {
      event.preventDefault();
      event.stopImmediatePropagation();
      openPause();
    }
  }

  function handleTabTrap(event: KeyboardEvent): void {
    if (event.key !== 'Tab' || modalStack.length === 0) return;
    const modal = uiHost.querySelector<HTMLElement>('[role="dialog"]');
    if (!modal) return;
    const focusables = Array.from(
      modal.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [href], select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.getClientRects().length > 0);
    if (focusables.length === 0) {
      event.preventDefault();
      return;
    }
    const active = document.activeElement;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey) {
      if (active === first || !modal.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !modal.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  function recordFrame(ms: number): void {
    if (!Number.isFinite(ms) || ms <= 0 || ms > 250) return;
    lastFrameMs = ms;
    frameTotal += 1;
    if (ms > 33) framesOver33 += 1;
    frameSamples.push(ms);
    if (frameSamples.length > FOCUS_SAMPLE_LIMIT) frameSamples.shift();
  }

  function frameMetrics(): FrameMetrics {
    if (frameSamples.length === 0) {
      return { count: frameTotal, lastMs: lastFrameMs, avgMs: 0, p95Ms: 0, maxMs: 0, over33: 0 };
    }
    const average = frameSamples.reduce((sum, value) => sum + value, 0) / frameSamples.length;
    const sorted = frameSamples.slice().sort((first, second) => first - second);
    const index = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    return {
      count: frameTotal,
      lastMs: lastFrameMs,
      avgMs: average,
      p95Ms: sorted[index] ?? 0,
      maxMs: sorted[sorted.length - 1] ?? 0,
      over33: framesOver33,
    };
  }

  function frame(now: number): void {
    if (disposed) return;
    frameHandle = window.requestAnimationFrame(frame);
    const deltaSeconds = lastFrameTime > 0 ? Math.min(0.1, Math.max(0, (now - lastFrameTime) / 1000)) : 0;
    const frameDeltaMs = lastFrameTime > 0 ? now - lastFrameTime : 0;
    lastFrameTime = now;

    if (phase === 'roaming' && contextManager.current === 'world' && collision && input) {
      const movement = input.getMovement();
      if (movement.forward !== 0 || movement.strafe !== 0) {
        const result = stepMovement(
          player,
          movement,
          deltaSeconds,
          collision,
          DEFAULT_MOVEMENT_CONFIG,
          spawnPose ?? undefined,
        );
        player = result.pose;
      }
      syncCamera();
      if (manifest && activeSceneId && contextManager.current === 'world') {
        const door = findTriggeredDoor(manifest, activeSceneId, { x: player.x, z: player.z });
        if (door && door.targetId && door.targetAnchorId) {
          void beginTravel(door.targetId, door.targetAnchorId);
        }
      }
      if (now - lastFocusEvaluation >= FOCUS_INTERVAL_MS && phase === 'roaming') {
        lastFocusEvaluation = now;
        computeFocus();
      }
      if (phase === 'roaming' && renderer && scene && camera) {
        renderer.render(scene, camera);
        recordFrame(frameDeltaMs);
      }
    } else if (phase === 'roaming' && renderer && scene && camera) {
      renderer.render(scene, camera);
    }
  }

  function pointerLockLost(): void {
    if (phase !== 'roaming' || contextManager.current !== 'world' || modalStack.length > 0) return;
    ignoreEscapeUntil = performance.now() + 250;
    openPause();
  }

  function handleContextLost(event: Event): void {
    event.preventDefault();
    setErrorState('travel', new Error('WebGL 上下文丢失，请重试进入当前场景。'));
  }

  function attachDomListeners(): void {
    uiHost.addEventListener('click', handleUiClick);
    uiHost.addEventListener('input', handleUiInput);
    uiHost.addEventListener('change', handleUiChange);
    canvas.addEventListener('pointerdown', handleCanvasPointerDown);
    canvas.addEventListener('webglcontextlost', handleContextLost);
    window.addEventListener('resize', applyResize);
    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('keydown', handleTabTrap);
  }

  function detachDomListeners(): void {
    uiHost.removeEventListener('click', handleUiClick);
    uiHost.removeEventListener('input', handleUiInput);
    uiHost.removeEventListener('change', handleUiChange);
    canvas.removeEventListener('pointerdown', handleCanvasPointerDown);
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    window.removeEventListener('resize', applyResize);
    document.removeEventListener('keydown', handleKeyDown, true);
    document.removeEventListener('keydown', handleTabTrap);
  }

  function snapshot(): Record<string, unknown> {
    return {
      phase,
      context: contextManager.current,
      sceneId: activeSceneId,
      sceneKind: activeSceneId ? getScene(activeSceneId)?.kind ?? null : null,
      player: { ...player },
      spawnPose: spawnPose ? { ...spawnPose } : null,
      modal: modalStack.map((entry) => entry.kind),
      focusId,
      focus: focusView,
      testLabel: TEST_LABEL,
      contentVersion: manifest?.contentVersion ?? null,
      worldId: manifest?.worldId ?? null,
      settings: getSettingsState()?.settings ?? null,
      settingsNotice: getSettingsState()?.notice ?? null,
      error: errorState?.view ?? null,
      firstOperableMs,
      firstRoamMs,
      touch: { buildCount, disposeCount },
      debug: { e2eEnabled, failNextTravelBuild },
    };
  }

  function metricsSnapshot(): Record<string, unknown> {
    return {
      firstOperableMs,
      firstRoamMs,
      frames: frameMetrics(),
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
        devicePixelRatio: window.devicePixelRatio,
      },
      userAgent: navigator.userAgent,
      rendererBackend: webglBackendInfo(),
      rendererMemory: renderer
        ? { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }
        : null,
      rendererRender: renderer
        ? { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }
        : null,
      built: built ? { stats: built.stats, isDisposed: built.isDisposed, sceneId: built.sceneId } : null,
      domNodes: document.querySelectorAll('*').length,
      touch: { buildCount, disposeCount },
    };
  }

  function webglBackendInfo(): { vendor: string; renderer: string } | null {
    if (!renderer) return null;
    try {
      const gl = renderer.getContext();
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info') as
        | { UNMASKED_VENDOR_WEBGL: number; UNMASKED_RENDERER_WEBGL: number }
        | null;
      if (debugInfo) {
        return {
          vendor: String(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL)),
          renderer: String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)),
        };
      }
      return { vendor: String(gl.getParameter(gl.VENDOR)), renderer: String(gl.getParameter(gl.RENDERER)) };
    } catch {
      return null;
    }
  }

  const debugApi: Record<string, unknown> = { getState: snapshot, getMetrics: metricsSnapshot };
  if (e2eEnabled) {
    debugApi.setPose = (x: number, z: number, yaw: number, pitch = 0): boolean => {
      if (phase !== 'roaming' || !collision) return false;
      if (![x, z, yaw, pitch].every((value) => Number.isFinite(value))) return false;
      if (!isPositionValid(x, z, collision, DEFAULT_MOVEMENT_CONFIG.playerRadius)) return false;
      player = { x, z, yaw, pitch: clampPitch(pitch) };
      syncCamera();
      lastFocusEvaluation = -Infinity;
      computeFocus();
      return true;
    };
    debugApi.setLook = (yaw: number, pitch = 0): boolean => {
      if (phase !== 'roaming' || !Number.isFinite(yaw) || !Number.isFinite(pitch)) return false;
      player = { ...player, yaw, pitch: clampPitch(pitch) };
      syncCamera();
      lastFocusEvaluation = -Infinity;
      computeFocus();
      return true;
    };
    debugApi.travel = (sceneId: string, anchorId: string): Promise<boolean> => beginTravel(sceneId, anchorId);
    debugApi.failNextTravel = (): void => {
      failNextTravelBuild = true;
    };
    debugApi.forceFocus = (): string | null => {
      lastFocusEvaluation = -Infinity;
      computeFocus();
      return focusId;
    };
  }
  Object.defineProperty(window, '__gvgStage1', { value: debugApi, configurable: true });

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    bootAttempt += 1;
    loader?.cancel();
    if (frameHandle) window.cancelAnimationFrame(frameHandle);
    detachDomListeners();
    input?.detach();
    input = null;
    for (const entry of modalStack) contextManager.remove(entry.inputId);
    modalStack = [];
    removeBuiltScene();
    try {
      renderer?.dispose();
      renderer?.forceContextLoss();
    } catch {
      // Disposal is best-effort during page teardown.
    }
    renderer = null;
    scene = null;
    camera = null;
    manifest = null;
    settingsStore = null;
    delete (window as unknown as { __gvgStage1?: unknown }).__gvgStage1;
    window.removeEventListener('pagehide', disposeEvents);
    root.replaceChildren();
  }

  function disposeEvents(): void {
    dispose();
  }
  window.addEventListener('pagehide', disposeEvents, { once: true });

  contextManager.setBase('loading');
  attachDomListeners();
  input = new FirstPersonInput({
    canvas,
    context: contextManager,
    getSensitivity: () => getSettingsState()?.settings.mouseSensitivity ?? 1,
    onLook: (yawDelta: number, pitchDelta: number) => {
      player.yaw = Number.isFinite(player.yaw + yawDelta) ? player.yaw + yawDelta : 0;
      player.pitch = clampPitch(player.pitch + pitchDelta);
    },
    onInteract: () => activateFocusedInteraction(),
    onUnexpectedPointerUnlock: pointerLockLost,
  });
  input.attach();

  // Keep the loading screen in the DOM before the first asynchronous boot so a
  // fresh browser session always observes an explicit loading state.
  uiHost.innerHTML = renderStage1Chrome(createInitialViewModel());
  frameHandle = window.requestAnimationFrame(frame);
  void initializeRuntimeAndContent();

  return dispose;
}
