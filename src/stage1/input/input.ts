/**
 * Stage 1 first-person input: keyboard movement, pointer-lock mouse look and a
 * single active input context. The module is DOM-only and owns no rendering.
 */

export type InputContext = 'world' | 'ui' | 'paused' | 'loading';
export type InputBaseContext = 'world' | 'loading';
export type InputLayerContext = 'ui' | 'paused' | 'loading';

export type InputContextListener = (current: InputContext) => void;

function isBaseContext(value: unknown): value is InputBaseContext {
  return value === 'world' || value === 'loading';
}

function isLayerContext(value: unknown): value is InputLayerContext {
  return value === 'ui' || value === 'paused' || value === 'loading';
}

interface InputLayer {
  id: string;
  context: InputLayerContext;
}

/**
 * A small stack of mutually exclusive input layers on top of a base context.
 * `current` is the top layer when present and the base otherwise; only `world`
 * permits world input. Pushing an existing id replaces that layer in place.
 */
export class InputContextManager {
  private baseContext: InputBaseContext;
  private readonly defaultBase: InputBaseContext;
  private layers: InputLayer[] = [];
  private readonly listeners = new Set<InputContextListener>();

  constructor(base: InputBaseContext = 'loading') {
    if (!isBaseContext(base)) {
      throw new TypeError('InputContextManager base must be "world" or "loading".');
    }
    this.baseContext = base;
    this.defaultBase = base;
  }

  get current(): InputContext {
    const top = this.layers[this.layers.length - 1];
    return top ? top.context : this.baseContext;
  }

  get base(): InputBaseContext {
    return this.baseContext;
  }

  setBase(context: InputBaseContext): void {
    if (!isBaseContext(context)) {
      throw new TypeError('InputContextManager base must be "world" or "loading".');
    }
    if (context === this.baseContext) return;
    const previous = this.current;
    this.baseContext = context;
    this.notifyIfChanged(previous);
  }

  push(id: string, context: InputLayerContext): void {
    if (typeof id !== 'string' || id.trim().length === 0) {
      throw new TypeError('Input layer ids must be non-empty strings.');
    }
    if (!isLayerContext(context)) {
      throw new TypeError('Input layer context must be "ui", "paused" or "loading".');
    }
    const previous = this.current;
    const existingIndex = this.layers.findIndex((layer) => layer.id === id);
    if (existingIndex >= 0) {
      this.layers[existingIndex] = { id, context };
    } else {
      this.layers.push({ id, context });
    }
    this.notifyIfChanged(previous);
  }

  pop(id?: string): InputContext {
    const previous = this.current;
    if (id === undefined) {
      this.layers.pop();
    } else {
      const existingIndex = this.layers.findIndex((layer) => layer.id === id);
      if (existingIndex >= 0) this.layers.splice(existingIndex, 1);
    }
    this.notifyIfChanged(previous);
    return this.current;
  }

  remove(id: string): boolean {
    const existingIndex = this.layers.findIndex((layer) => layer.id === id);
    if (existingIndex < 0) return false;
    const previous = this.current;
    this.layers.splice(existingIndex, 1);
    this.notifyIfChanged(previous);
    return true;
  }

  reset(base: InputBaseContext = this.defaultBase): void {
    if (!isBaseContext(base)) {
      throw new TypeError('InputContextManager base must be "world" or "loading".');
    }
    const previous = this.current;
    this.layers = [];
    this.baseContext = base;
    this.notifyIfChanged(previous);
  }

