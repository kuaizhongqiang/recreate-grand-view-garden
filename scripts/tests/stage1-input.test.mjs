import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONTROL_BINDINGS,
  CONTROL_GUIDE,
  DEFAULT_MOUSE_SENSITIVITY,
  FirstPersonInput,
  InputContextManager,
  applyMouseLook,
  clampPitch,
  movementFromKeys,
  normalizeYaw,
} from '../../src/stage1/input/input.ts';

function assertClose(actual, expected, tolerance = 1e-9) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

function createEventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, handler) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(handler);
    },
    removeEventListener(type, handler) {
      listeners.get(type)?.delete(handler);
    },
    dispatch(type, event = {}) {
      const payload = event;
      if (payload.type === undefined) payload.type = type;
      for (const handler of [...(listeners.get(type) ?? [])]) handler(payload);
      return payload;
    },
    listenerCount(type) {
      return listeners.get(type)?.size ?? 0;
    },
  };
}

function createFakeDocument() {
  return {
    ...createEventTarget(),
    pointerLockElement: null,
    visibilityState: 'visible',
    hidden: false,
    exitCalls: 0,
    autoDispatchUnlock: true,
    exitPointerLock() {
      this.exitCalls += 1;
      this.pointerLockElement = null;
      if (this.autoDispatchUnlock) this.dispatch('pointerlockchange', { type: 'pointerlockchange' });
    },
  };
}

function createFakeCanvas(doc) {
  return {
    ownerDocument: doc,
    requestCalls: 0,
    requestPointerLockImpl: null,
    requestPointerLock() {
      this.requestCalls += 1;
      return this.requestPointerLockImpl ? this.requestPointerLockImpl() : undefined;
    },
  };
}

function createHarness(options = {}) {
  const win = createEventTarget();
  const doc = createFakeDocument();
  const canvas = createFakeCanvas(doc);
  const context = new InputContextManager(options.contextBase ?? 'world');
  const calls = { look: [], interact: 0, unexpected: 0 };
  const sensitivity = { value: 1 };
  const input = new FirstPersonInput({
    canvas,
    context,
    target: win,
    document: doc,
    getSensitivity: () => sensitivity.value,
    onLook: (yawDelta, pitchDelta) => {
      calls.look.push({ yawDelta, pitchDelta });
    },
    onInteract: () => {
      calls.interact += 1;
    },
    onUnexpectedPointerUnlock: () => {
      calls.unexpected += 1;
    },
  });
  return { win, doc, canvas, context, input, calls, sensitivity };
}

function key(code, extra = {}) {
  return {
    type: 'keydown',
    code,
    repeat: false,
    target: null,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    defaultPrevented: false,
    preventDefault() {
      this.defaultPrevented = true;
    },
    ...extra,
  };
}

function pointerLockChange(doc) {
  doc.dispatch('pointerlockchange', { type: 'pointerlockchange' });
}

function grantLock(env) {
  env.doc.pointerLockElement = env.canvas;
  pointerLockChange(env.doc);
}

function loseLock(env) {
  env.doc.pointerLockElement = null;
  pointerLockChange(env.doc);
}

test('control bindings, help guide and mouse sensitivity constants match the contract', () => {
  assert.equal(DEFAULT_MOUSE_SENSITIVITY, 0.0022);
  assert.deepEqual(CONTROL_BINDINGS, {
    forward: 'KeyW',
    back: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    interact: 'KeyE',
  });
  assert.ok(Object.isFrozen(CONTROL_BINDINGS));
  assert.ok(Object.isFrozen(CONTROL_GUIDE));
  assert.ok(CONTROL_GUIDE.length >= 5);
  for (const entry of CONTROL_GUIDE) {
    assert.equal(typeof entry.keys, 'string');
    assert.equal(typeof entry.label, 'string');
    assert.ok(entry.keys.trim().length > 0);
    assert.ok(entry.label.trim().length > 0);
    assert.ok(Object.isFrozen(entry));
  }
  const guideText = CONTROL_GUIDE.map((entry) => `${entry.keys} ${entry.label}`).join(' | ');
  for (const token of ['W', 'A', 'S', 'D', 'E', '鼠标', '点击', 'Esc', 'Tab']) {
    assert.ok(guideText.includes(token), `help guide should mention ${token}`);
  }
  assert.ok(CONTROL_GUIDE.some((entry) => entry.keys.includes('鼠标左键') && entry.keys.includes('E')));
  // The WASD entry lists the directions in the same order as the bindings.
  const movementEntry = CONTROL_GUIDE.find((entry) => /W A S D/.test(entry.keys));
  assert.ok(movementEntry);
  assert.equal(movementEntry.keys, 'W A S D');
  const order = ['前进', '左移', '后退', '右移'].map((word) => movementEntry.label.indexOf(word));
  assert.ok(order.every((index) => index >= 0));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.equal(/\p{Extended_Pictographic}/u.test(CONTROL_GUIDE.map((entry) => entry.keys + entry.label).join(' ')), false);
});

