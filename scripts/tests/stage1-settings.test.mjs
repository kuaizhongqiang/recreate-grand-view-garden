import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  DEFAULT_MOUSE_SENSITIVITY,
  MAX,
  MIN,
  MOUSE_SENSITIVITY_MAX,
  MOUSE_SENSITIVITY_MIN,
  MOUSE_SENSITIVITY_STEP,
  SETTINGS_NOTICES,
  SETTINGS_SCHEMA_VERSION,
  SETTINGS_STORAGE_KEY,
  STEP,
  createSettingsStore,
  isValidMouseSensitivity,
  loadSettings,
  parseStoredSettings,
  resetSettings,
  saveSettings,
} from '../../src/stage1/settings/settings.ts';

const WORLD_ID = 'world-dev-sandbox';
const OTHER_WORLD_ID = 'world-other';
const FIXED_NOW = 1760000000000;
const FIXED_ISO = new Date(FIXED_NOW).toISOString();
const SETTINGS_MODULE_URL = new URL('../../src/stage1/settings/settings.ts', import.meta.url);

function createStorage({ initial = {}, failGet = false, failSet = false, failRemove = false } = {}) {
  const data = new Map(Object.entries(initial));
  const calls = [];
  const faults = { get: failGet, set: failSet, remove: failRemove };
  return {
    data,
    calls,
    faults,
    getItem(key) {
      calls.push({ op: 'get', key });
      if (faults.get) throw new Error('storage get refused');
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      calls.push({ op: 'set', key, value });
      if (faults.set) throw new Error('storage set refused');
      data.set(key, String(value));
    },
    removeItem(key) {
      calls.push({ op: 'remove', key });
      if (faults.remove) throw new Error('storage remove refused');
      data.delete(key);
    },
  };
}

function makeEnvelope(overrides = {}) {
  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    worldId: WORLD_ID,
    settings: { mouseSensitivity: 1.5 },
    updatedAt: FIXED_ISO,
    ...overrides,
  };
}

function encodeEnvelope(overrides = {}) {
  return JSON.stringify(makeEnvelope(overrides));
}

function withMockWindow(value, run) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, writable: true, value });
  try {
    return run();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else delete globalThis.window;
  }
}

test('settings constants match the stage 1 settings contract', () => {
  assert.equal(SETTINGS_SCHEMA_VERSION, 1);
  assert.equal(SETTINGS_STORAGE_KEY, 'gvg.stage1.settings');
  assert.equal(DEFAULT_MOUSE_SENSITIVITY, 1);
  assert.equal(MOUSE_SENSITIVITY_MIN, 0.25);
  assert.equal(MOUSE_SENSITIVITY_MAX, 2.5);
  assert.equal(MOUSE_SENSITIVITY_STEP, 0.05);
  assert.equal(MIN, MOUSE_SENSITIVITY_MIN);
  assert.equal(MAX, MOUSE_SENSITIVITY_MAX);
  assert.equal(STEP, MOUSE_SENSITIVITY_STEP);
  assert.ok(DEFAULT_MOUSE_SENSITIVITY >= MOUSE_SENSITIVITY_MIN);
  assert.ok(DEFAULT_MOUSE_SENSITIVITY <= MOUSE_SENSITIVITY_MAX);
  const stepsFromMin = (DEFAULT_MOUSE_SENSITIVITY - MOUSE_SENSITIVITY_MIN) / MOUSE_SENSITIVITY_STEP;
  assert.ok(Math.abs(stepsFromMin - Math.round(stepsFromMin)) < 1e-9);
});

test('isValidMouseSensitivity accepts only finite numbers inside the slider range', () => {
  for (const value of [0.25, 0.3, 1, 1.05, 2.5]) assert.equal(isValidMouseSensitivity(value), true);
  for (const value of [0.249999, 2.500001, -1, 0, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, '1', null, undefined, {}]) {
    assert.equal(isValidMouseSensitivity(value), false);
  }
});

test('parseStoredSettings treats missing or blank storage as a clean default', () => {
  for (const raw of [null, undefined, '', '   ', '\n\t']) {
    assert.deepEqual(parseStoredSettings(raw, WORLD_ID), {
      settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
      notice: null,
      needsReset: false,
    });
  }
});