  subscribe(listener: InputContextListener): () => void {
    if (typeof listener !== 'function') {
      throw new TypeError('InputContextManager listeners must be functions.');
    }
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyIfChanged(previous: InputContext): void {
    const next = this.current;
    if (next === previous) return;
    for (const listener of [...this.listeners]) listener(next);
  }
}

/** Radians of yaw/pitch per pixel of mouse movement before the settings multiplier. */
export const DEFAULT_MOUSE_SENSITIVITY = 0.0022;

export const DEFAULT_PITCH_LIMIT = 1.25;

const HALF_PI = Math.PI / 2;
const TAU = Math.PI * 2;

/**
 * Clamp a pitch angle to a symmetric limit. Non-finite pitches fall back to
 * finite values, the limit never exceeds a right angle, and a non-finite or
 * missing limit falls back to the default.
 */
export function clampPitch(pitch: number, max: number = DEFAULT_PITCH_LIMIT): number {
  const requested = Number.isFinite(max) ? Math.abs(max) : DEFAULT_PITCH_LIMIT;
  const limit = Math.min(requested, HALF_PI);
  if (!Number.isFinite(pitch)) {
    if (pitch === Number.POSITIVE_INFINITY) return limit;
    if (pitch === Number.NEGATIVE_INFINITY) return -limit;
    return 0;
  }
  if (limit === 0) return 0;
  return Math.max(-limit, Math.min(limit, pitch));
}

/** Wrap an angle into the half-open interval [-PI, PI). Non-finite input becomes 0. */
export function normalizeYaw(yaw: number): number {
  if (!Number.isFinite(yaw)) return 0;
  let wrapped = yaw % TAU;
  if (wrapped > Math.PI) wrapped -= TAU;
  else if (wrapped <= -Math.PI) wrapped += TAU;
  return wrapped === 0 ? 0 : wrapped;
}

export interface MouseLookResult {
  yaw: number;
  pitch: number;
}

/**
 * Apply a relative mouse movement to yaw/pitch. Moving the mouse right turns
 * right (yaw decreases); moving the mouse down looks down (pitch decreases).
 * Deltas use DEFAULT_MOUSE_SENSITIVITY times the settings multiplier. All
 * outputs stay finite and pitch never leaves the default limit.
 */
export function applyMouseLook(
  yaw: number,
  pitch: number,
  dx: number,
  dy: number,
  multiplier: number = 1,
): MouseLookResult {
  const safeYaw = Number.isFinite(yaw) ? yaw : 0;
  const safePitch = clampPitch(pitch);
  const safeDx = Number.isFinite(dx) ? dx : 0;
  const safeDy = Number.isFinite(dy) ? dy : 0;
  const scale = Number.isFinite(multiplier) ? Math.max(0, multiplier) : 1;
  const sensitivity = DEFAULT_MOUSE_SENSITIVITY * scale;
  const rawYaw = safeYaw - safeDx * sensitivity;
  const nextYaw = Number.isFinite(rawYaw) ? rawYaw : normalizeYaw(safeYaw);
  const nextPitch = clampPitch(safePitch - safeDy * sensitivity);
  return { yaw: nextYaw === 0 ? 0 : nextYaw, pitch: nextPitch === 0 ? 0 : nextPitch };
}

export const CONTROL_BINDINGS = Object.freeze({
  forward: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  interact: 'KeyE',
} as const);

export interface ControlGuideEntry {
  readonly keys: string;
  readonly label: string;
}

function keyLabel(code: string): string {
  return code.startsWith('Key') ? code.slice(3) : code;
}

const FORWARD_KEY = keyLabel(CONTROL_BINDINGS.forward);
const BACK_KEY = keyLabel(CONTROL_BINDINGS.back);
const LEFT_KEY = keyLabel(CONTROL_BINDINGS.left);
const RIGHT_KEY = keyLabel(CONTROL_BINDINGS.right);
const INTERACT_KEY = keyLabel(CONTROL_BINDINGS.interact);

/**
 * Human-readable Chinese control help derived from CONTROL_BINDINGS so the
 * help surface cannot drift from the keys the input reader actually accepts.
 */
export const CONTROL_GUIDE: readonly ControlGuideEntry[] = Object.freeze([
  Object.freeze({
    keys: `${FORWARD_KEY} ${LEFT_KEY} ${BACK_KEY} ${RIGHT_KEY}`,
    label: '移动：前进、左移、后退、右移',
  }),
  Object.freeze({ keys: '鼠标', label: '转动视角；点击画面后锁定指针' }),
  Object.freeze({ keys: `鼠标左键 / ${INTERACT_KEY}`, label: '激活当前交互提示' }),
  Object.freeze({ keys: 'Esc', label: '关闭当前界面或释放指针锁定' }),
  Object.freeze({ keys: 'Tab', label: '在界面的按钮之间切换焦点' }),
]);

export interface MovementKeys {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
}

export interface MovementVector {
  /** Positive moves forward. */
  forward: number;
  /** Positive strafes right. */
  strafe: number;
}

export type MovementKeySource = Partial<MovementKeys> | ReadonlySet<string>;

const ZERO_MOVEMENT: MovementVector = Object.freeze({ forward: 0, strafe: 0 });

/**
 * Convert boolean movement flags or a set of pressed KeyboardEvent.code values
 * into a normalized local movement vector. Opposite keys cancel, and diagonal
 * input is scaled to unit length so it is not faster than walking straight.
 */
export function movementFromKeys(keys: MovementKeySource | null | undefined): MovementVector {
  if (!keys) return { ...ZERO_MOVEMENT };
  let forwardPressed = false;
  let backPressed = false;
  let leftPressed = false;
  let rightPressed = false;
  if (typeof (keys as ReadonlySet<string>).has === 'function') {
    const pressed = keys as ReadonlySet<string>;
    forwardPressed = pressed.has(CONTROL_BINDINGS.forward);
    backPressed = pressed.has(CONTROL_BINDINGS.back);
    leftPressed = pressed.has(CONTROL_BINDINGS.left);
    rightPressed = pressed.has(CONTROL_BINDINGS.right);
  } else {
    const flags = keys as Partial<MovementKeys>;
    forwardPressed = flags.forward === true;
    backPressed = flags.back === true;
    leftPressed = flags.left === true;
    rightPressed = flags.right === true;
  }
  let forward = (forwardPressed ? 1 : 0) - (backPressed ? 1 : 0);
  let strafe = (rightPressed ? 1 : 0) - (leftPressed ? 1 : 0);
  if (forward === 0 && strafe === 0) return { ...ZERO_MOVEMENT };
  const length = Math.hypot(forward, strafe);
  if (length > 1) {
    forward /= length;
    strafe /= length;
  }
  return { forward, strafe };
}

export interface FirstPersonInputOptions {
  canvas: HTMLElement;
  context: InputContextManager;
  getSensitivity: () => number;
  onLook: (yawDelta: number, pitchDelta: number) => void;
  onInteract: () => void;
  onUnexpectedPointerUnlock?: () => void;
  target?: Window;
  document?: Document;
}

const MOVEMENT_CODES: ReadonlySet<string> = new Set<string>([
  CONTROL_BINDINGS.forward,
  CONTROL_BINDINGS.back,
  CONTROL_BINDINGS.left,
  CONTROL_BINDINGS.right,
]);

interface EditableTargetLike {
  tagName?: unknown;
  isContentEditable?: unknown;
  getAttribute?: (name: string) => string | null;
  closest?: (selector: string) => unknown;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const element = target as EditableTargetLike;
  const tagName = typeof element.tagName === 'string' ? element.tagName.toUpperCase() : '';
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') return true;
  if (element.isContentEditable === true) return true;
  if (typeof element.getAttribute === 'function') {
    try {
      const value = element.getAttribute('contenteditable');
      if (value !== null && value !== undefined && value.toLowerCase() !== 'false') return true;
    } catch {
      // Ignore exotic targets that reject attribute access.
    }
  }
  if (typeof element.closest === 'function') {
    try {
      if (element.closest('input, textarea, select, [contenteditable]')) return true;
    } catch {
      // Ignore exotic targets that reject selector access.
    }
  }
  return false;
}

/**
 * Owns the browser listeners for first-person roaming. Keyboard input is only
 * accepted while the context is `world`; leaving world, losing window focus,
 * hiding the tab or detaching clears held keys and releases pointer lock.
 * A pointer lock lost without an expected release is reported through
 * `onUnexpectedPointerUnlock` (the controller decides whether to pause).
 */
export class FirstPersonInput {
  private readonly canvas: HTMLElement;
  private readonly context: InputContextManager;
  private readonly getSensitivity: () => number;
  private readonly onLook: (yawDelta: number, pitchDelta: number) => void;
  private readonly onInteract: () => void;
  private readonly onUnexpectedPointerUnlock: (() => void) | undefined;
  private readonly target: Window;
  private readonly doc: Document;
  private readonly pressed = new Set<string>();
  private attached = false;
  private unsubscribeContext: (() => void) | null = null;
  private expectedUnlock = false;
  private locked = false;