test('clampPitch keeps pitch finite and within a symmetric, non-flipping limit', () => {
  assert.equal(clampPitch(0), 0);
  assert.equal(clampPitch(0.75), 0.75);
  assert.equal(clampPitch(-0.5), -0.5);
  assert.equal(clampPitch(10), 1.25);
  assert.equal(clampPitch(-10), -1.25);
  assert.equal(clampPitch(0.5, 0.25), 0.25);
  assert.equal(clampPitch(-0.5, 0.25), -0.25);
  assert.equal(clampPitch(2, 1), 1);
  assert.equal(clampPitch(-2, -1), -1);
  assert.equal(clampPitch(Number.NaN), 0);
  assert.equal(clampPitch(Number.POSITIVE_INFINITY), 1.25);
  assert.equal(clampPitch(Number.NEGATIVE_INFINITY), -1.25);
  assert.equal(clampPitch(2, Number.NaN), 1.25);
  assert.equal(clampPitch(2, Number.POSITIVE_INFINITY), 1.25);
  // A caller-supplied limit can never exceed a right angle.
  assert.equal(clampPitch(100, 99), Math.PI / 2);
  assert.equal(clampPitch(-100, 99), -Math.PI / 2);
  assert.equal(clampPitch(-1, 0), 0);
  assert.equal(Object.is(clampPitch(0, 0), -0), false);
});

test('normalizeYaw wraps finite angles and turns non-finite input into zero', () => {
  assert.equal(normalizeYaw(0), 0);
  assert.equal(normalizeYaw(Math.PI / 2), Math.PI / 2);
  assertClose(normalizeYaw(Math.PI * 2 + 0.25), 0.25);
  assertClose(normalizeYaw(-Math.PI * 2 - 0.25), -0.25);
  assertClose(normalizeYaw(Math.PI * 6), 0, 1e-9);
  assert.equal(normalizeYaw(Number.NaN), 0);
  assert.equal(normalizeYaw(Number.POSITIVE_INFINITY), 0);
  assert.equal(normalizeYaw(Number.NEGATIVE_INFINITY), 0);
  assert.ok(Math.abs(normalizeYaw(1e300)) <= Math.PI);
});

test('applyMouseLook turns right for positive dx, looks down for positive dy, and scales with the multiplier', () => {
  assert.deepEqual(applyMouseLook(0.4, 0.2, 0, 0), { yaw: 0.4, pitch: 0.2 });

  const base = applyMouseLook(0, 0, 100, 50);
  assertClose(base.yaw, -100 * DEFAULT_MOUSE_SENSITIVITY);
  assertClose(base.pitch, -50 * DEFAULT_MOUSE_SENSITIVITY);
  assert.ok(base.yaw < 0, 'moving the mouse right turns yaw right (negative)');
  assert.ok(base.pitch < 0, 'moving the mouse down pitches down');

  const left = applyMouseLook(0, 0, -100, 0);
  assertClose(left.yaw, 100 * DEFAULT_MOUSE_SENSITIVITY);
  const up = applyMouseLook(0, 0, 0, -50);
  assertClose(up.pitch, 50 * DEFAULT_MOUSE_SENSITIVITY);

  const doubled = applyMouseLook(0, 0, 100, 50, 2);
  assertClose(doubled.yaw, base.yaw * 2);
  assertClose(doubled.pitch, base.pitch * 2);
  const halved = applyMouseLook(0, 0, 100, 50, 0.5);
  assertClose(halved.yaw, base.yaw * 0.5);
  assertClose(halved.pitch, base.pitch * 0.5);
  // A zero or negative multiplier cannot invert the controls.
  assert.deepEqual(applyMouseLook(0.3, 0.1, 100, 50, 0), { yaw: 0.3, pitch: 0.1 });
  assert.deepEqual(applyMouseLook(0.3, 0.1, 100, 50, -2), { yaw: 0.3, pitch: 0.1 });

  // Pitch accumulates from the supplied pitch and is clamped at the limit.
  assert.equal(applyMouseLook(0, 1.24, 0, -10000).pitch, 1.25);
  assert.equal(applyMouseLook(0, -1.24, 0, 10000).pitch, -1.25);
  assert.equal(applyMouseLook(0, 5, 0, 0).pitch, 1.25);
  assert.equal(applyMouseLook(0, -5, 0, 0).pitch, -1.25);
  const yawAccumulated = applyMouseLook(1, 0.2, 10, 10);
  assertClose(yawAccumulated.yaw, 1 - 10 * DEFAULT_MOUSE_SENSITIVITY);
  assertClose(yawAccumulated.pitch, 0.2 - 10 * DEFAULT_MOUSE_SENSITIVITY);
});