test('parseStoredSettings accepts a strict envelope and the inclusive sensitivity bounds', () => {
  assert.deepEqual(parseStoredSettings(encodeEnvelope({ settings: { mouseSensitivity: 1.85 } }), WORLD_ID), {
    settings: { mouseSensitivity: 1.85 },
    notice: null,
    needsReset: false,
  });
  for (const boundary of [MOUSE_SENSITIVITY_MIN, MOUSE_SENSITIVITY_MAX]) {
    assert.deepEqual(
      parseStoredSettings(encodeEnvelope({ settings: { mouseSensitivity: boundary } }), WORLD_ID),
      { settings: { mouseSensitivity: boundary }, notice: null, needsReset: false },
    );
  }
});

test('parseStoredSettings rejects malformed JSON and non-object payloads with a recoverable notice', () => {
  for (const raw of ['{', 'not json', 'null', '[]', '"text"', '42', 'true']) {
    const result = parseStoredSettings(raw, WORLD_ID);
    assert.deepEqual(result.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
    assert.equal(result.needsReset, true);
    assert.equal(result.notice, SETTINGS_NOTICES.corrupt);
    assert.match(result.notice, /已恢复默认设置/);
  }
});

test('parseStoredSettings rejects missing or unsupported schema versions', () => {
  for (const schemaVersion of [0, 2, 99, '1', null, true]) {
    const result = parseStoredSettings(encodeEnvelope({ schemaVersion }), WORLD_ID);
    assert.deepEqual(result.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
    assert.equal(result.needsReset, true);
    assert.equal(result.notice, SETTINGS_NOTICES.unsupportedVersion);
    assert.match(result.notice, /版本/);
  }
  const missing = makeEnvelope();
  delete missing.schemaVersion;
  const missingResult = parseStoredSettings(JSON.stringify(missing), WORLD_ID);
  assert.equal(missingResult.needsReset, true);
  assert.deepEqual(missingResult.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
  assert.equal(missingResult.notice, SETTINGS_NOTICES.invalidFormat);
});

test('parseStoredSettings rejects envelopes with missing or extra fields', () => {
  for (const field of ['worldId', 'settings', 'updatedAt']) {
    const candidate = makeEnvelope();
    delete candidate[field];
    const result = parseStoredSettings(JSON.stringify(candidate), WORLD_ID);
    assert.deepEqual(result.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
    assert.equal(result.needsReset, true);
    assert.equal(result.notice, SETTINGS_NOTICES.invalidFormat);
  }
  const extraResult = parseStoredSettings(JSON.stringify({ ...makeEnvelope(), debug: true }), WORLD_ID);
  assert.equal(extraResult.needsReset, true);
  assert.deepEqual(extraResult.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
  assert.equal(extraResult.notice, SETTINGS_NOTICES.invalidFormat);
});

test('parseStoredSettings rejects a record that belongs to another world', () => {
  const result = parseStoredSettings(encodeEnvelope({ worldId: OTHER_WORLD_ID }), WORLD_ID);
  assert.deepEqual(result.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
  assert.equal(result.needsReset, true);
  assert.equal(result.notice, SETTINGS_NOTICES.worldMismatch);
  assert.match(result.notice, /当前内容环境/);
});

test('parseStoredSettings rejects a missing or unreadable updatedAt timestamp', () => {
  for (const updatedAt of ['', '   ', 'not-a-date', 123, null, {}, []]) {
    const result = parseStoredSettings(encodeEnvelope({ updatedAt }), WORLD_ID);
    assert.deepEqual(result.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
    assert.equal(result.needsReset, true);
    assert.equal(result.notice, SETTINGS_NOTICES.invalidTimestamp);
  }
});

test('parseStoredSettings rejects out-of-range, non-finite and non-numeric sensitivity values', () => {
  const badValues = [0, 0.2499, 2.5001, -1, 100, '1.5', null, true, {}, []];
  for (const value of badValues) {
    const result = parseStoredSettings(encodeEnvelope({ settings: { mouseSensitivity: value } }), WORLD_ID);
    assert.deepEqual(result.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
    assert.equal(result.needsReset, true);
    assert.equal(result.notice, SETTINGS_NOTICES.invalidSensitivity);
  }
  const overflow = encodeEnvelope().replace('"mouseSensitivity":1.5', '"mouseSensitivity":1e999');
  const overflowResult = parseStoredSettings(overflow, WORLD_ID);
  assert.equal(overflowResult.needsReset, true);
  assert.equal(overflowResult.notice, SETTINGS_NOTICES.invalidSensitivity);
  assert.deepEqual(overflowResult.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
});

test('parseStoredSettings rejects missing, extra or non-object settings fields', () => {
  const candidates = [{}, { mouseSensitivity: 1.5, invertY: true }, { sensitivity: 1.5 }, null, [], 'value'];
  for (const settings of candidates) {
    const result = parseStoredSettings(encodeEnvelope({ settings }), WORLD_ID);
    assert.deepEqual(result.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
    assert.equal(result.needsReset, true);
    assert.equal(result.notice, SETTINGS_NOTICES.invalidOptions);
  }
});

test('loadSettings returns a clean default with no notice when storage is empty', () => {
  const storage = createStorage();
  const state = loadSettings(WORLD_ID, storage, () => FIXED_NOW);
  assert.deepEqual(state, {
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    notice: null,
    status: 'default',
  });
  assert.deepEqual(storage.calls, [{ op: 'get', key: SETTINGS_STORAGE_KEY }]);
});

test('loadSettings loads a valid persisted envelope without rewriting it', () => {
  const storage = createStorage({
    initial: { [SETTINGS_STORAGE_KEY]: encodeEnvelope({ settings: { mouseSensitivity: 1.75 } }) },
  });
  const state = loadSettings(WORLD_ID, storage, () => FIXED_NOW);
  assert.deepEqual(state, { settings: { mouseSensitivity: 1.75 }, notice: null, status: 'loaded' });
  assert.equal(storage.calls.filter((call) => call.op === 'set').length, 0);
});

test('loadSettings recovers corrupt storage by writing clean defaults for the current world', () => {
  const storage = createStorage({ initial: { [SETTINGS_STORAGE_KEY]: '{broken' } });
  const state = loadSettings(WORLD_ID, storage, () => FIXED_NOW);
  assert.deepEqual(state, {
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    notice: SETTINGS_NOTICES.corrupt,
    status: 'recovered',
  });
  const writes = storage.calls.filter((call) => call.op === 'set');
  assert.equal(writes.length, 1);
  assert.equal(writes[0].key, SETTINGS_STORAGE_KEY);
  assert.deepEqual(JSON.parse(writes[0].value), {
    schemaVersion: 1,
    worldId: WORLD_ID,
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    updatedAt: FIXED_ISO,
  });
  assert.deepEqual(Object.keys(JSON.parse(writes[0].value)).sort(), ['schemaVersion', 'settings', 'updatedAt', 'worldId']);
  assert.deepEqual(Object.keys(JSON.parse(writes[0].value).settings), ['mouseSensitivity']);
  const again = loadSettings(WORLD_ID, storage, () => FIXED_NOW);
  assert.deepEqual(again, {
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    notice: null,
    status: 'loaded',
  });
});

test('loadSettings repairs a future-version record with a current-schema default envelope', () => {
  const storage = createStorage({ initial: { [SETTINGS_STORAGE_KEY]: encodeEnvelope({ schemaVersion: 2 }) } });
  const state = loadSettings(WORLD_ID, storage, () => FIXED_NOW);
  assert.equal(state.status, 'recovered');
  assert.equal(state.notice, SETTINGS_NOTICES.unsupportedVersion);
  const stored = JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY));
  assert.equal(stored.schemaVersion, SETTINGS_SCHEMA_VERSION);
  assert.equal(stored.worldId, WORLD_ID);
  assert.deepEqual(stored.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
});

test('loadSettings reports unavailable storage and falls back to defaults when reading throws', () => {
  const storage = createStorage({ initial: { [SETTINGS_STORAGE_KEY]: encodeEnvelope() }, failGet: true });
  const state = loadSettings(WORLD_ID, storage, () => FIXED_NOW);
  assert.deepEqual(state, {
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    notice: SETTINGS_NOTICES.storageUnavailable,
    status: 'unavailable',
  });
  assert.equal(storage.calls.some((call) => call.op === 'set'), false);
  assert.ok(state.notice.includes('本地存储不可用'));
});

test('loadSettings keeps both the recovery and the write failure in its notice', () => {
  const storage = createStorage({ initial: { [SETTINGS_STORAGE_KEY]: '{broken' }, failSet: true });
  const state = loadSettings(WORLD_ID, storage, () => FIXED_NOW);
  assert.equal(state.status, 'unavailable');
  assert.deepEqual(state.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
  assert.equal(state.notice, `${SETTINGS_NOTICES.corrupt}${SETTINGS_NOTICES.repairFailedSuffix}`);
  assert.match(state.notice, /已恢复默认设置/);
  assert.match(state.notice, /无法写入/);
  assert.equal(storage.data.get(SETTINGS_STORAGE_KEY), '{broken');
});

test('loadSettings uses window.localStorage when no storage is injected', () => {
  const storage = createStorage({
    initial: { [SETTINGS_STORAGE_KEY]: encodeEnvelope({ settings: { mouseSensitivity: 2.1 } }) },
  });
  const state = withMockWindow({ localStorage: storage }, () => loadSettings(WORLD_ID));
  assert.deepEqual(state, { settings: { mouseSensitivity: 2.1 }, notice: null, status: 'loaded' });
});

test('loadSettings survives a throwing window.localStorage getter', () => {
  const windowStub = {};
  Object.defineProperty(windowStub, 'localStorage', {
    configurable: true,
    get() { throw new Error('SecurityError: storage blocked'); },
  });
  const state = withMockWindow(windowStub, () => loadSettings(WORLD_ID, undefined, () => FIXED_NOW));
  assert.equal(state.status, 'unavailable');
  assert.deepEqual(state.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
  assert.equal(state.notice, SETTINGS_NOTICES.storageUnavailable);
  const saved = withMockWindow(windowStub, () => saveSettings(WORLD_ID, { mouseSensitivity: 1.4 }, undefined, () => FIXED_NOW));
  assert.equal(saved.ok, false);
  assert.equal(saved.state.settings.mouseSensitivity, 1.4);
  assert.equal(saved.state.notice, SETTINGS_NOTICES.saveFailed);
  const reset = withMockWindow(windowStub, () => resetSettings(WORLD_ID, undefined, () => FIXED_NOW));
  assert.deepEqual(reset.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
  assert.equal(reset.status, 'unavailable');
  assert.equal(reset.notice, SETTINGS_NOTICES.resetUnsaved);
});

test('saveSettings writes only the strict versioned envelope under the one settings key', () => {
  const storage = createStorage();
  const result = saveSettings(WORLD_ID, { mouseSensitivity: 1.85 }, storage, () => FIXED_NOW);
  assert.deepEqual(result, {
    ok: true,
    state: { settings: { mouseSensitivity: 1.85 }, notice: null, status: 'saved' },
  });
  assert.deepEqual([...storage.data.keys()], [SETTINGS_STORAGE_KEY]);
  assert.equal(storage.calls.length, 1);
  assert.equal(storage.calls[0].op, 'set');
  assert.equal(storage.calls[0].key, SETTINGS_STORAGE_KEY);
  const stored = JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY));
  assert.deepEqual(stored, {
    schemaVersion: 1,
    worldId: WORLD_ID,
    settings: { mouseSensitivity: 1.85 },
    updatedAt: FIXED_ISO,
  });
  assert.deepEqual(Object.keys(stored).sort(), ['schemaVersion', 'settings', 'updatedAt', 'worldId']);
  assert.deepEqual(Object.keys(stored.settings), ['mouseSensitivity']);
});

test('saveSettings round-trips through a fresh load and refreshes updatedAt', () => {
  const storage = createStorage();
  saveSettings(WORLD_ID, { mouseSensitivity: 2.35 }, storage, () => FIXED_NOW);
  assert.deepEqual(loadSettings(WORLD_ID, storage, () => FIXED_NOW), {
    settings: { mouseSensitivity: 2.35 },
    notice: null,
    status: 'loaded',
  });
  const later = FIXED_NOW + 60000;
  saveSettings(WORLD_ID, { mouseSensitivity: 0.75 }, storage, () => later);
  assert.deepEqual(loadSettings(WORLD_ID, storage, () => later).settings, { mouseSensitivity: 0.75 });
  assert.equal(JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY)).updatedAt, new Date(later).toISOString());
});

test('saveSettings keeps the value for the session and warns when writing fails', () => {
  const storage = createStorage({ failSet: true });
  const result = saveSettings(WORLD_ID, { mouseSensitivity: 2.2 }, storage, () => FIXED_NOW);
  assert.equal(result.ok, false);
  assert.deepEqual(result.state, {
    settings: { mouseSensitivity: 2.2 },
    notice: SETTINGS_NOTICES.saveFailed,
    status: 'unavailable',
  });
  assert.match(result.state.notice, /本次会话/);
  assert.equal(storage.data.size, 0);
});

test('saveSettings reports a session-only warning when no storage exists', () => {
  const result = withMockWindow(undefined, () => saveSettings(WORLD_ID, { mouseSensitivity: 1.5 }, undefined, () => FIXED_NOW));
  assert.equal(result.ok, false);
  assert.equal(result.state.status, 'unavailable');
  assert.equal(result.state.settings.mouseSensitivity, 1.5);
  assert.equal(result.state.notice, SETTINGS_NOTICES.saveFailed);
});

test('saveSettings rejects invalid settings without touching storage', () => {
  const candidates = [
    { mouseSensitivity: Number.NaN },
    { mouseSensitivity: Number.POSITIVE_INFINITY },
    { mouseSensitivity: 0.24 },
    { mouseSensitivity: 2.51 },
    { mouseSensitivity: '1.5' },
    { mouseSensitivity: 1.5, invertY: true },
    {},
    null,
  ];
  for (const candidate of candidates) {
    const storage = createStorage();
    const result = saveSettings(WORLD_ID, candidate, storage, () => FIXED_NOW);
    assert.equal(result.ok, false);
    assert.deepEqual(result.state.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
    assert.equal(result.state.status, 'unavailable');
    assert.equal(result.state.notice, SETTINGS_NOTICES.invalidSettings);
    assert.equal(storage.calls.length, 0);
  }
});

test('saveSettings refuses to write an unrepresentable timestamp', () => {
  const storage = createStorage();
  const result = saveSettings(WORLD_ID, { mouseSensitivity: 1.5 }, storage, () => Number.NaN);
  assert.equal(result.ok, false);
  assert.equal(storage.data.size, 0);
  assert.equal(result.state.status, 'unavailable');
  assert.equal(result.state.notice, SETTINGS_NOTICES.saveFailed);
});

test('resetSettings restores the default and removes the stored override', () => {
  const storage = createStorage();
  saveSettings(WORLD_ID, { mouseSensitivity: 2.4 }, storage, () => FIXED_NOW);
  storage.calls.length = 0;
  const state = resetSettings(WORLD_ID, storage, () => FIXED_NOW);
  assert.deepEqual(state, {
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    notice: SETTINGS_NOTICES.resetDone,
    status: 'reset',
  });
  assert.equal(storage.data.has(SETTINGS_STORAGE_KEY), false);
  assert.deepEqual(storage.calls, [{ op: 'remove', key: SETTINGS_STORAGE_KEY }]);
  assert.deepEqual(loadSettings(WORLD_ID, storage, () => FIXED_NOW), {
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    notice: null,
    status: 'default',
  });
});

test('resetSettings writes a clean default envelope when removal is refused', () => {
  const storage = createStorage({ failRemove: true });
  saveSettings(WORLD_ID, { mouseSensitivity: 2.0 }, storage, () => FIXED_NOW);
  storage.calls.length = 0;
  const state = resetSettings(WORLD_ID, storage, () => FIXED_NOW);
  assert.equal(state.status, 'reset');
  assert.equal(state.notice, SETTINGS_NOTICES.resetDone);
  assert.deepEqual(state.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
  assert.deepEqual(storage.calls.map((call) => call.op), ['remove', 'set']);
  assert.deepEqual(JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY)), {
    schemaVersion: 1,
    worldId: WORLD_ID,
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    updatedAt: FIXED_ISO,
  });
  assert.equal(loadSettings(WORLD_ID, storage, () => FIXED_NOW).status, 'loaded');
});

test('resetSettings keeps the session default and a readable notice when storage refuses everything', () => {
  const storage = createStorage({
    initial: { [SETTINGS_STORAGE_KEY]: encodeEnvelope({ settings: { mouseSensitivity: 2 } }) },
    failRemove: true,
    failSet: true,
  });
  const state = resetSettings(WORLD_ID, storage, () => FIXED_NOW);
  assert.deepEqual(state, {
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    notice: SETTINGS_NOTICES.resetUnsaved,
    status: 'unavailable',
  });
  assert.match(state.notice, /已恢复默认鼠标灵敏度/);
  assert.match(state.notice, /无法写入/);
  assert.equal(JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY)).settings.mouseSensitivity, 2);
});

test('resetSettings still resets the session default when no storage exists', () => {
  const state = withMockWindow(undefined, () => resetSettings(WORLD_ID, undefined, () => FIXED_NOW));
  assert.deepEqual(state, {
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    notice: SETTINGS_NOTICES.resetUnsaved,
    status: 'unavailable',
  });
  const loaded = withMockWindow(undefined, () => loadSettings(WORLD_ID, undefined, () => FIXED_NOW));
  assert.equal(loaded.status, 'unavailable');
  assert.equal(loaded.notice, SETTINGS_NOTICES.storageUnavailable);
});

test('createSettingsStore starts from defaults before load', () => {
  const store = createSettingsStore(WORLD_ID, { storage: createStorage() });
  assert.deepEqual(store.getState(), {
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    notice: null,
    status: 'default',
  });
});

test('store.load reads storage, returns the state and notifies subscribers once', () => {
  const storage = createStorage({
    initial: { [SETTINGS_STORAGE_KEY]: encodeEnvelope({ settings: { mouseSensitivity: 1.35 } }) },
  });
  const store = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  const seen = [];
  const unsubscribe = store.subscribe((state) => seen.push(state));
  const loaded = store.load();
  assert.deepEqual(loaded, { settings: { mouseSensitivity: 1.35 }, notice: null, status: 'loaded' });
  assert.deepEqual(store.getState(), loaded);
  assert.equal(seen.length, 1);
  assert.deepEqual(seen[0], loaded);
  unsubscribe();
});

test('store.load recovers corrupt data and persists the clean default for the next refresh', () => {
  const storage = createStorage({ initial: { [SETTINGS_STORAGE_KEY]: '{"schemaVersion":9}' } });
  const store = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  const state = store.load();
  assert.equal(state.status, 'recovered');
  assert.equal(state.notice, SETTINGS_NOTICES.unsupportedVersion);
  assert.deepEqual(state.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
  const refreshed = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  assert.deepEqual(refreshed.load(), {
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    notice: null,
    status: 'loaded',
  });
});

test('store.subscribe notifies on every publish and unsubscribe is safe and idempotent', () => {
  const storage = createStorage();
  const store = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  store.load();
  const first = [];
  const second = [];
  const unsubscribeFirst = store.subscribe((state) => first.push(state));
  const unsubscribeSecond = store.subscribe((state) => second.push(state));
  assert.equal(first.length, 0);
  assert.equal(second.length, 0);
  store.setMouseSensitivity(1.25);
  store.restoreDefaults();
  assert.equal(first.length, 2);
  assert.equal(second.length, 2);
  assert.deepEqual(first.map((state) => state.status), ['saved', 'reset']);
  assert.deepEqual(first.map((state) => state.settings.mouseSensitivity), [1.25, 1]);
  unsubscribeFirst();
  unsubscribeFirst();
  store.setMouseSensitivity(1.45);
  assert.equal(first.length, 2);
  assert.equal(second.length, 3);
  assert.equal(second[2].settings.mouseSensitivity, 1.45);
  unsubscribeSecond();
  store.setMouseSensitivity(1.55);
  assert.equal(second.length, 3);
  assert.throws(() => store.subscribe(null), TypeError);
});

test('a throwing subscriber does not block other subscribers or the store update', () => {
  const storage = createStorage();
  const store = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  const seen = [];
  store.subscribe(() => { throw new Error('listener failed'); });
  store.subscribe((state) => seen.push(state));
  const state = store.setMouseSensitivity(1.6);
  assert.equal(state.settings.mouseSensitivity, 1.6);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].settings.mouseSensitivity, 1.6);
  assert.deepEqual(store.getState().settings, { mouseSensitivity: 1.6 });
});

test('store.getState returns a copy that cannot mutate the stored settings', () => {
  const storage = createStorage();
  const store = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  store.load();
  const snapshot = store.getState();
  snapshot.settings.mouseSensitivity = 2.4;
  snapshot.notice = 'tampered';
  snapshot.status = 'unavailable';
  assert.deepEqual(store.getState(), {
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    notice: null,
    status: 'default',
  });
  const seen = [];
  store.subscribe((state) => {
    state.settings.mouseSensitivity = 2.4;
    seen.push(state);
  });
  const returned = store.setMouseSensitivity(1.2);
  assert.equal(store.getState().settings.mouseSensitivity, 1.2);
  assert.equal(returned.settings.mouseSensitivity, 1.2);
  assert.equal(seen.length, 1);
});

test('store.setMouseSensitivity applies a valid value immediately and persists it', () => {
  const storage = createStorage();
  const store = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  store.load();
  const state = store.setMouseSensitivity(1.65);
  assert.deepEqual(state, { settings: { mouseSensitivity: 1.65 }, notice: null, status: 'saved' });
  assert.deepEqual(store.getState(), state);
  const stored = JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY));
  assert.equal(stored.settings.mouseSensitivity, 1.65);
  assert.equal(stored.updatedAt, FIXED_ISO);
  assert.equal(stored.worldId, WORLD_ID);
  assert.equal(stored.schemaVersion, 1);
  const refreshed = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  assert.deepEqual(refreshed.load(), { settings: { mouseSensitivity: 1.65 }, notice: null, status: 'loaded' });
});

test('store.setMouseSensitivity accepts the inclusive slider bounds', () => {
  const storage = createStorage();
  const store = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  store.load();
  assert.equal(store.setMouseSensitivity(MOUSE_SENSITIVITY_MIN).settings.mouseSensitivity, 0.25);
  assert.equal(store.setMouseSensitivity(MOUSE_SENSITIVITY_MAX).settings.mouseSensitivity, 2.5);
  assert.equal(JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY)).settings.mouseSensitivity, 2.5);
});

test('store.setMouseSensitivity ignores invalid values but keeps a readable notice', () => {
  const storage = createStorage();
  const store = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  store.load();
  store.setMouseSensitivity(1.4);
  const writesBefore = storage.calls.filter((call) => call.op === 'set').length;
  const badValues = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0.24, 2.51, '1.4', null, undefined, {}];
  const seen = [];
  store.subscribe((state) => seen.push(state));
  for (const value of badValues) {
    const state = store.setMouseSensitivity(value);
    assert.equal(state.settings.mouseSensitivity, 1.4);
    assert.equal(state.notice, SETTINGS_NOTICES.sensitivityOutOfRange);
    assert.match(state.notice, /0\.25/);
    assert.match(state.notice, /2\.50/);
    assert.equal(state.status, 'saved');
    assert.deepEqual(store.getState(), state);
  }
  assert.equal(storage.calls.filter((call) => call.op === 'set').length, writesBefore);
  assert.equal(seen.length, badValues.length);
  assert.equal(JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY)).settings.mouseSensitivity, 1.4);
  const recovered = store.setMouseSensitivity(1.45);
  assert.equal(recovered.notice, null);
  assert.equal(recovered.status, 'saved');
});

