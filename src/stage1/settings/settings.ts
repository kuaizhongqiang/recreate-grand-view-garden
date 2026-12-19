/**
 * Stage 1 local settings: a versioned storage envelope, strict parsing, a
 * recoverable fallback path and a tiny observable store.
 *
 * Only the presentation preference (mouse sensitivity) is persisted here.
 * Scene, player and interaction progress are session state and are never
 * written to storage. The module has no imports and performs no network I/O.
 */

export const SETTINGS_SCHEMA_VERSION = 1 as const;
export const SETTINGS_STORAGE_KEY = 'gvg.stage1.settings';
export const DEFAULT_MOUSE_SENSITIVITY = 1;
export const MOUSE_SENSITIVITY_MIN = 0.25;
export const MOUSE_SENSITIVITY_MAX = 2.5;
export const MOUSE_SENSITIVITY_STEP = 0.05;

/** Short aliases for the slider bounds named in the stage 1 interface contract. */
export const MIN = MOUSE_SENSITIVITY_MIN;
export const MAX = MOUSE_SENSITIVITY_MAX;
export const STEP = MOUSE_SENSITIVITY_STEP;

export interface Stage1Settings {
  mouseSensitivity: number;
}

/** The subset of the Web Storage API that settings code is allowed to use. */
export interface SettingsStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SettingsEnvelope {
  schemaVersion: typeof SETTINGS_SCHEMA_VERSION;
  worldId: string;
  settings: Stage1Settings;
  updatedAt: string;
}

export type SettingsStatus = 'loaded' | 'default' | 'recovered' | 'unavailable' | 'saved' | 'reset';

export interface SettingsState {
  settings: Stage1Settings;
  notice: string | null;
  status: SettingsStatus;
}

export interface StoredSettingsParseResult {
  settings: Stage1Settings;
  notice: string | null;
  needsReset: boolean;
}

export interface SettingsSaveResult {
  ok: boolean;
  state: SettingsState;
}

export type SettingsListener = (state: SettingsState) => void;

export interface SettingsStoreOptions {
  storage?: SettingsStorageLike;
  now?: () => number;
}

export interface SettingsStore {
  getState(): SettingsState;
  load(): SettingsState;
  setMouseSensitivity(value: number): SettingsState;
  restoreDefaults(): SettingsState;
  subscribe(listener: SettingsListener): () => void;
}

/** User-facing Chinese notices. They describe recovery and never drop a warning silently. */
export const SETTINGS_NOTICES = Object.freeze({
  corrupt: '本地设置数据已损坏，已恢复默认设置。',
  unsupportedVersion: '本地设置版本不受支持，已恢复默认设置。',
  worldMismatch: '本地设置不属于当前内容环境，已恢复默认设置。',
  invalidFormat: '本地设置格式无效，已恢复默认设置。',
  invalidTimestamp: '本地设置的更新时间无效，已恢复默认设置。',
  invalidOptions: '本地设置包含无效或未知的选项，已恢复默认设置。',
  invalidSensitivity: '本地设置中的鼠标灵敏度无效，已恢复默认设置。',
  storageUnavailable: '本地存储不可用，本次会话使用默认设置，且无法保存更改。',
  repairFailedSuffix: '本地存储暂时无法写入，本次会话仍可使用默认设置。',
  saveFailed: '本地存储暂时无法写入，调整仅在本次会话中生效。',
  resetDone: '已恢复默认鼠标灵敏度。',
  resetUnsaved: '已恢复默认鼠标灵敏度，但本地存储暂时无法写入，本次会话有效。',
  sensitivityOutOfRange: `鼠标灵敏度必须在 ${MOUSE_SENSITIVITY_MIN.toFixed(2)} 到 ${MOUSE_SENSITIVITY_MAX.toFixed(2)} 之间，本次调整未生效。`,
  invalidSettings: '设置值无效，未写入本地存储。',
} as const);

const ENVELOPE_KEYS = ['schemaVersion', 'worldId', 'settings', 'updatedAt'] as const;
const SETTINGS_KEYS = ['mouseSensitivity'] as const;

function defaultSettings(): Stage1Settings {
  return { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY };
}

function createState(settings: Stage1Settings, notice: string | null, status: SettingsStatus): SettingsState {
  return { settings: { mouseSensitivity: settings.mouseSensitivity }, notice, status };
}