  constructor(options: FirstPersonInputOptions) {
    this.canvas = options.canvas;
    this.context = options.context;
    this.getSensitivity = options.getSensitivity;
    this.onLook = options.onLook;
    this.onInteract = options.onInteract;
    this.onUnexpectedPointerUnlock = options.onUnexpectedPointerUnlock;
    const fallbackWindow = typeof window === 'undefined' ? undefined : window;
    const resolvedTarget = options.target ?? fallbackWindow;
    if (!resolvedTarget) {
      throw new Error('FirstPersonInput requires a window target in this environment.');
    }
    this.target = resolvedTarget;
    const fallbackDocument = typeof document === 'undefined' ? undefined : document;
    const resolvedDocument = options.document ?? this.canvas.ownerDocument ?? fallbackDocument;
    if (!resolvedDocument) {
      throw new Error('FirstPersonInput requires a document in this environment.');
    }
    this.doc = resolvedDocument;
  }

  get isPointerLocked(): boolean {
    return this.doc.pointerLockElement === this.canvas;
  }

  get pressedKeys(): ReadonlySet<string> {
    return new Set(this.pressed);
  }

  /**
   * Attach all listeners. Calling attach while attached returns the same detach
   * function, so listeners are never registered twice.
   */
  attach(): () => void {
    if (this.attached) return this.detachHandler;
    this.attached = true;
    this.expectedUnlock = false;
    this.locked = this.doc.pointerLockElement === this.canvas;
    this.target.addEventListener('keydown', this.handleKeyDown);
    this.target.addEventListener('keyup', this.handleKeyUp);
    this.target.addEventListener('blur', this.handleBlur);
    this.doc.addEventListener('mousemove', this.handleMouseMove);
    this.doc.addEventListener('pointerlockchange', this.handlePointerLockChange);
    this.doc.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.unsubscribeContext = this.context.subscribe(this.handleContextChange);
    if (this.context.current !== 'world') {
      this.clearKeys();
      this.releasePointerLock();
    }
    return this.detachHandler;
  }