test('store.setMouseSensitivity keeps the new value in memory when the write fails', () => {
  const storage = createStorage();
  const store = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  store.load();
  store.setMouseSensitivity(1.4);
  storage.faults.set = true;
  const seen = [];
  store.subscribe((state) => seen.push(state));
  const state = store.setMouseSensitivity(1.9);
  assert.deepEqual(state, {
    settings: { mouseSensitivity: 1.9 },
    notice: SETTINGS_NOTICES.saveFailed,
    status: 'unavailable',
  });
  assert.match(state.notice, /本次会话/);
  assert.deepEqual(store.getState().settings, { mouseSensitivity: 1.9 });
  assert.equal(seen.length, 1);
  assert.equal(JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY)).settings.mouseSensitivity, 1.4);
  storage.faults.set = false;
  const saved = store.setMouseSensitivity(1.95);
  assert.deepEqual(saved, { settings: { mouseSensitivity: 1.95 }, notice: null, status: 'saved' });
  assert.equal(JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY)).settings.mouseSensitivity, 1.95);
});

test('store.restoreDefaults resets memory and storage to the default', () => {
  const storage = createStorage();
  const store = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  store.load();
  store.setMouseSensitivity(2.2);
  const seen = [];
  store.subscribe((state) => seen.push(state));
  const state = store.restoreDefaults();
  assert.deepEqual(state, {
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    notice: SETTINGS_NOTICES.resetDone,
    status: 'reset',
  });
  assert.deepEqual(store.getState(), state);
  assert.equal(seen.length, 1);
  assert.equal(storage.data.has(SETTINGS_STORAGE_KEY), false);
  const refreshed = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  assert.deepEqual(refreshed.load(), {
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    notice: null,
    status: 'default',
  });
});