test('applyMouseLook stays finite for non-finite or extreme inputs', () => {
  assert.deepEqual(applyMouseLook(Number.NaN, Number.NaN, 10, 10), {
    yaw: -10 * DEFAULT_MOUSE_SENSITIVITY,
    pitch: -10 * DEFAULT_MOUSE_SENSITIVITY,
  });
  assert.deepEqual(applyMouseLook(0.5, 0.25, Number.NaN, Number.POSITIVE_INFINITY), { yaw: 0.5, pitch: 0.25 });
  // A non-finite multiplier falls back to the neutral multiplier of one.
  const fallbackMultiplier = applyMouseLook(0, 0, 100, 50, Number.NaN);
  assertClose(fallbackMultiplier.yaw, -100 * DEFAULT_MOUSE_SENSITIVITY);
  assertClose(fallbackMultiplier.pitch, -50 * DEFAULT_MOUSE_SENSITIVITY);

  const extremeCases = [
    [Number.MAX_VALUE, 0, -Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE],
    [Number.MAX_VALUE, 0, Number.MAX_VALUE, -Number.MAX_VALUE, 1],
    [0, 0, Number.MAX_VALUE, Number.MAX_VALUE, 3],
    [-Number.MAX_VALUE, 0, Number.MAX_VALUE, 0, 0.5],
    [0, 0, 1e308, -1e308, 1e308],
  ];
  for (const args of extremeCases) {
    const result = applyMouseLook(...args);
    assert.equal(Number.isFinite(result.yaw), true, `yaw should be finite for ${args.join(', ')}`);
    assert.equal(Number.isFinite(result.pitch), true, `pitch should be finite for ${args.join(', ')}`);
    assert.ok(result.pitch >= -1.25 && result.pitch <= 1.25);
  }
});

test('movementFromKeys maps WASD flags to a normalized local vector and cancels opposites', () => {
  const none = { forward: false, back: false, left: false, right: false };
  assert.deepEqual(movementFromKeys(none), { forward: 0, strafe: 0 });
  assert.deepEqual(movementFromKeys({ ...none, forward: true }), { forward: 1, strafe: 0 });
  assert.deepEqual(movementFromKeys({ ...none, back: true }), { forward: -1, strafe: 0 });
  assert.deepEqual(movementFromKeys({ ...none, left: true }), { forward: 0, strafe: -1 });
  assert.deepEqual(movementFromKeys({ ...none, right: true }), { forward: 0, strafe: 1 });

  assert.deepEqual(movementFromKeys({ ...none, forward: true, back: true }), { forward: 0, strafe: 0 });
  assert.deepEqual(movementFromKeys({ ...none, left: true, right: true }), { forward: 0, strafe: 0 });
  assert.deepEqual(movementFromKeys({ forward: true, back: true, left: true, right: true }), {
    forward: 0,
    strafe: 0,
  });
  assert.deepEqual(movementFromKeys({ ...none, forward: true, back: true, right: true }), {
    forward: 0,
    strafe: 1,
  });

  const forwardRight = movementFromKeys({ ...none, forward: true, right: true });
  assertClose(forwardRight.forward, Math.SQRT1_2);
  assertClose(forwardRight.strafe, Math.SQRT1_2);
  assertClose(Math.hypot(forwardRight.forward, forwardRight.strafe), 1);
  const forwardLeft = movementFromKeys({ ...none, forward: true, left: true });
  assertClose(forwardLeft.forward, Math.SQRT1_2);
  assertClose(forwardLeft.strafe, -Math.SQRT1_2);
  const backLeft = movementFromKeys({ ...none, back: true, left: true });
  assertClose(backLeft.forward, -Math.SQRT1_2);
  assertClose(backLeft.strafe, -Math.SQRT1_2);
  const backRight = movementFromKeys({ ...none, back: true, right: true });
  assertClose(backRight.forward, -Math.SQRT1_2);
  assertClose(backRight.strafe, Math.SQRT1_2);

  // Partial flag objects, null and undefined are tolerated.
  assert.deepEqual(movementFromKeys({ forward: true }), { forward: 1, strafe: 0 });
  assert.deepEqual(movementFromKeys(null), { forward: 0, strafe: 0 });
  assert.deepEqual(movementFromKeys(undefined), { forward: 0, strafe: 0 });

  // Returned vectors are fresh objects.
  const returned = movementFromKeys({ ...none, forward: true });
  returned.forward = 99;
  assert.deepEqual(movementFromKeys({ ...none, forward: true }), { forward: 1, strafe: 0 });
});

test('movementFromKeys also accepts a set of pressed key codes using CONTROL_BINDINGS', () => {
  const set = new Set([CONTROL_BINDINGS.forward, CONTROL_BINDINGS.right, 'KeyQ', 'ShiftLeft']);
  const diagonal = movementFromKeys(set);
  assertClose(diagonal.forward, Math.SQRT1_2);
  assertClose(diagonal.strafe, Math.SQRT1_2);
  assert.deepEqual(movementFromKeys(new Set([CONTROL_BINDINGS.back])), { forward: -1, strafe: 0 });
  assert.deepEqual(movementFromKeys(new Set([CONTROL_BINDINGS.left])), { forward: 0, strafe: -1 });
  assert.deepEqual(movementFromKeys(new Set([CONTROL_BINDINGS.forward, CONTROL_BINDINGS.back])), {
    forward: 0,
    strafe: 0,
  });
  assert.deepEqual(movementFromKeys(new Set()), { forward: 0, strafe: 0 });
  // The returned value does not alias the internal zero constant.
  const zero = movementFromKeys(new Set());
  zero.forward = 5;
  assert.deepEqual(movementFromKeys(new Set()), { forward: 0, strafe: 0 });
});