function copyState(state: SettingsState): SettingsState {
  return createState(state.settings, state.notice, state.status);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasExactKeys(record: Record<string, unknown>, expected: readonly string[]): boolean {
  const keys = Object.keys(record);
  if (keys.length !== expected.length) return false;
  return expected.every((key) => Object.prototype.hasOwnProperty.call(record, key));
}

/** A valid sensitivity is a finite number inside the inclusive slider bounds. */
export function isValidMouseSensitivity(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= MOUSE_SENSITIVITY_MIN &&
    value <= MOUSE_SENSITIVITY_MAX
  );
}

function isValidUpdatedAt(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && Number.isFinite(Date.parse(value));
}

function invalidParse(notice: string): StoredSettingsParseResult {
  return { settings: defaultSettings(), notice, needsReset: true };
}

/**
 * Parse a raw stored value against the current schema. Missing/blank values are
 * a clean default. Anything else that does not match the strict envelope falls
 * back to defaults with a readable notice and asks the caller to reset storage.
 */
export function parseStoredSettings(raw: string | null, worldId: string): StoredSettingsParseResult {
  if (raw === null || raw === undefined) {
    return { settings: defaultSettings(), notice: null, needsReset: false };
  }
  if (typeof raw !== 'string') {
    return invalidParse(SETTINGS_NOTICES.corrupt);
  }
  if (raw.trim() === '') {
    return { settings: defaultSettings(), notice: null, needsReset: false };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return invalidParse(SETTINGS_NOTICES.corrupt);
  }
  if (!isPlainRecord(parsed)) {
    return invalidParse(SETTINGS_NOTICES.corrupt);
  }
  if (!Object.prototype.hasOwnProperty.call(parsed, 'schemaVersion')) {
    return invalidParse(SETTINGS_NOTICES.invalidFormat);
  }
  if (parsed.schemaVersion !== SETTINGS_SCHEMA_VERSION) {
    return invalidParse(SETTINGS_NOTICES.unsupportedVersion);
  }
  if (!hasExactKeys(parsed, ENVELOPE_KEYS)) {
    return invalidParse(SETTINGS_NOTICES.invalidFormat);
  }
  if (typeof parsed.worldId !== 'string') {
    return invalidParse(SETTINGS_NOTICES.invalidFormat);
  }
  if (parsed.worldId !== worldId) {
    return invalidParse(SETTINGS_NOTICES.worldMismatch);
  }
  if (!isValidUpdatedAt(parsed.updatedAt)) {
    return invalidParse(SETTINGS_NOTICES.invalidTimestamp);
  }
  if (!isPlainRecord(parsed.settings) || !hasExactKeys(parsed.settings, SETTINGS_KEYS)) {
    return invalidParse(SETTINGS_NOTICES.invalidOptions);
  }
  const mouseSensitivity = parsed.settings.mouseSensitivity;
  if (!isValidMouseSensitivity(mouseSensitivity)) {
    return invalidParse(SETTINGS_NOTICES.invalidSensitivity);
  }
  return { settings: { mouseSensitivity }, notice: null, needsReset: false };
}

/** Resolve an explicit storage or the browser's localStorage without ever throwing. */
function resolveStorage(storage?: SettingsStorageLike): SettingsStorageLike | null {
  if (storage) return storage;
  try {
    if (typeof window === 'undefined') return null;
    const candidate = window.localStorage;
    if (
      candidate &&
      typeof candidate.getItem === 'function' &&
      typeof candidate.setItem === 'function' &&
      typeof candidate.removeItem === 'function'
    ) {
      return candidate;
    }
    return null;
  } catch {
    return null;
  }
}