test('store.restoreDefaults still resets memory with a notice when storage is unusable', () => {
  const storage = createStorage({ failGet: true, failSet: true, failRemove: true });
  const store = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  const loaded = store.load();
  assert.equal(loaded.status, 'unavailable');
  assert.equal(loaded.notice, SETTINGS_NOTICES.storageUnavailable);
  assert.equal(store.getState().notice, SETTINGS_NOTICES.storageUnavailable);
  store.setMouseSensitivity(1.7);
  assert.deepEqual(store.getState().settings, { mouseSensitivity: 1.7 });
  assert.equal(store.getState().status, 'unavailable');
  assert.equal(store.getState().notice, SETTINGS_NOTICES.saveFailed);
  const reset = store.restoreDefaults();
  assert.deepEqual(reset.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
  assert.equal(reset.status, 'unavailable');
  assert.equal(reset.notice, SETTINGS_NOTICES.resetUnsaved);
  assert.deepEqual(store.getState(), reset);
});

test('store.restoreDefaults falls back to a clean default envelope when removal is refused', () => {
  const storage = createStorage();
  const store = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  store.load();
  store.setMouseSensitivity(2.0);
  storage.faults.remove = true;
  const state = store.restoreDefaults();
  assert.equal(state.status, 'reset');
  assert.equal(state.notice, SETTINGS_NOTICES.resetDone);
  assert.deepEqual(JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY)), {
    schemaVersion: 1,
    worldId: WORLD_ID,
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    updatedAt: FIXED_ISO,
  });
  assert.deepEqual(store.getState().settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
});