test('InputContextManager defaults to loading, supports a constructor base, and reports base changes', () => {
  const defaulted = new InputContextManager();
  assert.equal(defaulted.base, 'loading');
  assert.equal(defaulted.current, 'loading');
  const world = new InputContextManager('world');
  assert.equal(world.base, 'world');
  assert.equal(world.current, 'world');

  const seen = [];
  world.subscribe((current) => seen.push(current));
  world.setBase('world');
  assert.deepEqual(seen, []);
  world.push('pause', 'paused');
  world.setBase('loading');
  assert.equal(world.base, 'loading');
  assert.equal(world.current, 'paused', 'the layer stays on top after a base change');
  assert.deepEqual(seen, ['paused']);
  assert.equal(world.pop(), 'loading');
  assert.deepEqual(seen, ['paused', 'loading']);
  world.setBase('world');
  assert.equal(world.current, 'world');
  assert.deepEqual(seen, ['paused', 'loading', 'world']);
});

test('InputContextManager stacks layers, replaces duplicate ids in place, and removes by id', () => {
  const manager = new InputContextManager('world');
  const seen = [];
  manager.subscribe((current) => seen.push(current));

  manager.push('dialogue', 'ui');
  manager.push('pause', 'paused');
  manager.push('help', 'loading');
  assert.equal(manager.current, 'loading');
  assert.deepEqual(seen, ['ui', 'paused', 'loading']);
  for (const snapshot of seen) assert.ok(snapshot !== 'world' || seen.length === 1);

  // Replacing a lower layer in place does not reorder the stack or notify.
  manager.push('dialogue', 'paused');
  assert.equal(manager.current, 'loading');
  assert.deepEqual(seen, ['ui', 'paused', 'loading']);

  // Removing a non-top layer also leaves the current context unchanged.
  assert.equal(manager.remove('dialogue'), true);
  assert.equal(manager.remove('dialogue'), false);
  assert.equal(manager.current, 'loading');
  assert.deepEqual(seen, ['ui', 'paused', 'loading']);

  assert.equal(manager.pop(), 'paused');
  assert.equal(manager.current, 'paused');
  assert.deepEqual(seen, ['ui', 'paused', 'loading', 'paused']);
  assert.equal(manager.pop('pause'), 'world');
  assert.deepEqual(seen, ['ui', 'paused', 'loading', 'paused', 'world']);
  assert.equal(manager.pop(), 'world');
  assert.equal(manager.pop('missing'), 'world');
  assert.equal(manager.remove('missing'), false);
  assert.deepEqual(seen, ['ui', 'paused', 'loading', 'paused', 'world']);

  // Replacing the top layer changes current exactly once.
  manager.push('same', 'ui');
  manager.push('same', 'paused');
  manager.push('same', 'paused');
  manager.push('same', 'loading');
  assert.equal(manager.current, 'loading');
  manager.push('same', 'ui');
  assert.equal(manager.current, 'ui');
  assert.equal(manager.pop(), 'world');
  assert.equal(manager.current, 'world');
  assert.deepEqual(seen.slice(-5), ['ui', 'paused', 'loading', 'ui', 'world']);
});

test('InputContextManager subscriptions notify only changed current values, dedupe listeners, and can be removed', () => {
  const manager = new InputContextManager('world');
  const callsA = [];
  const callsB = [];
  const listenerA = (current) => callsA.push(current);
  const unsubscribeA = manager.subscribe(listenerA);
  const unsubscribeDuplicate = manager.subscribe(listenerA);
  const unsubscribeB = manager.subscribe((current) => callsB.push(current));
  manager.push('dialogue', 'ui');
  assert.deepEqual(callsA, ['ui']);
  assert.deepEqual(callsB, ['ui']);
  unsubscribeA();
  unsubscribeA();
  unsubscribeDuplicate();
  manager.pop();
  assert.deepEqual(callsA, ['ui']);
  assert.deepEqual(callsB, ['ui', 'world']);
  unsubscribeB();
  manager.push('pause', 'paused');
  assert.deepEqual(callsB, ['ui', 'world']);
  // A listener added mid-life starts from the next change and can be removed twice.
  let lateCalls = 0;
  const unsubscribeLate = manager.subscribe(() => {
    lateCalls += 1;
  });
  manager.pop();
  assert.equal(lateCalls, 1);
  unsubscribeLate();
  unsubscribeLate();
  manager.push('settings', 'ui');
  assert.equal(lateCalls, 1);
});

test('InputContextManager reset clears layers, restores the default base, and validates its arguments', () => {
  const manager = new InputContextManager('world');
  manager.push('a', 'ui');
  manager.push('b', 'paused');
  const seen = [];
  manager.subscribe((current) => seen.push(current));
  manager.reset();
  assert.equal(manager.current, 'world');
  assert.equal(manager.base, 'world');
  assert.deepEqual(seen, ['world']);
  assert.equal(manager.pop(), 'world', 'reset emptied the layer stack');
  assert.deepEqual(seen, ['world']);

  manager.push('a', 'ui');
  manager.reset('loading');
  assert.equal(manager.current, 'loading');
  assert.equal(manager.base, 'loading');
  assert.deepEqual(seen, ['world', 'ui', 'loading']);
  // reset() with no argument restores the base the manager was constructed with.
  manager.reset();
  assert.equal(manager.current, 'world');
  assert.deepEqual(seen, ['world', 'ui', 'loading', 'world']);
  // reset avoids notifying when the current context does not change.
  manager.reset('world');
  assert.equal(manager.current, 'world');
  assert.deepEqual(seen, ['world', 'ui', 'loading', 'world']);
  manager.push('a', 'ui');
  manager.reset('world');
  assert.deepEqual(seen, ['world', 'ui', 'loading', 'world', 'ui', 'world']);

  assert.throws(() => new InputContextManager('paused'), TypeError);
  assert.throws(() => manager.setBase('paused'), TypeError);
  assert.throws(() => manager.setBase('ui'), TypeError);
  assert.throws(() => manager.push('', 'ui'), TypeError);
  assert.throws(() => manager.push('   ', 'ui'), TypeError);
  assert.throws(() => manager.push('x', 'world'), TypeError);
  assert.throws(() => manager.push('x', 'bogus'), TypeError);
  assert.throws(() => manager.reset('paused'), TypeError);
  assert.throws(() => manager.subscribe(null), TypeError);
  // Failed calls leave the manager untouched.
  assert.equal(manager.current, 'world');
  assert.equal(manager.base, 'world');
});