  /** Remove every listener, forget held keys and release pointer lock. */
  detach(): void {
    if (!this.attached) return;
    this.attached = false;
    this.target.removeEventListener('keydown', this.handleKeyDown);
    this.target.removeEventListener('keyup', this.handleKeyUp);
    this.target.removeEventListener('blur', this.handleBlur);
    this.doc.removeEventListener('mousemove', this.handleMouseMove);
    this.doc.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.doc.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.unsubscribeContext?.();
    this.unsubscribeContext = null;
    this.clearKeys();
    this.releasePointerLock();
    this.expectedUnlock = false;
    this.locked = false;
  }

  clearKeys(): void {
    this.pressed.clear();
  }

  /** Local (forward, strafe) movement for the current keys; zero outside world. */
  getMovement(): MovementVector {
    if (this.context.current !== 'world') return { ...ZERO_MOVEMENT };
    return movementFromKeys(this.pressed);
  }

  /**
   * Request pointer lock for the canvas. Safe to call without a user gesture:
   * synchronous throws and rejected promises are both swallowed. Ignored while
   * not in the world context or when already locked.
   */
  requestPointerLock(): void {
    if (this.context.current !== 'world') return;
    if (this.doc.pointerLockElement === this.canvas) return;
    const request = (this.canvas as HTMLElement & { requestPointerLock?: () => Promise<void> | void })
      .requestPointerLock;
    if (typeof request !== 'function') return;
    try {
      const result = request.call(this.canvas) as Promise<void> | void | undefined;
      if (result && typeof (result as PromiseLike<void>).then === 'function') {
        void Promise.resolve(result).catch(() => undefined);
      }
    } catch {
      // Browsers may reject synchronously (for example without a user gesture).
    }
  }

  /**
   * Exit pointer lock when this canvas currently holds it. The programmatic
   * unlock is marked expected so it does not surface as an unexpected unlock.
   */
  releasePointerLock(): void {
    if (this.doc.pointerLockElement !== this.canvas) return;
    const exit = (this.doc as Document & { exitPointerLock?: () => void }).exitPointerLock;
    if (typeof exit !== 'function') return;
    this.expectedUnlock = true;
    try {
      exit.call(this.doc);
    } catch {
      this.expectedUnlock = false;
    }
  }

  private readonly detachHandler = (): void => {
    this.detach();
  };

  private readonly handleContextChange = (current: InputContext): void => {
    if (current !== 'world') {
      this.clearKeys();
      this.releasePointerLock();
    }
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (this.context.current !== 'world') return;
    if (isEditableTarget(event.target)) return;
    const code = event.code;
    if (code === CONTROL_BINDINGS.interact) {
      if (event.repeat || this.pressed.has(code)) return;
      this.pressed.add(code);
      this.onInteract();
      return;
    }
    if (!MOVEMENT_CODES.has(code)) return;
    if (typeof event.preventDefault === 'function') event.preventDefault();
    this.pressed.add(code);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    if (this.context.current !== 'world') return;
    this.pressed.delete(event.code);
  };

  private readonly handleBlur = (): void => {
    this.clearKeys();
    this.releasePointerLock();
  };

  private readonly handleVisibilityChange = (): void => {
    if (this.doc.visibilityState === 'hidden' || this.doc.hidden === true) {
      this.clearKeys();
      this.releasePointerLock();
    }
  };

  private readonly handleMouseMove = (event: MouseEvent): void => {
    if (this.context.current !== 'world') return;
    if (this.doc.pointerLockElement !== this.canvas) return;
    const look = applyMouseLook(0, 0, event.movementX, event.movementY, this.getSensitivity());
    this.onLook(look.yaw, look.pitch);
  };

  private readonly handlePointerLockChange = (): void => {
    const nowLocked = this.doc.pointerLockElement === this.canvas;
    const wasLocked = this.locked;
    this.locked = nowLocked;
    if (nowLocked) {
      this.expectedUnlock = false;
      if (this.context.current !== 'world') this.releasePointerLock();
      return;
    }
    if (!wasLocked) return;
    this.clearKeys();
    const expected = this.expectedUnlock;
    this.expectedUnlock = false;
    if (!expected && this.context.current === 'world') {
      this.onUnexpectedPointerUnlock?.();
    }
  };
}