test('the store stays usable when the window.localStorage getter throws', () => {
  const windowStub = {};
  Object.defineProperty(windowStub, 'localStorage', {
    configurable: true,
    get() { throw new Error('storage blocked'); },
  });
  withMockWindow(windowStub, () => {
    const store = createSettingsStore(WORLD_ID);
    assert.deepEqual(store.load(), {
      settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
      notice: SETTINGS_NOTICES.storageUnavailable,
      status: 'unavailable',
    });
    const adjusted = store.setMouseSensitivity(1.4);
    assert.deepEqual(adjusted.settings, { mouseSensitivity: 1.4 });
    assert.equal(adjusted.notice, SETTINGS_NOTICES.saveFailed);
    assert.equal(adjusted.status, 'unavailable');
    assert.deepEqual(store.getState().settings, { mouseSensitivity: 1.4 });
    const reset = store.restoreDefaults();
    assert.deepEqual(reset.settings, { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY });
    assert.equal(reset.notice, SETTINGS_NOTICES.resetUnsaved);
    assert.equal(reset.status, 'unavailable');
  });
});

test('the store uses window.localStorage by default', () => {
  const storage = createStorage({
    initial: { [SETTINGS_STORAGE_KEY]: encodeEnvelope({ settings: { mouseSensitivity: 0.8 } }) },
  });
  withMockWindow({ localStorage: storage }, () => {
    const store = createSettingsStore(WORLD_ID);
    assert.equal(store.load().settings.mouseSensitivity, 0.8);
    store.setMouseSensitivity(0.85);
    assert.equal(JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY)).settings.mouseSensitivity, 0.85);
  });
});

test('clearing local storage returns a new store to clean defaults without a notice', () => {
  const storage = createStorage();
  const first = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  first.load();
  first.setMouseSensitivity(2.0);
  storage.data.clear();
  const second = createSettingsStore(WORLD_ID, { storage, now: () => FIXED_NOW });
  assert.deepEqual(second.load(), {
    settings: { mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY },
    notice: null,
    status: 'default',
  });
});

test('the settings module performs no network access and never touches cookies', () => {
  const source = readFileSync(SETTINGS_MODULE_URL, 'utf8');
  assert.doesNotMatch(source, /\bfetch\s*\(/);
  assert.doesNotMatch(source, /\bXMLHttpRequest\b/);
  assert.doesNotMatch(source, /\bWebSocket\b/);
  assert.doesNotMatch(source, /https?:\/\//);
  assert.doesNotMatch(source, /document\.cookie/);
  assert.match(source, /SETTINGS_STORAGE_KEY/);
});