test('attach is idempotent, registers one listener per event, and detach removes everything', () => {
  const env = createHarness();
  const detach = env.input.attach();
  for (const type of ['keydown', 'keyup', 'blur']) assert.equal(env.win.listenerCount(type), 1);
  for (const type of ['mousemove', 'pointerlockchange', 'visibilitychange']) {
    assert.equal(env.doc.listenerCount(type), 1);
  }

  assert.equal(env.input.attach(), detach);
  assert.equal(env.input.attach(), detach);
  assert.equal(env.win.listenerCount('keydown'), 1);
  assert.equal(env.doc.listenerCount('pointerlockchange'), 1);

  grantLock(env);
  env.win.dispatch('keydown', key('KeyW'));
  assert.equal(env.input.pressedKeys.has('KeyW'), true);
  detach();
  assert.equal(env.input.pressedKeys.size, 0);
  assert.equal(env.doc.pointerLockElement, null);
  assert.equal(env.doc.exitCalls, 1);
  for (const type of ['keydown', 'keyup', 'blur']) assert.equal(env.win.listenerCount(type), 0);
  for (const type of ['mousemove', 'pointerlockchange', 'visibilitychange']) {
    assert.equal(env.doc.listenerCount(type), 0);
  }

  // Detached input ignores every event and context change.
  env.win.dispatch('keydown', key('KeyW'));
  assert.equal(env.input.pressedKeys.size, 0);
  env.doc.dispatch('mousemove', { type: 'mousemove', movementX: 50, movementY: 0 });
  assert.equal(env.calls.look.length, 0);
  env.context.push('pause', 'paused');
  env.context.pop();
  detach();
  assert.equal(env.doc.exitCalls, 1);

  // Re-attaching installs a fresh single set of listeners and works again.
  env.input.attach();
  env.input.attach();
  assert.equal(env.win.listenerCount('keydown'), 1);
  env.win.dispatch('keydown', key('KeyW'));
  assert.deepEqual(env.input.getMovement(), { forward: 1, strafe: 0 });
});

test('WASD movement is tracked in world, normalized, prevented, and disabled outside world', () => {
  const env = createHarness();
  env.input.attach();

  const wDown = key('KeyW');
  env.win.dispatch('keydown', wDown);
  assert.equal(wDown.defaultPrevented, true);
  assert.deepEqual([...env.input.pressedKeys], ['KeyW']);
  assert.deepEqual(env.input.getMovement(), { forward: 1, strafe: 0 });

  const dDown = key('KeyD');
  env.win.dispatch('keydown', dDown);
  assert.equal(dDown.defaultPrevented, true);
  const diagonal = env.input.getMovement();
  assertClose(diagonal.forward, Math.SQRT1_2);
  assertClose(diagonal.strafe, Math.SQRT1_2);
  assertClose(Math.hypot(diagonal.forward, diagonal.strafe), 1);

  env.win.dispatch('keyup', key('KeyW', { type: 'keyup' }));
  assert.deepEqual(env.input.getMovement(), { forward: 0, strafe: 1 });

  const qDown = key('KeyQ');
  env.win.dispatch('keydown', qDown);
  assert.equal(qDown.defaultPrevented, false);
  assert.equal(env.input.pressedKeys.has('KeyQ'), false);

  // Opposite keys cancel once both are held.
  env.win.dispatch('keydown', key('KeyA'));
  assert.deepEqual(env.input.getMovement(), { forward: 0, strafe: 0 });
  env.win.dispatch('keyup', key('KeyA'));
  assert.deepEqual(env.input.getMovement(), { forward: 0, strafe: 1 });
  env.win.dispatch('keyup', key('KeyD', { type: 'keyup' }));
  assert.deepEqual(env.input.getMovement(), { forward: 0, strafe: 0 });

  // Entering any non-world layer clears held movement and blocks new keys.
  env.win.dispatch('keydown', key('KeyW'));
  env.context.push('dialogue', 'ui');
  assert.equal(env.input.pressedKeys.size, 0);
  assert.deepEqual(env.input.getMovement(), { forward: 0, strafe: 0 });
  const blocked = key('KeyD');
  env.win.dispatch('keydown', blocked);
  assert.equal(blocked.defaultPrevented, false);
  assert.equal(env.input.pressedKeys.size, 0);
  env.win.dispatch('keyup', key('KeyW'));
  assert.equal(env.context.pop(), 'world');
  const after = key('KeyS');
  env.win.dispatch('keydown', after);
  assert.equal(after.defaultPrevented, true);
  assert.deepEqual(env.input.getMovement(), { forward: -1, strafe: 0 });
  env.win.dispatch('keyup', key('KeyS'));
  assert.equal(env.input.pressedKeys.size, 0);

  // Loading is a non-world layer too.
  env.context.push('load', 'loading');
  const blockedInLoading = key('KeyW');
  env.win.dispatch('keydown', blockedInLoading);
  assert.equal(blockedInLoading.defaultPrevented, false);
  assert.equal(env.input.pressedKeys.size, 0);
});