/** Write the strict envelope. Returns false instead of throwing on any storage failure. */
function writeEnvelope(
  storage: SettingsStorageLike,
  worldId: string,
  settings: Stage1Settings,
  now: () => number,
): boolean {
  try {
    const timestamp = new Date(now());
    if (!Number.isFinite(timestamp.getTime())) return false;
    const envelope: SettingsEnvelope = {
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      worldId,
      settings: { mouseSensitivity: settings.mouseSensitivity },
      updatedAt: timestamp.toISOString(),
    };
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

/**
 * Load settings for one world. Missing storage is a clean default; corrupt or
 * foreign records fall back to defaults, attempt to write clean defaults and
 * report either 'recovered' or 'unavailable' with the reason in the notice.
 */
export function loadSettings(
  worldId: string,
  storage?: SettingsStorageLike,
  now: () => number = Date.now,
): SettingsState {
  const target = resolveStorage(storage);
  if (!target) {
    return createState(defaultSettings(), SETTINGS_NOTICES.storageUnavailable, 'unavailable');
  }
  let raw: unknown;
  try {
    raw = target.getItem(SETTINGS_STORAGE_KEY);
  } catch {
    return createState(defaultSettings(), SETTINGS_NOTICES.storageUnavailable, 'unavailable');
  }
  if (raw === null || raw === undefined) {
    return createState(defaultSettings(), null, 'default');
  }
  if (typeof raw === 'string' && raw.trim() === '') {
    return createState(defaultSettings(), null, 'default');
  }
  const parsed = parseStoredSettings(raw as string | null, worldId);
  if (!parsed.needsReset) {
    return createState(parsed.settings, parsed.notice, 'loaded');
  }
  if (writeEnvelope(target, worldId, defaultSettings(), now)) {
    return createState(defaultSettings(), parsed.notice, 'recovered');
  }
  return createState(
    defaultSettings(),
    `${parsed.notice ?? ''}${SETTINGS_NOTICES.repairFailedSuffix}`,
    'unavailable',
  );
}

function normalizeSettings(value: unknown): Stage1Settings | null {
  if (!isPlainRecord(value)) return null;
  if (!hasExactKeys(value, SETTINGS_KEYS)) return null;
  if (!isValidMouseSensitivity(value.mouseSensitivity)) return null;
  return { mouseSensitivity: value.mouseSensitivity };
}

/**
 * Persist a validated settings object. Invalid input is rejected without
 * touching storage. A failed write keeps the requested value in the returned
 * state (for the current session) alongside a readable notice.
 */
export function saveSettings(
  worldId: string,
  settings: Stage1Settings,
  storage?: SettingsStorageLike,
  now: () => number = Date.now,
): SettingsSaveResult {
  const candidate = normalizeSettings(settings);
  if (!candidate) {
    return {
      ok: false,
      state: createState(defaultSettings(), SETTINGS_NOTICES.invalidSettings, 'unavailable'),
    };
  }
  const target = resolveStorage(storage);
  if (!target) {
    return { ok: false, state: createState(candidate, SETTINGS_NOTICES.saveFailed, 'unavailable') };
  }
  if (writeEnvelope(target, worldId, candidate, now)) {
    return { ok: true, state: createState(candidate, null, 'saved') };
  }
  return { ok: false, state: createState(candidate, SETTINGS_NOTICES.saveFailed, 'unavailable') };
}

/**
 * Restore the default sensitivity. Storage is cleared when possible; a storage
 * that refuses removal but accepts a write gets a clean default envelope. If
 * neither works the session still uses the default and the notice says so.
 */
export function resetSettings(
  worldId: string,
  storage?: SettingsStorageLike,
  now: () => number = Date.now,
): SettingsState {
  const defaults = defaultSettings();
  const target = resolveStorage(storage);
  if (!target) {
    return createState(defaults, SETTINGS_NOTICES.resetUnsaved, 'unavailable');
  }
  try {
    target.removeItem(SETTINGS_STORAGE_KEY);
    return createState(defaults, SETTINGS_NOTICES.resetDone, 'reset');
  } catch {
    if (writeEnvelope(target, worldId, defaults, now)) {
      return createState(defaults, SETTINGS_NOTICES.resetDone, 'reset');
    }
    return createState(defaults, SETTINGS_NOTICES.resetUnsaved, 'unavailable');
  }
}

/**
 * Observable settings store. It starts with defaults; call load() to read
 * storage. Subscribers receive a copy after every published change and only
 * after it (subscribe does not invoke the listener immediately).
 */
export function createSettingsStore(worldId: string, options: SettingsStoreOptions = {}): SettingsStore {
  const now = options.now ?? Date.now;
  const storage = options.storage;
  let state: SettingsState = createState(defaultSettings(), null, 'default');
  const listeners = new Set<SettingsListener>();

  const publish = (next: SettingsState): SettingsState => {
    state = createState(next.settings, next.notice, next.status);
    for (const listener of Array.from(listeners)) {
      try {
        listener(copyState(state));
      } catch {
        // A failing subscriber must not block other subscribers or the state update.
      }
    }
    return copyState(state);
  };

  return {
    getState() {
      return copyState(state);
    },
    load() {
      return publish(loadSettings(worldId, storage, now));
    },
    setMouseSensitivity(value: number) {
      if (!isValidMouseSensitivity(value)) {
        return publish(createState(state.settings, SETTINGS_NOTICES.sensitivityOutOfRange, state.status));
      }
      return publish(saveSettings(worldId, { mouseSensitivity: value }, storage, now).state);
    },
    restoreDefaults() {
      return publish(resetSettings(worldId, storage, now));
    },
    subscribe(listener: SettingsListener) {
      if (typeof listener !== 'function') {
        throw new TypeError('Settings store listener must be a function.');
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