test('editable targets ignore movement and interact keys while a keyup still clears a held key', () => {
  const editableTargets = [
    { tagName: 'INPUT' },
    { tagName: 'TEXTAREA' },
    { tagName: 'select' },
    { tagName: 'DIV', isContentEditable: true },
    { tagName: 'DIV', getAttribute: (name) => (name === 'contenteditable' ? '' : null) },
    { tagName: 'DIV', getAttribute: (name) => (name === 'contenteditable' ? 'true' : null) },
    {
      tagName: 'SPAN',
      getAttribute: () => null,
      closest: (selector) => (selector.includes('contenteditable') ? {} : null),
    },
  ];
  for (const target of editableTargets) {
    const env = createHarness();
    env.input.attach();
    const wDown = key('KeyW', { target });
    env.win.dispatch('keydown', wDown);
    assert.equal(wDown.defaultPrevented, false);
    assert.equal(env.input.pressedKeys.size, 0);
    env.win.dispatch('keydown', key('KeyE', { target }));
    assert.equal(env.calls.interact, 0);
    env.win.dispatch('keyup', key('KeyW', { type: 'keyup', target }));
    assert.equal(env.input.pressedKeys.size, 0);
    env.input.detach();
  }

  const env = createHarness();
  env.input.attach();
  const contentEditableFalse = {
    tagName: 'DIV',
    getAttribute: (name) => (name === 'contenteditable' ? 'false' : null),
  };
  const normalDown = key('KeyW', { target: contentEditableFalse });
  env.win.dispatch('keydown', normalDown);
  assert.equal(normalDown.defaultPrevented, true);
  assert.equal(env.input.pressedKeys.has('KeyW'), true);
  // A keyup aimed at an editable control still releases a key held in world.
  env.win.dispatch('keyup', key('KeyW', { type: 'keyup', target: { tagName: 'INPUT' } }));
  assert.equal(env.input.pressedKeys.size, 0);
});

test('E fires once per press, ignores auto-repeat, and is not prevented', () => {
  const env = createHarness();
  env.input.attach();
  const first = key('KeyE');
  env.win.dispatch('keydown', first);
  assert.equal(env.calls.interact, 1);
  assert.equal(first.defaultPrevented, false);
  assert.equal(env.input.pressedKeys.has('KeyE'), true);
  assert.deepEqual(env.input.getMovement(), { forward: 0, strafe: 0 });

  env.win.dispatch('keydown', key('KeyE', { repeat: true }));
  assert.equal(env.calls.interact, 1);
  // A duplicate keydown without an intervening keyup is also not a new press.
  env.win.dispatch('keydown', key('KeyE'));
  assert.equal(env.calls.interact, 1);

  env.win.dispatch('keyup', key('KeyE', { type: 'keyup' }));
  assert.equal(env.input.pressedKeys.has('KeyE'), false);
  env.win.dispatch('keydown', key('KeyE'));
  assert.equal(env.calls.interact, 2);
  env.win.dispatch('keyup', key('KeyE', { type: 'keyup' }));

  env.context.push('dialogue', 'ui');
  env.win.dispatch('keydown', key('KeyE'));
  assert.equal(env.calls.interact, 2);
  assert.equal(env.input.pressedKeys.size, 0);
  env.context.pop();
  env.win.dispatch('keydown', key('KeyE', { repeat: true }));
  assert.equal(env.calls.interact, 2);

  // A fresh press after returning to world works again.
  env.win.dispatch('keydown', key('KeyE'));
  assert.equal(env.calls.interact, 3);
});

test('requestPointerLock ignores non-world, avoids duplicate requests, and swallows failures', async () => {
  const env = createHarness();
  env.input.attach();
  env.context.push('pause', 'paused');
  env.input.requestPointerLock();
  assert.equal(env.canvas.requestCalls, 0);
  assert.equal(env.context.pop(), 'world');
  env.input.requestPointerLock();
  assert.equal(env.canvas.requestCalls, 1);

  // Already locked: no duplicate request is issued.
  env.doc.pointerLockElement = env.canvas;
  env.input.requestPointerLock();
  assert.equal(env.canvas.requestCalls, 1);
  loseLock(env);

  // A synchronous throw from requestPointerLock is swallowed.
  env.canvas.requestPointerLockImpl = () => {
    throw new Error('sync denied');
  };
  assert.doesNotThrow(() => env.input.requestPointerLock());
  assert.equal(env.canvas.requestCalls, 2);

  // A rejected promise is swallowed and leaves no unhandled rejection.
  env.canvas.requestPointerLockImpl = () => Promise.reject(new Error('async denied'));
  assert.doesNotThrow(() => env.input.requestPointerLock());
  assert.equal(env.canvas.requestCalls, 3);
  await new Promise((resolve) => setTimeout(resolve, 20));

  // A resolved promise or a void return is fine too.
  env.canvas.requestPointerLockImpl = () => Promise.resolve();
  assert.doesNotThrow(() => env.input.requestPointerLock());
  assert.equal(env.canvas.requestCalls, 4);
  await new Promise((resolve) => setTimeout(resolve, 10));
  env.canvas.requestPointerLockImpl = null;
  assert.doesNotThrow(() => env.input.requestPointerLock());
  assert.equal(env.canvas.requestCalls, 5);
});

test('programmatic release and context changes clear keys without an unexpected-unlock callback', () => {
  const env = createHarness();
  env.input.attach();
  env.input.requestPointerLock();
  assert.equal(env.canvas.requestCalls, 1);
  grantLock(env);
  assert.equal(env.input.isPointerLocked, true);
  env.win.dispatch('keydown', key('KeyW'));
  env.input.releasePointerLock();
  assert.equal(env.doc.exitCalls, 1);
  assert.equal(env.doc.pointerLockElement, null);
  assert.equal(env.input.isPointerLocked, false);
  assert.equal(env.input.pressedKeys.size, 0);
  assert.equal(env.calls.unexpected, 0);

  // Releasing while already unlocked is a harmless no-op.
  env.input.releasePointerLock();
  assert.equal(env.doc.exitCalls, 1);

  // Pushing a layer releases pointer lock and clears held keys.
  grantLock(env);
  assert.equal(env.input.isPointerLocked, true);
  env.win.dispatch('keydown', key('KeyD'));
  env.context.push('settings', 'ui');
  assert.equal(env.doc.pointerLockElement, null);
  assert.equal(env.doc.exitCalls, 2);
  assert.equal(env.input.pressedKeys.size, 0);
  assert.equal(env.calls.unexpected, 0);
  assert.equal(env.context.pop(), 'world');
  assert.equal(env.doc.pointerLockElement, null);

  // Changing the base away from world also releases.
  grantLock(env);
  env.win.dispatch('keydown', key('KeyS'));
  env.context.setBase('loading');
  assert.equal(env.doc.pointerLockElement, null);
  assert.equal(env.doc.exitCalls, 3);
  assert.equal(env.input.pressedKeys.size, 0);
  assert.equal(env.calls.unexpected, 0);
  assert.equal(env.context.current, 'loading');
  env.input.requestPointerLock();
  assert.equal(env.canvas.requestCalls, 1, 'requestPointerLock is ignored outside world');
});

test('a delayed unlock event after an expected release stays quiet, and later unexpected unlocks report again', () => {
  const env = createHarness();
  env.input.attach();
  grantLock(env);
  env.win.dispatch('keydown', key('KeyW'));
  env.doc.autoDispatchUnlock = false;
  env.input.releasePointerLock();
  assert.equal(env.doc.exitCalls, 1);
  assert.equal(env.doc.pointerLockElement, null);
  assert.equal(env.calls.unexpected, 0);
  pointerLockChange(env.doc);
  assert.equal(env.calls.unexpected, 0);
  assert.equal(env.input.pressedKeys.size, 0);

  grantLock(env);
  env.win.dispatch('keydown', key('KeyW'));
  loseLock(env);
  assert.equal(env.calls.unexpected, 1);
  assert.equal(env.input.pressedKeys.size, 0);
  assert.deepEqual(env.input.getMovement(), { forward: 0, strafe: 0 });

  // Extra pointerlockchange events without a lock loss do not notify again.
  pointerLockChange(env.doc);
  assert.equal(env.calls.unexpected, 1);
});

test('window blur and hidden tab clear keys and release lock without a pause callback', () => {
  const env = createHarness();
  env.input.attach();
  grantLock(env);
  env.win.dispatch('keydown', key('KeyW'));
  env.win.dispatch('blur', { type: 'blur' });
  assert.equal(env.input.pressedKeys.size, 0);
  assert.equal(env.doc.pointerLockElement, null);
  assert.equal(env.doc.exitCalls, 1);
  assert.equal(env.calls.unexpected, 0);

  grantLock(env);
  env.win.dispatch('keydown', key('KeyW'));
  env.doc.visibilityState = 'visible';
  env.doc.dispatch('visibilitychange', { type: 'visibilitychange' });
  assert.equal(env.input.pressedKeys.has('KeyW'), true);
  assert.equal(env.input.isPointerLocked, true);

  env.doc.visibilityState = 'hidden';
  env.doc.dispatch('visibilitychange', { type: 'visibilitychange' });
  assert.equal(env.input.pressedKeys.size, 0);
  assert.equal(env.doc.pointerLockElement, null);
  assert.equal(env.doc.exitCalls, 2);
  assert.equal(env.calls.unexpected, 0);

  // The legacy hidden flag alone also counts as hidden.
  env.doc.visibilityState = 'visible';
  grantLock(env);
  env.doc.hidden = true;
  env.win.dispatch('keydown', key('KeyA'));
  env.doc.dispatch('visibilitychange', { type: 'visibilitychange' });
  assert.equal(env.input.pressedKeys.size, 0);
  assert.equal(env.doc.pointerLockElement, null);
  assert.equal(env.doc.exitCalls, 3);
  assert.equal(env.calls.unexpected, 0);

  // A blur while already unlocked only clears keys and never throws.
  env.doc.hidden = false;
  env.win.dispatch('keydown', key('KeyD'));
  assert.doesNotThrow(() => env.win.dispatch('blur', { type: 'blur' }));
  assert.equal(env.input.pressedKeys.size, 0);
  assert.equal(env.doc.exitCalls, 3);
});

test('mouse look only runs while pointer-locked in world and scales with sensitivity', () => {
  const env = createHarness();
  env.input.attach();
  env.doc.dispatch('mousemove', { type: 'mousemove', movementX: 100, movementY: 50 });
  assert.equal(env.calls.look.length, 0);

  grantLock(env);
  env.doc.dispatch('mousemove', { type: 'mousemove', movementX: 100, movementY: 50 });
  assert.equal(env.calls.look.length, 1);
  assertClose(env.calls.look[0].yawDelta, -100 * DEFAULT_MOUSE_SENSITIVITY);
  assertClose(env.calls.look[0].pitchDelta, -50 * DEFAULT_MOUSE_SENSITIVITY);

  env.sensitivity.value = 2;
  env.doc.dispatch('mousemove', { type: 'mousemove', movementX: 100, movementY: 50 });
  assert.equal(env.calls.look.length, 2);
  assertClose(env.calls.look[1].yawDelta, -200 * DEFAULT_MOUSE_SENSITIVITY);
  assertClose(env.calls.look[1].pitchDelta, -100 * DEFAULT_MOUSE_SENSITIVITY);

  env.sensitivity.value = 0.5;
  env.doc.dispatch('mousemove', { type: 'mousemove', movementX: 10, movementY: -20 });
  assert.equal(env.calls.look.length, 3);
  assertClose(env.calls.look[2].yawDelta, -10 * DEFAULT_MOUSE_SENSITIVITY * 0.5);
  assertClose(env.calls.look[2].pitchDelta, 20 * DEFAULT_MOUSE_SENSITIVITY * 0.5);

  // Invalid sensitivity and movement values still produce finite deltas.
  env.sensitivity.value = Number.NaN;
  env.doc.dispatch('mousemove', { type: 'mousemove', movementX: 100, movementY: 0 });
  assertClose(env.calls.look[3].yawDelta, -100 * DEFAULT_MOUSE_SENSITIVITY);
  env.sensitivity.value = 1;
  env.doc.dispatch('mousemove', { type: 'mousemove', movementX: Number.NaN, movementY: Number.POSITIVE_INFINITY });
  assert.equal(env.calls.look.length, 5);
  assert.ok(Number.isFinite(env.calls.look[4].yawDelta));
  assert.ok(Number.isFinite(env.calls.look[4].pitchDelta));

  // Extreme upward movement is clamped to the pitch limit.
  env.doc.dispatch('mousemove', { type: 'mousemove', movementX: 0, movementY: -10000000 });
  const extreme = env.calls.look.at(-1);
  assert.equal(extreme.pitchDelta, 1.25);
  assert.ok(Number.isFinite(extreme.yawDelta));

  // Leaving world releases the lock, so movement no longer turns the view.
  const viewCount = env.calls.look.length;
  env.context.push('dialogue', 'ui');
  env.doc.dispatch('mousemove', { type: 'mousemove', movementX: 100, movementY: 50 });
  assert.equal(env.calls.look.length, viewCount);

  // A lock granted while still in a non-world layer is released immediately.
  env.doc.pointerLockElement = env.canvas;
  pointerLockChange(env.doc);
  assert.equal(env.doc.pointerLockElement, null);
  env.doc.dispatch('mousemove', { type: 'mousemove', movementX: 100, movementY: 50 });
  assert.equal(env.calls.look.length, viewCount);

  assert.equal(env.context.pop(), 'world');
  grantLock(env);
  env.doc.dispatch('mousemove', { type: 'mousemove', movementX: 10, movementY: 0 });
  assert.equal(env.calls.look.length, viewCount + 1);
  assertClose(env.calls.look.at(-1).yawDelta, -10 * DEFAULT_MOUSE_SENSITIVITY);
});

test('pointer lock granted while the context is not world is released immediately, including on attach', () => {
  const env = createHarness({ contextBase: 'loading' });
  env.input.attach();
  env.doc.pointerLockElement = env.canvas;
  pointerLockChange(env.doc);
  assert.equal(env.doc.exitCalls, 1);
  assert.equal(env.doc.pointerLockElement, null);
  assert.equal(env.calls.unexpected, 0);

  const alreadyLocked = createHarness({ contextBase: 'loading' });
  alreadyLocked.doc.pointerLockElement = alreadyLocked.canvas;
  alreadyLocked.input.attach();
  assert.equal(alreadyLocked.doc.exitCalls, 1);
  assert.equal(alreadyLocked.doc.pointerLockElement, null);
  assert.equal(alreadyLocked.calls.unexpected, 0);
  assert.equal(alreadyLocked.input.isPointerLocked, false);
});
