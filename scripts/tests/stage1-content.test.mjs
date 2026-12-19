import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  ACTION_KINDS,
  ANCHOR_KINDS,
  STAGE1_SCHEMA_VERSION,
  ContentLoadError,
  ContentPackageLoader,
  findAnchor,
  findCharacterName,
  findDialogue,
  findInfo,
  findScene,
  isContentLoadError,
  loadContentPackage,
  resolveContentUrl,
  validateContentPackage,
} from '../../src/stage1/content/index.ts';

const ROOT = new URL('../../', import.meta.url);
const worldText = readFileSync(new URL('public/content/dev-sandbox/world.json', ROOT), 'utf8');
const baseWorld = JSON.parse(worldText);

function cloneWorld() {
  return structuredClone(baseWorld);
}

function sceneOf(world, id) {
  return world.scenes.find((scene) => scene.id === id);
}

function anchorOf(world, id) {
  for (const scene of world.scenes) {
    const found = scene.anchors.find((anchor) => anchor.id === id);
    if (found) return found;
  }
  throw new Error('missing anchor in fixture: ' + id);
}

function fixtureAnchorOf(world, id) {
  return world.fixtures.anchors.find((anchor) => anchor.id === id);
}

function moveAnchor(world, id, position) {
  anchorOf(world, id).position = [...position];
  fixtureAnchorOf(world, id).position = [...position];
}

function patchAnchor(world, id, patch) {
  Object.assign(anchorOf(world, id), patch);
  Object.assign(fixtureAnchorOf(world, id), patch);
}

function primOf(world, sceneId, primitiveId) {
  const found = sceneOf(world, sceneId).layout.find((primitive) => primitive.id === primitiveId);
  if (!found) throw new Error('missing primitive in fixture: ' + primitiveId);
  return found;
}

function primField(world, sceneId, primitiveId, suffix) {
  const index = sceneOf(world, sceneId).layout.findIndex((primitive) => primitive.id === primitiveId);
  if (index < 0) throw new Error('missing primitive in fixture: ' + primitiveId);
  return 'layout[' + index + '].' + suffix;
}

function interactionOf(world, id) {
  const found = world.interactions.find((interaction) => interaction.id === id);
  if (!found) throw new Error('missing interaction in fixture: ' + id);
  return found;
}

function dialogueOf(world, id) {
  const found = world.dialogues.find((dialogue) => dialogue.id === id);
  if (!found) throw new Error('missing dialogue in fixture: ' + id);
  return found;
}

function infoOf(world, id) {
  const found = world.infos.find((info) => info.id === id);
  if (!found) throw new Error('missing info in fixture: ' + id);
  return found;
}

function roadOf(world, id) {
  const found = world.roadList.find((entry) => entry.id === id);
  if (!found) throw new Error('missing road list entry in fixture: ' + id);
  return found;
}

function describeErrors(errors) {
  return errors
    .map((error) => error.code + (error.recordId ? ' @' + error.recordId : '') + (error.field ? ' #' + error.field : '') + ' :: ' + error.message)
    .join(' | ');
}

/** Clone the shipped package, mutate, validate and require a matching rejection. */
function expectRejected(mutator, matcher, label, options = { file: 'fixtures/world.json' }) {
  const world = cloneWorld();
  mutator(world);
  const snapshot = JSON.stringify(world);
  const result = validateContentPackage(world, options);
  assert.equal(result.ok, false, label + ': expected validation to fail but it passed');
  const errors = result.errors;
  assert.ok(Array.isArray(errors) && errors.length > 0, label + ': expected at least one error');
  for (const error of errors) {
    assert.equal(error.file, options.file ?? '<content>', label + ': every error carries the file label');
    assert.equal(typeof error.code, 'string', label + ': error.code is a string');
    assert.ok(error.code.length > 0, label + ': error.code is non-empty');
    assert.equal(typeof error.message, 'string', label + ': error.message is a string');
    assert.ok(error.message.length > 0, label + ': error.message is readable');
    if (error.recordId !== undefined) assert.equal(typeof error.recordId, 'string');
    if (error.field !== undefined) assert.equal(typeof error.field, 'string');
  }
  const hit = errors.find((error) => Object.entries(matcher).every(([key, value]) => error[key] === value));
  assert.ok(hit, label + ': no error matched ' + JSON.stringify(matcher) + '; got ' + describeErrors(errors));
  assert.equal(JSON.stringify(world), snapshot, label + ': validator must not mutate its input');
  return errors;
}

/** Clone the shipped package, mutate, validate and require acceptance. */
function expectAccepted(mutator, label) {
  const world = cloneWorld();
  mutator(world);
  const result = validateContentPackage(world);
  assert.equal(result.ok, true, label + ': expected acceptance; got ' + (result.ok ? '' : describeErrors(result.errors)));
  return result.value;
}

// ---------------------------------------------------------------------------
// Shipped package
// ---------------------------------------------------------------------------

test('shipped dev-sandbox package validates and returns a deep-frozen manifest without mutating input', () => {
  const before = structuredClone(baseWorld);
  const result = validateContentPackage(baseWorld);
  assert.equal(result.ok, true, result.ok ? '' : describeErrors(result.errors));
  assert.deepEqual(baseWorld, before, 'input JSON was not mutated');
  assert.equal(Object.isFrozen(baseWorld), false, 'caller-owned input is not frozen');

  const manifest = result.value;
  assert.equal(Object.isFrozen(manifest), true);
  assert.equal(Object.isFrozen(manifest.scenes), true);
  assert.equal(Object.isFrozen(manifest.scenes[0]), true);
  assert.equal(Object.isFrozen(manifest.scenes[0].layout), true);
  assert.equal(Object.isFrozen(manifest.scenes[0].layout[0]), true);
  assert.equal(Object.isFrozen(manifest.scenes[1].anchors[0].position), true);
  assert.equal(Object.isFrozen(manifest.fixtures.anchors[0]), true);
  assert.equal(Object.isFrozen(manifest.interactions[0]), true);
  assert.throws(() => {
    manifest.title = 'changed';
  }, TypeError);
  assert.throws(() => {
    manifest.scenes[0].anchors[0].position[0] = 99;
  }, TypeError);
  assert.throws(() => {
    manifest.scenes.push(manifest.scenes[0]);
  }, TypeError);

  const second = validateContentPackage(cloneWorld());
  assert.equal(second.ok, true);
  assert.notEqual(second.value, manifest, 'each validation returns a fresh manifest');
  assert.notEqual(second.value.scenes, manifest.scenes);
  assert.deepEqual(second.value, manifest);
});

test('dev-sandbox world.json matches the Stage 1 functional sandbox contract', () => {
  assert.equal(baseWorld.schemaVersion, 1);
  assert.equal(STAGE1_SCHEMA_VERSION, 1);
  assert.equal(baseWorld.worldId, 'world-dev-sandbox');
  assert.equal(baseWorld.contentVersion, '0.1.0');
  assert.equal(baseWorld.title, '大观园功能验证环境');
  assert.equal(baseWorld.testOnly, true);
  assert.equal(baseWorld.entrySceneId, 'scene-blockout-main');
  assert.equal(baseWorld.entryAnchorId, 'anchor-main-spawn');
  assert.deepEqual(baseWorld.coordinates, { units: 'meters', up: 'y', handedness: 'right' });

  // Four scenes: one main root and three subscenes that share a common room shell.
  assert.equal(baseWorld.scenes.length, 4);
  const main = sceneOf(baseWorld, 'scene-blockout-main');
  const yihong = sceneOf(baseWorld, 'scene-blockout-yihong');
  const xiaoxiang = sceneOf(baseWorld, 'scene-blockout-xiaoxiang');
  const jiamu = sceneOf(baseWorld, 'scene-blockout-jiamu');
  assert.equal(main.kind, 'main');
  assert.equal(main.parentSceneId, null);
  for (const sub of [yihong, xiaoxiang, jiamu]) {
    assert.equal(sub.kind, 'subscene');
    assert.equal(sub.parentSceneId, 'scene-blockout-main');
  }

  // Main ground is 32 x 24 centred at the origin.
  const mainGround = primOf(baseWorld, 'scene-blockout-main', 'prim-main-ground');
  assert.equal(mainGround.type, 'ground');
  assert.deepEqual(mainGround.position, [0, -0.1, 0]);
  assert.deepEqual(mainGround.size, [32, 0.2, 24]);
  assert.equal(mainGround.position[0] - mainGround.size[0] / 2, -16);
  assert.equal(mainGround.position[0] + mainGround.size[0] / 2, 16);
  assert.equal(mainGround.position[2] - mainGround.size[2] / 2, -12);
  assert.equal(mainGround.position[2] + mainGround.size[2] / 2, 12);

  // Three north doorframes at z = -11.8 with three labelled door anchors.
  const doors = [
    { x: -9, label: '怡红院' },
    { x: 0, label: '潇湘馆' },
    { x: 9, label: '贾母屋子' },
  ];
  const mainDoors = main.anchors.filter((anchor) => anchor.kind === 'door');
  assert.equal(mainDoors.length, 3);
  for (const door of doors) {
    const frame = main.layout.find((primitive) => primitive.type === 'doorFrame' && primitive.position[0] === door.x);
    assert.ok(frame, 'doorFrame at x=' + door.x);
    assert.deepEqual(frame.position, [door.x, 1.35, -11.8]);
    assert.deepEqual(frame.size, [2.8, 2.7, 0.4]);
    assert.equal(frame.openingWidth, 2.2);
    assert.equal(frame.openingHeight, 2.3);
    const anchor = main.anchors.find((candidate) => candidate.kind === 'door' && candidate.position[0] === door.x);
    assert.ok(anchor, 'door anchor at x=' + door.x);
    assert.deepEqual(anchor.position, [door.x, 0, -10.8]);
    assert.equal(anchor.radius, 0.9);
    assert.equal(anchor.label, door.label);
  }

  // Entrance spawn point faces north; return anchors face back into the garden.
  const spawn = anchorOf(baseWorld, 'anchor-main-spawn');
  assert.deepEqual(spawn, { id: 'anchor-main-spawn', kind: 'spawn', position: [0, 0, 8.5], rotationY: 0, label: '主场景入口' });
  const expectedReturns = [
    { id: 'anchor-blockout-main-yihong-return', sceneId: 'scene-blockout-yihong', x: -9 },
    { id: 'anchor-blockout-main-xiaoxiang-return', sceneId: 'scene-blockout-xiaoxiang', x: 0 },
    { id: 'anchor-blockout-main-jiamu-return', sceneId: 'scene-blockout-jiamu', x: 9 },
  ];
  for (const expected of expectedReturns) {
    const anchor = anchorOf(baseWorld, expected.id);
    assert.equal(anchor.kind, 'arrival');
    assert.deepEqual(anchor.position, [expected.x, 0, -8.4]);
    assert.equal(anchor.rotationY, 3.141592653589793);
    const entry = anchorOf(baseWorld, 'anchor-blockout-' + expected.sceneId.slice('scene-blockout-'.length) + '-entry');
    assert.deepEqual(entry.position, [0, 0, expected.sceneId === 'scene-blockout-xiaoxiang' ? 2.3 : 0.8]);
    assert.equal(entry.rotationY, 0);
  }

  // The main scene has no click interactions and exactly three doorway travel triggers.
  const mainInteractions = baseWorld.interactions.filter((interaction) => interaction.sceneId === 'scene-blockout-main');
  assert.equal(mainInteractions.length, 3);
  for (const interaction of mainInteractions) {
    assert.equal(interaction.action, 'travel');
    assert.equal(interaction.trigger, 'enter-zone');
  }
  assert.equal(baseWorld.interactions.filter((interaction) => interaction.trigger === 'click' && interaction.sceneId === 'scene-blockout-main').length, 0);

  // Road list: ordered, enabled, pointing at the three subscene arrival anchors.
  assert.deepEqual(
    baseWorld.roadList.map((entry) => [entry.order, entry.label, entry.targetSceneId, entry.targetAnchorId, entry.enabled]),
    [
      [1, '怡红院', 'scene-blockout-yihong', 'anchor-blockout-yihong-entry', true],
      [2, '潇湘馆', 'scene-blockout-xiaoxiang', 'anchor-blockout-xiaoxiang-entry', true],
      [3, '贾母屋子', 'scene-blockout-jiamu', 'anchor-blockout-jiamu-entry', true],
    ],
  );
  assert.deepEqual(baseWorld.roadList.map((entry) => entry.id), ['roadlist-yihong', 'roadlist-xiaoxiang', 'roadlist-jiamu']);

  // Subscene rooms: 8 x 6, 12 x 9, 8 x 6; each has a south doorFrame at x=0 and a return trigger.
  const roomSizes = [
    [yihong, 8, 6],
    [xiaoxiang, 12, 9],
    [jiamu, 8, 6],
  ];
  for (const [room, width, depth] of roomSizes) {
    const ground = room.layout.find((primitive) => primitive.type === 'ground');
    assert.deepEqual(ground.position, [0, -0.1, 0]);
    assert.deepEqual(ground.size, [width, 0.2, depth]);
    const frame = room.layout.find((primitive) => primitive.type === 'doorFrame');
    assert.equal(frame.position[0], 0);
    assert.equal(frame.position[2], depth / 2 - 0.2);
    assert.equal(frame.openingWidth, 2.2);
    assert.equal(frame.openingHeight, 2.3);
    const returning = baseWorld.interactions.filter((interaction) => interaction.sceneId === room.id && interaction.action === 'travel');
    assert.equal(returning.length, 1);
    assert.equal(returning[0].trigger, 'enter-zone');
    assert.equal(returning[0].targetId, 'scene-blockout-main');
    assert.equal(anchorOf(baseWorld, returning[0].anchorId).kind, 'door');
    assert.equal(anchorOf(baseWorld, returning[0].targetAnchorId).kind, 'arrival');
    assert.equal(room.anchors.filter((anchor) => anchor.kind === 'door').length, 1);
    assert.equal(room.anchors.filter((anchor) => anchor.kind === 'arrival').length, 1);
    const doorAnchor = room.anchors.find((anchor) => anchor.kind === 'door');
    const arrival = room.anchors.find((anchor) => anchor.kind === 'arrival');
    assert.equal(doorAnchor.position[0], 0);
    assert.ok(doorAnchor.radius >= 0.8 && doorAnchor.radius <= 0.9);
    const gap = Math.hypot(arrival.position[0] - doorAnchor.position[0], arrival.position[2] - doorAnchor.position[2]);
    assert.ok(gap >= doorAnchor.radius, room.id + ': arrival anchor is outside the return trigger radius');
    assert.ok(gap >= 1.2 && gap <= 1.4, room.id + ': arrival anchor is 1.2 to 1.4m from the trigger');
    assert.equal(arrival.rotationY, 0);
  }
  assert.deepEqual(anchorOf(baseWorld, 'anchor-blockout-yihong-door').position, [0, 0, 2.1]);
  assert.deepEqual(anchorOf(baseWorld, 'anchor-blockout-xiaoxiang-door').position, [0, 0, 3.6]);
  assert.deepEqual(anchorOf(baseWorld, 'anchor-blockout-jiamu-door').position, [0, 0, 2.1]);

  // Xiaoxiang: two character capsules, two approaches 0.9m south, two talk interactions.
  const daiyuCapsule = primOf(baseWorld, 'scene-blockout-xiaoxiang', 'prim-xiaoxiang-daiyu');
  const zijuanCapsule = primOf(baseWorld, 'scene-blockout-xiaoxiang', 'prim-xiaoxiang-zijuan');
  assert.equal(daiyuCapsule.type, 'capsule');
  assert.equal(zijuanCapsule.type, 'capsule');
  assert.deepEqual(daiyuCapsule.position, [-2.3, 0.9, -0.4]);
  assert.deepEqual(zijuanCapsule.position, [2.2, 0.9, -0.8]);
  assert.equal(daiyuCapsule.position[1], daiyuCapsule.height / 2);
  assert.equal(zijuanCapsule.position[1], zijuanCapsule.height / 2);
  const talkInteractions = baseWorld.interactions.filter((interaction) => interaction.action === 'talk');
  assert.equal(talkInteractions.length, 2);
  assert.deepEqual(talkInteractions.map((item) => item.id).sort(), [
    'interaction-blockout-xiaoxiang-daiyu-talk',
    'interaction-blockout-xiaoxiang-zijuan-talk',
  ]);
  for (const talk of talkInteractions) {
    assert.equal(talk.trigger, 'click');
    assert.equal(talk.sceneId, 'scene-blockout-xiaoxiang');
    assert.equal(anchorOf(baseWorld, talk.anchorId).kind, 'interaction');
    const anchor = anchorOf(baseWorld, talk.anchorId);
    const target = primOf(baseWorld, talk.sceneId, talk.targetPrimitiveId);
    assert.equal(anchor.position[0], target.position[0]);
    assert.ok(Math.abs(anchor.position[2] - target.position[2] - 0.9) < 1e-9, talk.id + ': approach is about 0.9m south of the capsule');
    assert.equal(talk.maxDistance, 3.2);
    assert.ok(talk.prompt.length > 0);
  }
  const daiyuTalk = interactionOf(baseWorld, 'interaction-blockout-xiaoxiang-daiyu-talk');
  assert.equal(daiyuTalk.targetPrimitiveId, 'prim-xiaoxiang-daiyu');
  assert.equal(daiyuTalk.targetId, 'dialogue-blockout-daiyu');
  const zijuanTalk = interactionOf(baseWorld, 'interaction-blockout-xiaoxiang-zijuan-talk');
  assert.equal(zijuanTalk.targetPrimitiveId, 'prim-xiaoxiang-zijuan');
  assert.equal(zijuanTalk.targetId, 'dialogue-blockout-zijuan');

  // Dialogues: three short Chinese lines each, all carrying the placeholder marker; speakers are fixture characters.
  const daiyuDialogue = dialogueOf(baseWorld, 'dialogue-blockout-daiyu');
  const zijuanDialogue = dialogueOf(baseWorld, 'dialogue-blockout-zijuan');
  assert.equal(daiyuDialogue.speakerCharacterId, 'character-blockout-daiyu');
  assert.equal(zijuanDialogue.speakerCharacterId, 'character-blockout-zijuan');
  for (const dialogue of [daiyuDialogue, zijuanDialogue]) {
    assert.equal(dialogue.lines.length, 3);
    for (const line of dialogue.lines) {
      assert.ok(line.includes('占位对白'), dialogue.id + ': every line marks itself as placeholder dialogue');
    }
    assert.equal(dialogue.testOnly, true);
  }
  assert.ok(daiyuDialogue.lines.join('').includes('林黛玉'));
  assert.ok(zijuanDialogue.lines.join('').includes('紫鹃'));
  assert.notDeepEqual(daiyuDialogue.lines, zijuanDialogue.lines);
  assert.equal(findCharacterName({ fixtures: { characters: baseWorld.fixtures.characters } }, 'character-blockout-daiyu'), '林黛玉');
  assert.equal(baseWorld.fixtures.characters.find((character) => character.id === 'character-blockout-zijuan').canonicalName, '紫鹃');

  // Jiamu room: two pedestals plus inspectable props, two inspect interactions and placeholder infos.
  const vase = primOf(baseWorld, 'scene-blockout-jiamu', 'prim-jiamu-vase');
  const propBox = primOf(baseWorld, 'scene-blockout-jiamu', 'prim-jiamu-box');
  assert.equal(vase.type, 'cylinder');
  assert.equal(propBox.type, 'box');
  assert.deepEqual(vase.position, [-1.6, 1.2, -1.2]);
  assert.deepEqual(propBox.position, [1.6, 1.125, -1.2]);
  for (const prop of [vase, propBox]) {
    const pedestal = sceneOf(baseWorld, 'scene-blockout-jiamu').layout.find(
      (primitive) => primitive.type === 'pedestal' && primitive.position[0] === prop.position[0] && primitive.position[2] === prop.position[2],
    );
    assert.ok(pedestal, 'pedestal under ' + prop.id);
    const propBottom = prop.position[1] - (prop.type === 'box' ? prop.size[1] / 2 : prop.height / 2);
    const pedestalTop = pedestal.position[1] + pedestal.size[1] / 2;
    assert.ok(Math.abs(propBottom - pedestalTop) < 1e-9, prop.id + ' rests on its pedestal');
  }
  const inspectInteractions = baseWorld.interactions.filter((interaction) => interaction.action === 'inspect');
  assert.equal(inspectInteractions.length, 2);
  for (const inspect of inspectInteractions) {
    assert.equal(inspect.trigger, 'click');
    assert.equal(inspect.sceneId, 'scene-blockout-jiamu');
    assert.equal(anchorOf(baseWorld, inspect.anchorId).kind, 'interaction');
    const anchor = anchorOf(baseWorld, inspect.anchorId);
    assert.ok(Math.abs(anchor.position[2] - (-1.2) - 0.9) < 1e-9, inspect.id + ': approach is about 0.9m south of the prop');
    const info = baseWorld.infos.find((candidate) => candidate.id === inspect.targetId);
    assert.ok(info, inspect.id + ' resolves to an info');
    assert.equal(info.testOnly, true);
    assert.ok(info.title.includes('占位'), info.id + ': title is marked as placeholder');
    assert.ok(info.body.includes('占位'), info.id + ': body is marked as placeholder');
  }
  assert.equal(infoOf(baseWorld, 'info-blockout-jiamu-vase').title.includes('瓶形'), true);
  assert.equal(infoOf(baseWorld, 'info-blockout-jiamu-box').title.includes('盒形'), true);

  // Fixtures: testOnly mirrors for scenes, anchors and the two characters.
  assert.equal(baseWorld.fixtures.id, 'fixtures-dev-sandbox');
  assert.equal(baseWorld.fixtures.testOnly, true);
  assert.deepEqual(baseWorld.fixtures.scenes.map((entry) => entry.id).sort(), baseWorld.scenes.map((scene) => scene.id).sort());
  for (const fixtureScene of baseWorld.fixtures.scenes) {
    assert.equal(fixtureScene.name, sceneOf(baseWorld, fixtureScene.id).title);
    assert.equal(fixtureScene.status, 'blockout');
    assert.equal(fixtureScene.testOnly, true);
  }
  let anchorCount = 0;
  for (const scene of baseWorld.scenes) {
    for (const anchor of scene.anchors) {
      anchorCount += 1;
      const mirror = fixtureAnchorOf(baseWorld, anchor.id);
      assert.ok(mirror, 'fixture mirror for ' + anchor.id);
      assert.equal(mirror.sceneId, scene.id);
      assert.equal(mirror.kind, anchor.kind);
      assert.deepEqual(mirror.position, anchor.position);
      assert.equal(mirror.rotationY, anchor.rotationY);
      assert.equal(mirror.radius, anchor.radius);
      assert.equal(mirror.testOnly, true);
    }
  }
  assert.equal(baseWorld.fixtures.anchors.length, anchorCount);
  for (const info of baseWorld.infos) assert.equal(info.testOnly, true);
  for (const dialogue of baseWorld.dialogues) assert.equal(dialogue.testOnly, true);

  // ID conventions: every runtime ID is lowercase kebab-case with the right prefix.
  assert.match(baseWorld.worldId, /^world-[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.match(baseWorld.fixtures.id, /^fixtures-[a-z0-9]+(?:-[a-z0-9]+)*$/);
  for (const scene of baseWorld.scenes) {
    assert.match(scene.id, /^scene-[a-z0-9]+(?:-[a-z0-9]+)*$/);
    for (const anchor of scene.anchors) assert.match(anchor.id, /^anchor-[a-z0-9]+(?:-[a-z0-9]+)*$/);
    for (const primitive of scene.layout) assert.match(primitive.id, /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/);
  }
  for (const interaction of baseWorld.interactions) assert.match(interaction.id, /^interaction-[a-z0-9]+(?:-[a-z0-9]+)*$/);
  for (const info of baseWorld.infos) assert.match(info.id, /^info-[a-z0-9]+(?:-[a-z0-9]+)*$/);
  for (const dialogue of baseWorld.dialogues) assert.match(dialogue.id, /^dialogue-[a-z0-9]+(?:-[a-z0-9]+)*$/);
  for (const entry of baseWorld.roadList) assert.match(entry.id, /^roadlist-[a-z0-9]+(?:-[a-z0-9]+)*$/);
  for (const character of baseWorld.fixtures.characters) assert.match(character.id, /^character-[a-z0-9]+(?:-[a-z0-9]+)*$/);

  // Action vocabulary is exactly the allowed runtime whitelist.
  assert.deepEqual([...ACTION_KINDS], ['inspect', 'talk', 'travel']);
  assert.deepEqual([...ANCHOR_KINDS], ['spawn', 'arrival', 'interaction', 'door']);
  for (const interaction of baseWorld.interactions) assert.ok(ACTION_KINDS.includes(interaction.action));
});

// ---------------------------------------------------------------------------
// Error reporting contract
// ---------------------------------------------------------------------------

test('validation errors carry code, file, recordId, field and a readable message', () => {
  const world = cloneWorld();
  infoOf(world, 'info-blockout-jiamu-vase').bogus = true;
  const withFile = validateContentPackage(world, { file: 'custom/world.json' });
  assert.equal(withFile.ok, false);
  const sample = withFile.errors.find((error) => error.code === 'UNKNOWN_FIELD');
  assert.ok(sample);
  assert.equal(sample.file, 'custom/world.json');
  assert.equal(sample.recordId, 'info-blockout-jiamu-vase');
  assert.equal(sample.field, 'bogus');
  assert.ok(sample.message.includes('bogus'));

  const defaultFile = validateContentPackage(world);
  assert.equal(defaultFile.ok, false);
  assert.ok(defaultFile.errors.every((error) => error.file === '<content>'));

  // When a record has no usable id, the field falls back to a document path.
  const anonymous = cloneWorld();
  delete anonymous.scenes[0].id;
  delete anonymous.scenes[0].title;
  const anonymousResult = validateContentPackage(anonymous);
  assert.equal(anonymousResult.ok, false);
  const missing = anonymousResult.errors.find((error) => error.code === 'MISSING_FIELD' && error.field === 'scenes[0].title');
  assert.ok(missing, describeErrors(anonymousResult.errors));
  assert.equal(missing.recordId, undefined);

  for (const bad of [null, undefined, [], 'not an object', 42]) {
    const result = validateContentPackage(bad, { file: 'bad.json' });
    assert.equal(result.ok, false);
    assert.equal(result.errors.length, 1);
    assert.equal(result.errors[0].code, 'INVALID_TYPE');
    assert.equal(result.errors[0].file, 'bad.json');
    assert.equal(typeof result.errors[0].message, 'string');
  }
});

test('rejects invalid root fields, coordinates and missing root members', () => {
  expectRejected((world) => { world.schemaVersion = 2; }, { code: 'INVALID_VALUE', field: 'schemaVersion' }, 'wrong schemaVersion');
  expectRejected((world) => { world.schemaVersion = '1'; }, { code: 'INVALID_VALUE', field: 'schemaVersion' }, 'string schemaVersion');
  expectRejected((world) => { delete world.schemaVersion; }, { code: 'MISSING_FIELD', field: 'schemaVersion' }, 'missing schemaVersion');
  expectRejected((world) => { world.worldId = 'dev-sandbox'; }, { code: 'INVALID_ID', field: 'worldId' }, 'worldId without prefix');
  expectRejected((world) => { world.worldId = 'World-Dev-Sandbox'; }, { code: 'INVALID_ID', field: 'worldId' }, 'uppercase worldId');
  expectRejected((world) => { world.contentVersion = ''; }, { code: 'INVALID_STRING', field: 'contentVersion' }, 'empty contentVersion');
  expectRejected((world) => { world.contentVersion = '   '; }, { code: 'INVALID_STRING', field: 'contentVersion' }, 'whitespace contentVersion');
  expectRejected((world) => { world.title = ''; }, { code: 'INVALID_STRING', field: 'title' }, 'empty title');
  expectRejected((world) => { world.title = 5; }, { code: 'INVALID_TYPE', field: 'title' }, 'non-string title');
  expectRejected((world) => { world.testOnly = false; }, { code: 'INVALID_TEST_ONLY', field: 'testOnly' }, 'non-testOnly root');
  expectRejected((world) => { world.testOnly = 'true'; }, { code: 'INVALID_TEST_ONLY', field: 'testOnly' }, 'string testOnly root');
  expectRejected((world) => { delete world.testOnly; }, { code: 'MISSING_FIELD', field: 'testOnly' }, 'missing testOnly root');
  expectRejected((world) => { world.unknownRootField = true; }, { code: 'UNKNOWN_FIELD', field: 'unknownRootField' }, 'unknown root field');
  expectRejected((world) => { delete world.interactions; }, { code: 'MISSING_FIELD', field: 'interactions' }, 'missing interactions');
  expectRejected((world) => { delete world.infos; }, { code: 'MISSING_FIELD', field: 'infos' }, 'missing infos');
  expectRejected((world) => { delete world.dialogues; }, { code: 'MISSING_FIELD', field: 'dialogues' }, 'missing dialogues');
  expectRejected((world) => { delete world.roadList; }, { code: 'MISSING_FIELD', field: 'roadList' }, 'missing roadList');
  expectRejected((world) => { delete world.fixtures; }, { code: 'MISSING_FIELD', field: 'fixtures' }, 'missing fixtures');
  expectRejected((world) => { world.scenes = {}; }, { code: 'INVALID_TYPE', field: 'scenes' }, 'scenes not an array');
  expectRejected((world) => { world.scenes = []; }, { code: 'INVALID_VALUE', field: 'scenes' }, 'empty scenes');
  expectRejected((world) => { world.interactions = 'none'; }, { code: 'INVALID_TYPE', field: 'interactions' }, 'interactions not an array');
  expectRejected((world) => { world.infos = {}; }, { code: 'INVALID_TYPE', field: 'infos' }, 'infos not an array');
  expectRejected((world) => { world.dialogues = {}; }, { code: 'INVALID_TYPE', field: 'dialogues' }, 'dialogues not an array');
  expectRejected((world) => { world.roadList = {}; }, { code: 'INVALID_TYPE', field: 'roadList' }, 'roadList not an array');
  expectRejected((world) => { world.fixtures = []; }, { code: 'INVALID_TYPE', field: 'fixtures' }, 'fixtures not an object');
  expectRejected((world) => { world.entrySceneId = ''; }, { code: 'INVALID_STRING', field: 'entrySceneId' }, 'empty entrySceneId');
  expectRejected((world) => { world.entryAnchorId = 7; }, { code: 'INVALID_TYPE', field: 'entryAnchorId' }, 'non-string entryAnchorId');

  expectRejected((world) => { world.coordinates = null; }, { code: 'INVALID_TYPE', field: 'coordinates' }, 'null coordinates');
  expectRejected((world) => { world.coordinates.units = 'feet'; }, { code: 'INVALID_VALUE', field: 'coordinates.units' }, 'bad units');
  expectRejected((world) => { world.coordinates.up = 'z'; }, { code: 'INVALID_VALUE', field: 'coordinates.up' }, 'bad up axis');
  expectRejected((world) => { world.coordinates.handedness = 'left'; }, { code: 'INVALID_VALUE', field: 'coordinates.handedness' }, 'bad handedness');
  expectRejected((world) => { delete world.coordinates.handedness; }, { code: 'MISSING_FIELD', field: 'coordinates.handedness' }, 'missing handedness');
  expectRejected((world) => { world.coordinates.extra = 'x'; }, { code: 'UNKNOWN_FIELD', field: 'coordinates.extra' }, 'unknown coordinates field');
  expectRejected((world) => { world.coordinates.projection = 'perspective'; }, { code: 'UNKNOWN_FIELD', field: 'coordinates.projection' }, 'unknown coordinates projection');
});

// ---------------------------------------------------------------------------
// Duplicate IDs
// ---------------------------------------------------------------------------

test('rejects duplicate IDs in every record domain and duplicate road list order', () => {
  expectRejected((world) => {
    interactionOf(world, 'interaction-blockout-main-xiaoxiang-travel').id = 'interaction-blockout-main-yihong-travel';
  }, { code: 'DUPLICATE_ID', recordId: 'interaction-blockout-main-yihong-travel', field: 'id' }, 'duplicate interaction id');

  expectRejected((world) => {
    anchorOf(world, 'anchor-blockout-yihong-entry').id = 'anchor-main-spawn';
  }, { code: 'DUPLICATE_ID', recordId: 'anchor-main-spawn', field: 'id' }, 'duplicate anchor id across scenes');

  expectRejected((world) => {
    sceneOf(world, 'scene-blockout-yihong').id = 'scene-blockout-main';
  }, { code: 'DUPLICATE_ID', recordId: 'scene-blockout-main', field: 'id' }, 'duplicate scene id');

  expectRejected((world) => {
    world.infos.push(structuredClone(world.infos[0]));
  }, { code: 'DUPLICATE_ID', recordId: 'info-blockout-jiamu-vase', field: 'id' }, 'duplicate info id');

  expectRejected((world) => {
    world.dialogues.push(structuredClone(world.dialogues[0]));
  }, { code: 'DUPLICATE_ID', recordId: 'dialogue-blockout-daiyu', field: 'id' }, 'duplicate dialogue id');

  expectRejected((world) => {
    world.roadList.push(structuredClone(world.roadList[0]));
  }, { code: 'DUPLICATE_ID', recordId: 'roadlist-yihong', field: 'id' }, 'duplicate road list id');

  expectRejected((world) => {
    world.fixtures.characters.push(structuredClone(world.fixtures.characters[0]));
  }, { code: 'DUPLICATE_ID', recordId: 'character-blockout-daiyu', field: 'id' }, 'duplicate fixture character id');

  expectRejected((world) => {
    world.fixtures.scenes.push(structuredClone(world.fixtures.scenes[0]));
  }, { code: 'DUPLICATE_ID', recordId: 'scene-blockout-main', field: 'id' }, 'duplicate fixture scene id');

  expectRejected((world) => {
    world.fixtures.anchors.push(structuredClone(world.fixtures.anchors[0]));
  }, { code: 'DUPLICATE_ID', recordId: 'anchor-main-spawn', field: 'id' }, 'duplicate fixture anchor id');

  expectRejected((world) => {
    const main = sceneOf(world, 'scene-blockout-main');
    main.layout.push(structuredClone(main.layout[0]));
  }, { code: 'DUPLICATE_ID', recordId: 'scene-blockout-main', field: 'layout[11].id' }, 'duplicate primitive id inside one layout');

  expectRejected((world) => {
    roadOf(world, 'roadlist-xiaoxiang').order = 1;
  }, { code: 'DUPLICATE_ORDER', recordId: 'roadlist-xiaoxiang', field: 'order' }, 'duplicate road list order');

  // The same primitive id in two different scenes is allowed: targetPrimitiveId is scene-scoped.
  const shared = expectAccepted((world) => {
    primOf(world, 'scene-blockout-yihong', 'prim-yihong-ground').id = 'prim-main-ground';
  }, 'reusing a primitive id across scenes');
  assert.equal(shared.scenes[1].layout[0].id, 'prim-main-ground');
});

// ---------------------------------------------------------------------------
// Strict object shape
// ---------------------------------------------------------------------------

test('rejects unknown fields on every record kind', () => {
  expectRejected((world) => { world.scenes[1].extra = true; }, { code: 'UNKNOWN_FIELD', recordId: 'scene-blockout-yihong', field: 'extra' }, 'unknown scene field');
  expectRejected((world) => { anchorOf(world, 'anchor-main-spawn').extra = true; }, { code: 'UNKNOWN_FIELD', recordId: 'anchor-main-spawn', field: 'extra' }, 'unknown anchor field');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-ground').radius = 1; }, { code: 'UNKNOWN_FIELD', recordId: 'scene-blockout-main', field: 'layout[0].radius' }, 'unknown primitive field');
  expectRejected((world) => { primOf(world, 'scene-blockout-xiaoxiang', 'prim-xiaoxiang-daiyu').size = [1, 1, 1]; }, { code: 'UNKNOWN_FIELD', recordId: 'scene-blockout-xiaoxiang', field: 'layout[7].size' }, 'size on a capsule');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-main-yihong-travel').extra = 1; }, { code: 'UNKNOWN_FIELD', recordId: 'interaction-blockout-main-yihong-travel', field: 'extra' }, 'unknown interaction field');
  expectRejected((world) => { infoOf(world, 'info-blockout-jiamu-vase').source = 'x'; }, { code: 'UNKNOWN_FIELD', recordId: 'info-blockout-jiamu-vase', field: 'source' }, 'unknown info field');
  expectRejected((world) => { dialogueOf(world, 'dialogue-blockout-daiyu').extra = 1; }, { code: 'UNKNOWN_FIELD', recordId: 'dialogue-blockout-daiyu', field: 'extra' }, 'unknown dialogue field');
  expectRejected((world) => { world.fixtures.extra = 1; }, { code: 'UNKNOWN_FIELD', recordId: 'fixtures-dev-sandbox', field: 'extra' }, 'unknown fixture set field');
  expectRejected((world) => { world.fixtures.characters[0].extra = 1; }, { code: 'UNKNOWN_FIELD', recordId: 'character-blockout-daiyu', field: 'extra' }, 'unknown fixture character field');
  expectRejected((world) => { world.fixtures.scenes[0].extra = 1; }, { code: 'UNKNOWN_FIELD', recordId: 'scene-blockout-main', field: 'extra' }, 'unknown fixture scene field');
  expectRejected((world) => { world.fixtures.anchors[0].label = 'x'; }, { code: 'UNKNOWN_FIELD', recordId: 'anchor-main-spawn', field: 'label' }, 'label is not part of an anchor fixture');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').group = 'a'; }, { code: 'UNKNOWN_FIELD', recordId: 'roadlist-yihong', field: 'group' }, 'unknown road list field');
  expectRejected((world) => { world.fixtures.anchors[0].extra = 1; }, { code: 'UNKNOWN_FIELD', recordId: 'anchor-main-spawn', field: 'extra' }, 'unknown fixture anchor field');
});

test('rejects missing fields and wrong JSON types', () => {
  expectRejected((world) => { delete infoOf(world, 'info-blockout-jiamu-vase').title; }, { code: 'MISSING_FIELD', recordId: 'info-blockout-jiamu-vase', field: 'title' }, 'info without title');
  expectRejected((world) => { delete infoOf(world, 'info-blockout-jiamu-vase').body; }, { code: 'MISSING_FIELD', recordId: 'info-blockout-jiamu-vase', field: 'body' }, 'info without body');
  expectRejected((world) => { delete primOf(world, 'scene-blockout-main', 'prim-main-ground').size; }, { code: 'MISSING_FIELD', recordId: 'scene-blockout-main', field: 'layout[0].size' }, 'ground without size');
  expectRejected((world) => { delete anchorOf(world, 'anchor-main-spawn').kind; }, { code: 'MISSING_FIELD', recordId: 'anchor-main-spawn', field: 'kind' }, 'anchor without kind');
  expectRejected((world) => { delete interactionOf(world, 'interaction-blockout-main-yihong-travel').targetId; }, { code: 'MISSING_FIELD', recordId: 'interaction-blockout-main-yihong-travel', field: 'targetId' }, 'interaction without targetId');
  expectRejected((world) => { delete dialogueOf(world, 'dialogue-blockout-daiyu').lines; }, { code: 'MISSING_FIELD', recordId: 'dialogue-blockout-daiyu', field: 'lines' }, 'dialogue without lines');
  expectRejected((world) => { delete world.fixtures.id; }, { code: 'MISSING_FIELD', field: 'fixtures.id' }, 'fixtures without id');
  expectRejected((world) => { delete sceneOf(world, 'scene-blockout-main').id; }, { code: 'MISSING_FIELD', field: 'scenes[0].id' }, 'scene without id');
  expectRejected((world) => { delete roadOf(world, 'roadlist-yihong').targetAnchorId; }, { code: 'MISSING_FIELD', recordId: 'roadlist-yihong', field: 'targetAnchorId' }, 'road entry without targetAnchorId');
  expectRejected((world) => { delete world.fixtures.anchors[0].testOnly; }, { code: 'MISSING_FIELD', recordId: 'anchor-main-spawn', field: 'testOnly' }, 'fixture anchor without testOnly');
  expectRejected((world) => { delete world.fixtures.characters[0].canonicalName; }, { code: 'MISSING_FIELD', recordId: 'character-blockout-daiyu', field: 'canonicalName' }, 'character without canonicalName');

  expectRejected((world) => { anchorOf(world, 'anchor-main-spawn').position = '0,0,8.5'; }, { code: 'INVALID_TYPE', recordId: 'anchor-main-spawn', field: 'position' }, 'string position');
  expectRejected((world) => { anchorOf(world, 'anchor-main-spawn').position = [0, 0]; }, { code: 'INVALID_VALUE', recordId: 'anchor-main-spawn', field: 'position' }, 'two-element position');
  expectRejected((world) => { anchorOf(world, 'anchor-main-spawn').position = [0, 0, 8.5, 1]; }, { code: 'INVALID_VALUE', recordId: 'anchor-main-spawn', field: 'position' }, 'four-element position');
  expectRejected((world) => { anchorOf(world, 'anchor-main-spawn').position = [0, '0', 8.5]; }, { code: 'INVALID_TYPE', recordId: 'anchor-main-spawn', field: 'position[1]' }, 'non-numeric position element');
  expectRejected((world) => { anchorOf(world, 'anchor-main-spawn').position = [0, Infinity, 8.5]; }, { code: 'INVALID_RANGE', recordId: 'anchor-main-spawn', field: 'position[1]' }, 'non-finite position element');
  expectRejected((world) => { anchorOf(world, 'anchor-main-spawn').position = [0, 0, 1001]; }, { code: 'INVALID_RANGE', recordId: 'anchor-main-spawn', field: 'position[2]' }, 'coordinate out of range');
  expectRejected((world) => { anchorOf(world, 'anchor-main-spawn').rotationY = NaN; }, { code: 'INVALID_RANGE', recordId: 'anchor-main-spawn', field: 'rotationY' }, 'NaN rotationY');
  expectRejected((world) => { anchorOf(world, 'anchor-main-spawn').rotationY = '0'; }, { code: 'INVALID_TYPE', recordId: 'anchor-main-spawn', field: 'rotationY' }, 'string rotationY');
  expectRejected((world) => { anchorOf(world, 'anchor-main-spawn').label = ''; }, { code: 'INVALID_STRING', recordId: 'anchor-main-spawn', field: 'label' }, 'empty anchor label');
  expectRejected((world) => { anchorOf(world, 'anchor-main-spawn').kind = 5; }, { code: 'INVALID_TYPE', recordId: 'anchor-main-spawn', field: 'kind' }, 'numeric anchor kind');
  expectRejected((world) => { anchorOf(world, 'anchor-main-spawn').kind = 'portal'; }, { code: 'INVALID_VALUE', recordId: 'anchor-main-spawn', field: 'kind' }, 'unknown anchor kind');

  expectRejected((world) => { sceneOf(world, 'scene-blockout-yihong').annotations = []; }, { code: 'UNKNOWN_FIELD', recordId: 'scene-blockout-yihong', field: 'annotations' }, 'unknown scene array');
  expectRejected((world) => { sceneOf(world, 'scene-blockout-yihong').kind = 'garden'; }, { code: 'INVALID_VALUE', recordId: 'scene-blockout-yihong', field: 'kind' }, 'unknown scene kind');
  expectRejected((world) => { sceneOf(world, 'scene-blockout-yihong').kind = 1; }, { code: 'INVALID_TYPE', recordId: 'scene-blockout-yihong', field: 'kind' }, 'numeric scene kind');
  expectRejected((world) => { sceneOf(world, 'scene-blockout-yihong').title = ''; }, { code: 'INVALID_STRING', recordId: 'scene-blockout-yihong', field: 'title' }, 'empty scene title');
  expectRejected((world) => { sceneOf(world, 'scene-blockout-yihong').anchors = {}; }, { code: 'INVALID_TYPE', recordId: 'scene-blockout-yihong', field: 'anchors' }, 'anchors not an array');
  expectRejected((world) => { sceneOf(world, 'scene-blockout-yihong').layout = {}; }, { code: 'INVALID_TYPE', recordId: 'scene-blockout-yihong', field: 'layout' }, 'layout not an array');
  expectRejected((world) => { sceneOf(world, 'scene-blockout-yihong').parentSceneId = 7; }, { code: 'INVALID_TYPE', recordId: 'scene-blockout-yihong', field: 'parentSceneId' }, 'numeric parentSceneId');
  expectRejected((world) => { sceneOf(world, 'scene-blockout-yihong').parentSceneId = ''; }, { code: 'INVALID_TYPE', recordId: 'scene-blockout-yihong', field: 'parentSceneId' }, 'empty parentSceneId');
  expectRejected((world) => { sceneOf(world, 'scene-blockout-main').anchors[0] = 'oops'; }, { code: 'INVALID_TYPE', field: 'scenes[0].anchors[0]' }, 'anchor entry not an object');
  expectRejected((world) => { sceneOf(world, 'scene-blockout-main').layout[0] = 'oops'; }, { code: 'INVALID_TYPE', recordId: 'scene-blockout-main', field: 'layout[0]' }, 'primitive entry not an object');
  expectRejected((world) => { world.scenes[0] = 'oops'; }, { code: 'INVALID_TYPE', field: 'scenes[0]' }, 'scene entry not an object');
  expectRejected((world) => { world.interactions[0] = 'oops'; }, { code: 'INVALID_TYPE', field: 'interactions[0]' }, 'interaction entry not an object');

  expectRejected((world) => { infoOf(world, 'info-blockout-jiamu-vase').title = 5; }, { code: 'INVALID_TYPE', recordId: 'info-blockout-jiamu-vase', field: 'title' }, 'numeric info title');
  expectRejected((world) => { dialogueOf(world, 'dialogue-blockout-daiyu').lines = '文本'; }, { code: 'INVALID_TYPE', recordId: 'dialogue-blockout-daiyu', field: 'lines' }, 'string dialogue lines');
  expectRejected((world) => { dialogueOf(world, 'dialogue-blockout-daiyu').speakerCharacterId = 5; }, { code: 'INVALID_TYPE', recordId: 'dialogue-blockout-daiyu', field: 'speakerCharacterId' }, 'numeric speaker id');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-main-yihong-travel').prompt = ''; }, { code: 'INVALID_STRING', recordId: 'interaction-blockout-main-yihong-travel', field: 'prompt' }, 'empty interaction prompt');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').order = '1'; }, { code: 'INVALID_TYPE', recordId: 'roadlist-yihong', field: 'order' }, 'string road order');
  expectRejected((world) => { world.fixtures.characters = {}; }, { code: 'INVALID_TYPE', recordId: 'fixtures-dev-sandbox', field: 'characters' }, 'fixture characters not an array');
  expectRejected((world) => { world.fixtures.scenes = {}; }, { code: 'INVALID_TYPE', recordId: 'fixtures-dev-sandbox', field: 'scenes' }, 'fixture scenes not an array');
  expectRejected((world) => { world.fixtures.anchors = {}; }, { code: 'INVALID_TYPE', recordId: 'fixtures-dev-sandbox', field: 'anchors' }, 'fixture anchors not an array');
});

// ---------------------------------------------------------------------------
// Interactions
// ---------------------------------------------------------------------------

test('rejects unknown actions and triggers and unsupported trigger/action combinations', () => {
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').action = 'teleport'; }, { code: 'UNKNOWN_ACTION', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'action' }, 'unknown action');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').action = 5; }, { code: 'INVALID_TYPE', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'action' }, 'numeric action');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').trigger = 'hover'; }, { code: 'UNKNOWN_TRIGGER', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'trigger' }, 'unknown trigger');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').trigger = 'enter-zone'; }, { code: 'UNSUPPORTED_COMBINATION', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'trigger' }, 'talk with enter-zone');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-jiamu-vase-inspect').trigger = 'enter-zone'; }, { code: 'UNSUPPORTED_COMBINATION', recordId: 'interaction-blockout-jiamu-vase-inspect', field: 'trigger' }, 'inspect with enter-zone');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-main-yihong-travel').trigger = 'click'; }, { code: 'UNSUPPORTED_COMBINATION', recordId: 'interaction-blockout-main-yihong-travel', field: 'trigger' }, 'travel with click');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-main-yihong-travel').targetPrimitiveId = 'prim-main-ground'; }, { code: 'UNSUPPORTED_COMBINATION', recordId: 'interaction-blockout-main-yihong-travel', field: 'targetPrimitiveId' }, 'travel with targetPrimitiveId');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-main-yihong-travel').maxDistance = 3.2; }, { code: 'UNSUPPORTED_COMBINATION', recordId: 'interaction-blockout-main-yihong-travel', field: 'maxDistance' }, 'travel with maxDistance');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').targetAnchorId = 'anchor-blockout-main-yihong-entry'; }, { code: 'UNSUPPORTED_COMBINATION', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'targetAnchorId' }, 'talk with targetAnchorId');
  expectRejected((world) => { delete interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').targetPrimitiveId; }, { code: 'MISSING_FIELD', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'targetPrimitiveId' }, 'click without targetPrimitiveId');
  expectRejected((world) => { delete interactionOf(world, 'interaction-blockout-jiamu-vase-inspect').targetPrimitiveId; }, { code: 'MISSING_FIELD', recordId: 'interaction-blockout-jiamu-vase-inspect', field: 'targetPrimitiveId' }, 'inspect without targetPrimitiveId');
  expectRejected((world) => { delete interactionOf(world, 'interaction-blockout-yihong-return').targetAnchorId; }, { code: 'MISSING_FIELD', recordId: 'interaction-blockout-yihong-return', field: 'targetAnchorId' }, 'travel without targetAnchorId');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').maxDistance = 0.4; }, { code: 'INVALID_RANGE', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'maxDistance' }, 'maxDistance below 0.5');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').maxDistance = 0.49; }, { code: 'INVALID_RANGE', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'maxDistance' }, 'maxDistance 0.49');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').maxDistance = 10.01; }, { code: 'INVALID_RANGE', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'maxDistance' }, 'maxDistance above 10');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').maxDistance = Infinity; }, { code: 'INVALID_RANGE', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'maxDistance' }, 'non-finite maxDistance');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').maxDistance = '3.2'; }, { code: 'INVALID_TYPE', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'maxDistance' }, 'string maxDistance');

  // maxDistance is optional for click interactions (runtime default is 3.2) and boundary values 0.5 / 10 are accepted.
  const withoutMax = expectAccepted((world) => { delete interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').maxDistance; }, 'click without maxDistance');
  assert.equal(withoutMax.interactions.find((item) => item.id === 'interaction-blockout-xiaoxiang-daiyu-talk').maxDistance, undefined);
  expectAccepted((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').maxDistance = 0.5; }, 'maxDistance 0.5 boundary');
  expectAccepted((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').maxDistance = 10; }, 'maxDistance 10 boundary');
});

test('rejects dangling references from interactions, dialogues, road list and entry', () => {
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-jiamu-vase-inspect').targetId = 'info-nope'; }, { code: 'DANGLING_REFERENCE', recordId: 'interaction-blockout-jiamu-vase-inspect', field: 'targetId' }, 'inspect targetId missing');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-jiamu-vase-inspect').targetId = 'dialogue-blockout-daiyu'; }, { code: 'DANGLING_REFERENCE', recordId: 'interaction-blockout-jiamu-vase-inspect', field: 'targetId' }, 'inspect targetId points at a dialogue');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').targetId = 'dialogue-nope'; }, { code: 'DANGLING_REFERENCE', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'targetId' }, 'talk targetId missing');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').targetId = 'info-blockout-jiamu-vase'; }, { code: 'DANGLING_REFERENCE', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'targetId' }, 'talk targetId points at an info');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').anchorId = 'anchor-nope'; }, { code: 'DANGLING_REFERENCE', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'anchorId' }, 'interaction anchorId missing');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').anchorId = 'anchor-blockout-xiaoxiang-door'; }, { code: 'INVALID_ANCHOR_KIND', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'anchorId' }, 'click interaction anchored to a door');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').sceneId = 'scene-nope'; }, { code: 'DANGLING_REFERENCE', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'sceneId' }, 'interaction sceneId missing');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').anchorId = 'anchor-main-spawn'; }, { code: 'DANGLING_REFERENCE', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'anchorId' }, 'interaction anchor lives in another scene');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').targetPrimitiveId = 'prim-nope'; }, { code: 'DANGLING_REFERENCE', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'targetPrimitiveId' }, 'targetPrimitiveId missing');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').targetPrimitiveId = 'prim-yihong-ground'; }, { code: 'DANGLING_REFERENCE', recordId: 'interaction-blockout-xiaoxiang-daiyu-talk', field: 'targetPrimitiveId' }, 'targetPrimitiveId lives in another scene');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-main-yihong-travel').targetId = 'scene-nope'; }, { code: 'DANGLING_REFERENCE', recordId: 'interaction-blockout-main-yihong-travel', field: 'targetId' }, 'travel targetId missing');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-main-yihong-travel').targetAnchorId = 'anchor-nope'; }, { code: 'DANGLING_REFERENCE', recordId: 'interaction-blockout-main-yihong-travel', field: 'targetAnchorId' }, 'travel targetAnchorId missing');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-main-yihong-travel').targetAnchorId = 'anchor-blockout-main-jiamu-return'; }, { code: 'DANGLING_REFERENCE', recordId: 'interaction-blockout-main-yihong-travel', field: 'targetAnchorId' }, 'travel targetAnchorId lives in another scene');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-main-yihong-travel').targetAnchorId = 'anchor-blockout-yihong-door'; }, { code: 'INVALID_ANCHOR_KIND', recordId: 'interaction-blockout-main-yihong-travel', field: 'targetAnchorId' }, 'travel targetAnchorId is a door');
  expectRejected((world) => { interactionOf(world, 'interaction-blockout-xiaoxiang-return').targetId = 'scene-blockout-xiaoxiang'; }, { code: 'INVALID_TARGET', recordId: 'interaction-blockout-xiaoxiang-return', field: 'targetId' }, 'travel targets its own scene');
  expectRejected((world) => { patchAnchor(world, 'anchor-blockout-yihong-door', { kind: 'interaction' }); }, { code: 'INVALID_ANCHOR_KIND', recordId: 'interaction-blockout-yihong-return', field: 'anchorId' }, 'travel anchored to a non-door');
  expectRejected((world) => { patchAnchor(world, 'anchor-blockout-yihong-entry', { kind: 'interaction' }); }, { code: 'INVALID_ANCHOR_KIND', recordId: 'interaction-blockout-main-yihong-travel', field: 'targetAnchorId' }, 'travel arrives on a non-arrival anchor');

  expectRejected((world) => { dialogueOf(world, 'dialogue-blockout-daiyu').speakerCharacterId = 'character-nobody'; }, { code: 'DANGLING_REFERENCE', recordId: 'dialogue-blockout-daiyu', field: 'speakerCharacterId' }, 'dialogue speaker missing');
  expectRejected((world) => { dialogueOf(world, 'dialogue-blockout-daiyu').speakerCharacterId = 'character-blockout-daiyu '; }, { code: 'DANGLING_REFERENCE', recordId: 'dialogue-blockout-daiyu', field: 'speakerCharacterId' }, 'dialogue speaker must match exactly');

  expectRejected((world) => { roadOf(world, 'roadlist-yihong').targetSceneId = 'scene-nope'; }, { code: 'DANGLING_REFERENCE', recordId: 'roadlist-yihong', field: 'targetSceneId' }, 'road list target scene missing');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').targetAnchorId = 'anchor-nope'; }, { code: 'DANGLING_REFERENCE', recordId: 'roadlist-yihong', field: 'targetAnchorId' }, 'road list target anchor missing');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').targetAnchorId = 'anchor-blockout-main-jiamu-return'; }, { code: 'DANGLING_REFERENCE', recordId: 'roadlist-yihong', field: 'targetAnchorId' }, 'road list anchor lives in another scene');

  expectRejected((world) => { world.fixtures.scenes.push({ id: 'scene-ghost', name: '幽灵', status: 'blockout', testOnly: true }); }, { code: 'DANGLING_REFERENCE', recordId: 'scene-ghost', field: 'id' }, 'fixture scene without runtime scene');
  expectRejected((world) => { world.fixtures.anchors.push({ id: 'anchor-ghost', sceneId: 'scene-blockout-main', kind: 'interaction', position: [0, 0, 0], rotationY: 0, testOnly: true }); }, { code: 'DANGLING_REFERENCE', recordId: 'anchor-ghost', field: 'id' }, 'fixture anchor without runtime anchor');
  const extraCharacter = expectAccepted((world) => { world.fixtures.characters.push({ id: 'character-ghost', canonicalName: '幽灵', testOnly: true }); world.dialogues[0].speakerCharacterId = 'character-ghost'; }, 'fixture-only character satisfies dialogue speaker check');
  assert.equal(extraCharacter.fixtures.characters.length, 3);

  expectRejected((world) => { sceneOf(world, 'scene-blockout-yihong').parentSceneId = 'scene-nope'; }, { code: 'DANGLING_REFERENCE', recordId: 'scene-blockout-yihong', field: 'parentSceneId' }, 'subscene parent missing');
  expectRejected((world) => { world.entrySceneId = 'scene-nope'; }, { code: 'DANGLING_REFERENCE', recordId: 'world-dev-sandbox', field: 'entrySceneId' }, 'entry scene missing');
  expectRejected((world) => { world.entryAnchorId = 'anchor-nope'; }, { code: 'DANGLING_REFERENCE', recordId: 'world-dev-sandbox', field: 'entryAnchorId' }, 'entry anchor missing');
});

test('rejects invalid scene graph, entry scene and spawn anchor definitions', () => {
  expectRejected((world) => {
    sceneOf(world, 'scene-blockout-main').kind = 'subscene';
    sceneOf(world, 'scene-blockout-main').parentSceneId = 'scene-blockout-main';
  }, { code: 'INVALID_SCENE_GRAPH', field: 'scenes' }, 'no main scene');

  expectRejected((world) => {
    sceneOf(world, 'scene-blockout-yihong').kind = 'main';
    sceneOf(world, 'scene-blockout-yihong').parentSceneId = null;
  }, { code: 'INVALID_SCENE_GRAPH', field: 'scenes' }, 'two main scenes');

  expectRejected((world) => { sceneOf(world, 'scene-blockout-yihong').parentSceneId = null; }, { code: 'INVALID_SCENE_GRAPH', recordId: 'scene-blockout-yihong', field: 'parentSceneId' }, 'subscene with null parent');
  expectRejected((world) => { sceneOf(world, 'scene-blockout-main').parentSceneId = 'scene-blockout-main'; }, { code: 'INVALID_SCENE_GRAPH', recordId: 'scene-blockout-main', field: 'parentSceneId' }, 'main scene with a parent');
  expectRejected((world) => { sceneOf(world, 'scene-blockout-yihong').parentSceneId = 'scene-blockout-xiaoxiang'; }, { code: 'INVALID_SCENE_GRAPH', recordId: 'scene-blockout-yihong', field: 'parentSceneId' }, 'subscene parented to a sibling');
  expectRejected((world) => { sceneOf(world, 'scene-blockout-jiamu').kind = 'subscene'; sceneOf(world, 'scene-blockout-jiamu').parentSceneId = 'scene-blockout-xiaoxiang'; }, { code: 'INVALID_SCENE_GRAPH', recordId: 'scene-blockout-jiamu', field: 'parentSceneId' }, 'subscene parented to a sibling (2)');

  expectRejected((world) => { world.entrySceneId = 'scene-blockout-yihong'; }, { code: 'INVALID_ENTRY', recordId: 'world-dev-sandbox', field: 'entrySceneId' }, 'entry scene is a subscene');
  expectRejected((world) => { world.entrySceneId = 'scene-blockout-xiaoxiang'; }, { code: 'INVALID_ENTRY', recordId: 'world-dev-sandbox', field: 'entrySceneId' }, 'entry scene is a subscene (2)');
  expectRejected((world) => { world.entryAnchorId = 'anchor-blockout-main-jiamu-return'; }, { code: 'INVALID_ANCHOR_KIND', recordId: 'world-dev-sandbox', field: 'entryAnchorId' }, 'entry anchor is an arrival anchor');
  expectRejected((world) => { world.entryAnchorId = 'anchor-blockout-main-jiamu-door'; }, { code: 'INVALID_ANCHOR_KIND', recordId: 'world-dev-sandbox', field: 'entryAnchorId' }, 'entry anchor is a door anchor');
  expectRejected((world) => { world.entryAnchorId = 'anchor-blockout-yihong-entry'; }, { code: 'DANGLING_REFERENCE', recordId: 'world-dev-sandbox', field: 'entryAnchorId' }, 'entry anchor exists but not in entry scene');
  expectRejected((world) => { delete anchorOf(world, 'anchor-main-spawn').kind; }, { code: 'MISSING_FIELD', recordId: 'anchor-main-spawn', field: 'kind' }, 'spawn without kind');

  const outside = expectRejected((world) => { moveAnchor(world, 'anchor-main-spawn', [0, 0, 20]); }, { code: 'ANCHOR_NOT_ON_GROUND', recordId: 'anchor-main-spawn', field: 'position' }, 'spawn outside walkable ground');
  assert.ok(outside.some((error) => error.code === 'ANCHOR_NOT_ON_GROUND' && error.message.includes('anchor-main-spawn')));

  const inWall = expectRejected((world) => { moveAnchor(world, 'anchor-main-spawn', [-4.5, 0, -11.8]); }, { code: 'ANCHOR_BLOCKED', recordId: 'anchor-main-spawn', field: 'position' }, 'spawn inside a wall');
  assert.ok(inWall.some((error) => error.code === 'ANCHOR_BLOCKED' && error.message.includes('prim-main-wall-north-center-west')));

  expectRejected((world) => { moveAnchor(world, 'anchor-main-spawn', [0, 0, 12.05]); }, { code: 'ANCHOR_NOT_ON_GROUND', recordId: 'anchor-main-spawn', field: 'position' }, 'spawn just beyond the south edge');
  expectRejected((world) => { moveAnchor(world, 'anchor-main-spawn', [15.7, 0, 0]); }, { code: 'ANCHOR_BLOCKED', recordId: 'anchor-main-spawn', field: 'position' }, 'spawn inside the east boundary wall');
});

// ---------------------------------------------------------------------------
// Anchors, geometry and alignment
// ---------------------------------------------------------------------------

test('rejects invalid anchor radii and validates door trigger radii', () => {
  expectRejected((world) => { anchorOf(world, 'anchor-blockout-main-yihong-door').radius = 0.2; }, { code: 'INVALID_RANGE', recordId: 'anchor-blockout-main-yihong-door', field: 'radius' }, 'door radius below 0.3');
  expectRejected((world) => { anchorOf(world, 'anchor-blockout-main-yihong-door').radius = 2.6; }, { code: 'INVALID_RANGE', recordId: 'anchor-blockout-main-yihong-door', field: 'radius' }, 'door radius above 2.5');
  expectRejected((world) => { anchorOf(world, 'anchor-blockout-main-yihong-door').radius = 0; }, { code: 'INVALID_RANGE', recordId: 'anchor-blockout-main-yihong-door', field: 'radius' }, 'door radius zero');
  expectRejected((world) => { delete anchorOf(world, 'anchor-blockout-main-yihong-door').radius; }, { code: 'MISSING_FIELD', recordId: 'anchor-blockout-main-yihong-door', field: 'radius' }, 'door radius missing');
  expectRejected((world) => { anchorOf(world, 'anchor-blockout-main-yihong-door').radius = '0.9'; }, { code: 'INVALID_TYPE', recordId: 'anchor-blockout-main-yihong-door', field: 'radius' }, 'door radius string');
  expectRejected((world) => { anchorOf(world, 'anchor-blockout-xiaoxiang-daiyu-approach').radius = -0.1; }, { code: 'INVALID_RANGE', recordId: 'anchor-blockout-xiaoxiang-daiyu-approach', field: 'radius' }, 'negative non-door radius');
  expectRejected((world) => { anchorOf(world, 'anchor-blockout-xiaoxiang-daiyu-approach').radius = 11; }, { code: 'INVALID_RANGE', recordId: 'anchor-blockout-xiaoxiang-daiyu-approach', field: 'radius' }, 'oversized non-door radius');
  expectAccepted((world) => { patchAnchor(world, 'anchor-blockout-main-yihong-door', { radius: 0.3 }); }, 'door radius 0.3 boundary');
  // Raising the yihong trigger radius to the 2.5 maximum is valid once its return anchor sits outside it.
  expectAccepted((world) => {
    patchAnchor(world, 'anchor-blockout-main-yihong-door', { radius: 2.5 });
    moveAnchor(world, 'anchor-blockout-main-yihong-return', [-9, 0, -8.2]);
  }, 'door radius 2.5 boundary');
  expectRejected((world) => { patchAnchor(world, 'anchor-blockout-main-yihong-door', { radius: 2.5 }); }, { code: 'ANCHOR_IN_TRIGGER', recordId: 'interaction-blockout-yihong-return', field: 'targetAnchorId' }, 'enlarged door trigger swallows the unchanged return anchor');
});

test('rejects anchors that are outside walkable ground or inside solid collider footprints', () => {
  // Outside any ground footprint (a subscene case).
  expectRejected((world) => { moveAnchor(world, 'anchor-blockout-yihong-entry', [0, 0, 3.5]); }, { code: 'ANCHOR_NOT_ON_GROUND', recordId: 'anchor-blockout-yihong-entry', field: 'position' }, 'arrival anchor outside the room ground');
  expectRejected((world) => { moveAnchor(world, 'anchor-blockout-xiaoxiang-daiyu-approach', [0, 0, -4.4]); }, { code: 'ANCHOR_BLOCKED', recordId: 'anchor-blockout-xiaoxiang-daiyu-approach', field: 'position' }, 'approach anchor in the north wall');
  expectRejected((world) => { moveAnchor(world, 'anchor-blockout-xiaoxiang-daiyu-approach', [5.8, 0, 0]); }, { code: 'ANCHOR_BLOCKED', recordId: 'anchor-blockout-xiaoxiang-daiyu-approach', field: 'position' }, 'approach anchor in the west wall');
  expectRejected((world) => { moveAnchor(world, 'anchor-blockout-xiaoxiang-zijuan-approach', [1.25, 0, 4.3]); }, { code: 'ANCHOR_BLOCKED', recordId: 'anchor-blockout-xiaoxiang-zijuan-approach', field: 'position' }, 'anchor in a doorFrame pillar');
  expectRejected((world) => { moveAnchor(world, 'anchor-blockout-xiaoxiang-daiyu-approach', [6.3, 0, 0.5]); }, { code: 'ANCHOR_NOT_ON_GROUND', recordId: 'anchor-blockout-xiaoxiang-daiyu-approach', field: 'position' }, 'anchor beyond the room floor');

  // A click target is non-solid for this check, so the approach anchor may sit inside the target footprint...
  expectAccepted((world) => { moveAnchor(world, 'anchor-blockout-xiaoxiang-daiyu-approach', [-2.3, 0, -0.4]); }, 'approach anchor at the non-solid target capsule center');
  // ...but the solid pedestal under an inspectable prop still blocks the approach anchor.
  const pedestal = expectRejected((world) => { moveAnchor(world, 'anchor-blockout-jiamu-vase-approach', [-1.6, 0, -1.2]); }, { code: 'ANCHOR_BLOCKED', recordId: 'anchor-blockout-jiamu-vase-approach', field: 'position' }, 'approach anchor inside the solid pedestal under the target prop');
  assert.ok(pedestal.some((error) => error.code === 'ANCHOR_BLOCKED' && error.message.includes('prim-jiamu-pedestal-vase')));

  // The exclusion only covers the declared target primitive: point the interaction at the other capsule
  // while keeping the approach inside the Daiyu capsule footprint, and the solid capsule blocks the anchor.
  const otherTarget = expectRejected((world) => {
    moveAnchor(world, 'anchor-blockout-xiaoxiang-daiyu-approach', [-2.3, 0, -0.4]);
    interactionOf(world, 'interaction-blockout-xiaoxiang-daiyu-talk').targetPrimitiveId = 'prim-xiaoxiang-zijuan';
  }, { code: 'ANCHOR_BLOCKED', recordId: 'anchor-blockout-xiaoxiang-daiyu-approach', field: 'position' }, 'non-target solid capsule blocks the approach anchor');
  assert.ok(otherTarget.some((error) => error.code === 'ANCHOR_BLOCKED' && error.message.includes('prim-xiaoxiang-daiyu')));

  const pillarBlocker = expectRejected((world) => { moveAnchor(world, 'anchor-main-spawn', [1.25, 0, -11.8]); }, { code: 'ANCHOR_BLOCKED', recordId: 'anchor-main-spawn', field: 'position' }, 'spawn inside a doorframe pillar');
  assert.ok(pillarBlocker.some((error) => error.message.includes('prim-main-doorframe-xiaoxiang#pillar-right')));
  expectAccepted((world) => { moveAnchor(world, 'anchor-main-spawn', [0, 0, -11.8]); }, 'spawn in the free doorway passage');
});

test('rejects arrival anchors that fall inside an enter-zone travel trigger of the target scene', () => {
  const xiaoxiangInside = expectRejected((world) => {
    moveAnchor(world, 'anchor-blockout-xiaoxiang-entry', [0, 0, 3.6]);
  }, { code: 'ANCHOR_IN_TRIGGER', recordId: 'interaction-blockout-main-xiaoxiang-travel', field: 'targetAnchorId' }, 'xiaoxiang arrival at the return door trigger');
  assert.ok(xiaoxiangInside.some((error) => error.code === 'ANCHOR_IN_TRIGGER' && error.recordId === 'roadlist-xiaoxiang' && error.field === 'targetAnchorId'), 'road list also rejects the trigger-overlapping arrival anchor');

  const mainInside = expectRejected((world) => {
    moveAnchor(world, 'anchor-blockout-main-xiaoxiang-return', [0, 0, -10.8]);
  }, { code: 'ANCHOR_IN_TRIGGER', recordId: 'interaction-blockout-xiaoxiang-return', field: 'targetAnchorId' }, 'main return anchor inside a doorway trigger');

  expectRejected((world) => {
    moveAnchor(world, 'anchor-blockout-main-yihong-return', [-8.3, 0, -10.8]);
  }, { code: 'ANCHOR_IN_TRIGGER', recordId: 'interaction-blockout-yihong-return', field: 'targetAnchorId' }, 'main return anchor inside the neighbouring doorway trigger');

  expectRejected((world) => {
    moveAnchor(world, 'anchor-blockout-jiamu-entry', [0.79, 0, 2.1]);
  }, { code: 'ANCHOR_IN_TRIGGER', recordId: 'roadlist-jiamu', field: 'targetAnchorId' }, 'arrival anchor just inside the jiamu trigger');

  // Strictly outside at exactly the trigger radius: 2D distance == radius is accepted.
  expectAccepted((world) => { moveAnchor(world, 'anchor-blockout-xiaoxiang-entry', [0.8, 0, 3.6]); }, 'arrival anchor on the trigger radius boundary');
  expectAccepted((world) => { moveAnchor(world, 'anchor-blockout-xiaoxiang-entry', [0, 0, 2.8]); }, 'arrival anchor beyond the trigger radius boundary north of xiaoxiang');
  expectAccepted((world) => { moveAnchor(world, 'anchor-blockout-xiaoxiang-entry', [0.81, 0, 3.6]); }, 'arrival anchor just outside the trigger radius');
});

// ---------------------------------------------------------------------------
// Blockout primitives
// ---------------------------------------------------------------------------

test('rejects unknown primitives, illegal sizes and invalid doorFrame openings', () => {
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-ground').type = 'sphere'; }, { code: 'UNKNOWN_PRIMITIVE', recordId: 'scene-blockout-main', field: 'layout[0].type' }, 'unknown primitive type');
  expectRejected((world) => { delete primOf(world, 'scene-blockout-main', 'prim-main-ground').type; }, { code: 'MISSING_FIELD', recordId: 'scene-blockout-main', field: 'layout[0].type' }, 'missing primitive type');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-ground').type = 5; }, { code: 'INVALID_TYPE', recordId: 'scene-blockout-main', field: 'layout[0].type' }, 'numeric primitive type');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-ground').id = 'Prim Main Ground'; }, { code: 'INVALID_ID', recordId: 'scene-blockout-main', field: 'layout[0].id' }, 'non-kebab primitive id');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-ground').id = ''; }, { code: 'INVALID_STRING', recordId: 'scene-blockout-main', field: 'layout[0].id' }, 'empty primitive id');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-ground').id = 5; }, { code: 'INVALID_TYPE', recordId: 'scene-blockout-main', field: 'layout[0].id' }, 'numeric primitive id');

  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-wall-north-west').size = [0, 2.7, 0.4]; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[1].size[0]' }, 'zero width wall');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-wall-north-west').size = [5.6, 0, 0.4]; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[1].size[1]' }, 'zero height wall');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-wall-north-west').size = [5.6, 2.7, -0.4]; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[1].size[2]' }, 'negative depth wall');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-wall-north-west').size = [101, 2.7, 0.4]; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[1].size[0]' }, 'dimension over 100');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-wall-south').size = [100.5, 2.7, 0.4]; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[5].size[0]' }, 'dimension slightly over 100');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-wall-north-west').size = [5.6, 20.5, 0.4]; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[1].size[1]' }, 'height over 20');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-ground').size = [32, 21, 24]; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[0].size[1]' }, 'ground thickness over 20');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-wall-north-west').size = [5.6, -2.7, 0.4]; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[1].size[1]' }, 'negative wall height');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-wall-north-west').size = [5.6, 2.7, Infinity]; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[1].size[2]' }, 'non-finite size');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-wall-north-west').size = [5.6, 2.7, '0.4']; }, { code: 'INVALID_TYPE', recordId: 'scene-blockout-main', field: 'layout[1].size[2]' }, 'string size element');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-wall-north-west').size = [5.6, 2.7]; }, { code: 'INVALID_VALUE', recordId: 'scene-blockout-main', field: 'layout[1].size' }, 'two-element size');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-ground').position = [Infinity, -0.1, 0]; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[0].position[0]' }, 'non-finite primitive position');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-ground').position = [0, -0.1]; }, { code: 'INVALID_VALUE', recordId: 'scene-blockout-main', field: 'layout[0].position' }, 'short primitive position');

  expectRejected((world) => { primOf(world, 'scene-blockout-xiaoxiang', 'prim-xiaoxiang-daiyu').radius = 0; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-xiaoxiang', field: 'layout[7].radius' }, 'capsule radius zero');
  expectRejected((world) => { primOf(world, 'scene-blockout-xiaoxiang', 'prim-xiaoxiang-daiyu').radius = 10.5; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-xiaoxiang', field: 'layout[7].radius' }, 'capsule radius over 10');
  expectRejected((world) => { primOf(world, 'scene-blockout-xiaoxiang', 'prim-xiaoxiang-daiyu').height = 0; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-xiaoxiang', field: 'layout[7].height' }, 'capsule height zero');
  expectRejected((world) => { primOf(world, 'scene-blockout-xiaoxiang', 'prim-xiaoxiang-zijuan').height = 20.5; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-xiaoxiang', field: 'layout[8].height' }, 'capsule height over 20');
  expectRejected((world) => { primOf(world, 'scene-blockout-jiamu', 'prim-jiamu-vase').radius = -0.2; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-jiamu', field: 'layout[9].radius' }, 'cylinder negative radius');
  expectRejected((world) => { delete primOf(world, 'scene-blockout-xiaoxiang', 'prim-xiaoxiang-daiyu').radius; }, { code: 'MISSING_FIELD', recordId: 'scene-blockout-xiaoxiang', field: 'layout[7].radius' }, 'capsule without radius');
  expectRejected((world) => { delete primOf(world, 'scene-blockout-jiamu', 'prim-jiamu-vase').height; }, { code: 'MISSING_FIELD', recordId: 'scene-blockout-jiamu', field: 'layout[9].height' }, 'cylinder without height');

  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-doorframe-yihong').openingWidth = 2.8; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[8].openingWidth' }, 'openingWidth equals outer width');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-doorframe-yihong').openingWidth = 3.2; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[8].openingWidth' }, 'openingWidth above outer width');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-doorframe-yihong').openingHeight = 2.7; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[8].openingHeight' }, 'openingHeight equals outer height');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-doorframe-yihong').openingWidth = 0; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[8].openingWidth' }, 'openingWidth zero');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-doorframe-yihong').openingHeight = -1; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[8].openingHeight' }, 'negative openingHeight');
  expectRejected((world) => { delete primOf(world, 'scene-blockout-main', 'prim-main-doorframe-yihong').openingHeight; }, { code: 'MISSING_FIELD', recordId: 'scene-blockout-main', field: 'layout[8].openingHeight' }, 'doorFrame without openingHeight');
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-doorframe-yihong').openingWidth = '2.2'; }, { code: 'INVALID_TYPE', recordId: 'scene-blockout-main', field: 'layout[8].openingWidth' }, 'string openingWidth');

  // A doorFrame whose opening is as wide as the frame has no pillars, so geometry checks no longer apply to it.
  expectRejected((world) => { primOf(world, 'scene-blockout-main', 'prim-main-doorframe-yihong').size = [2.2, 2.7, 0.4]; }, { code: 'INVALID_RANGE', recordId: 'scene-blockout-main', field: 'layout[8].openingWidth' }, 'frame narrowed below opening');
});

// ---------------------------------------------------------------------------
// Info, dialogue and road list content
// ---------------------------------------------------------------------------

test('rejects invalid info and dialogue records and testOnly mixing', () => {
  expectRejected((world) => { infoOf(world, 'info-blockout-jiamu-vase').title = ''; }, { code: 'INVALID_STRING', recordId: 'info-blockout-jiamu-vase', field: 'title' }, 'empty info title');
  expectRejected((world) => { infoOf(world, 'info-blockout-jiamu-vase').body = '   '; }, { code: 'INVALID_STRING', recordId: 'info-blockout-jiamu-vase', field: 'body' }, 'whitespace info body');
  expectRejected((world) => { infoOf(world, 'info-blockout-jiamu-vase').id = 'dialogue-blockout-fake'; }, { code: 'INVALID_ID', recordId: 'dialogue-blockout-fake', field: 'id' }, 'info with dialogue prefix');
  expectRejected((world) => { infoOf(world, 'info-blockout-jiamu-vase').testOnly = false; }, { code: 'INVALID_TEST_ONLY', recordId: 'info-blockout-jiamu-vase', field: 'testOnly' }, 'info testOnly false');

  expectRejected((world) => { dialogueOf(world, 'dialogue-blockout-daiyu').lines = []; }, { code: 'INVALID_RANGE', recordId: 'dialogue-blockout-daiyu', field: 'lines' }, 'dialogue with zero lines');
  expectRejected((world) => { dialogueOf(world, 'dialogue-blockout-daiyu').lines = new Array(13).fill('占位对白：多余台词'); }, { code: 'INVALID_RANGE', recordId: 'dialogue-blockout-daiyu', field: 'lines' }, 'dialogue with thirteen lines');
  expectRejected((world) => { dialogueOf(world, 'dialogue-blockout-daiyu').lines[1] = ''; }, { code: 'INVALID_STRING', recordId: 'dialogue-blockout-daiyu', field: 'lines[1]' }, 'empty dialogue line');
  expectRejected((world) => { dialogueOf(world, 'dialogue-blockout-daiyu').lines[2] = '  '; }, { code: 'INVALID_STRING', recordId: 'dialogue-blockout-daiyu', field: 'lines[2]' }, 'whitespace dialogue line');
  expectRejected((world) => { dialogueOf(world, 'dialogue-blockout-daiyu').lines[0] = 5; }, { code: 'INVALID_TYPE', recordId: 'dialogue-blockout-daiyu', field: 'lines[0]' }, 'numeric dialogue line');
  expectRejected((world) => { dialogueOf(world, 'dialogue-blockout-daiyu').id = 'daiyu-dialogue'; }, { code: 'INVALID_ID', recordId: 'daiyu-dialogue', field: 'id' }, 'dialogue without prefix');
  expectRejected((world) => { dialogueOf(world, 'dialogue-blockout-daiyu').testOnly = false; }, { code: 'INVALID_TEST_ONLY', recordId: 'dialogue-blockout-daiyu', field: 'testOnly' }, 'dialogue testOnly false');

  expectRejected((world) => { world.fixtures.testOnly = false; }, { code: 'INVALID_TEST_ONLY', recordId: 'fixtures-dev-sandbox', field: 'testOnly' }, 'fixtures testOnly false');
  expectRejected((world) => { world.fixtures.characters[0].testOnly = false; }, { code: 'INVALID_TEST_ONLY', recordId: 'character-blockout-daiyu', field: 'testOnly' }, 'fixture character testOnly false');
  expectRejected((world) => { world.fixtures.scenes[0].testOnly = false; }, { code: 'INVALID_TEST_ONLY', recordId: 'scene-blockout-main', field: 'testOnly' }, 'fixture scene testOnly false');
  expectRejected((world) => { world.fixtures.anchors[0].testOnly = false; }, { code: 'INVALID_TEST_ONLY', recordId: 'anchor-main-spawn', field: 'testOnly' }, 'fixture anchor testOnly false');
  expectRejected((world) => { world.fixtures.scenes[0].status = 'final'; }, { code: 'INVALID_VALUE', recordId: 'scene-blockout-main', field: 'status' }, 'fixture scene status not blockout');
  expectRejected((world) => { world.fixtures.id = 'test-fixtures'; }, { code: 'INVALID_ID', recordId: 'test-fixtures', field: 'id' }, 'fixture set id without fixtures- prefix');
  expectRejected((world) => { world.fixtures.characters[0].id = 'daiyu'; }, { code: 'INVALID_ID', recordId: 'daiyu', field: 'id' }, 'fixture character without character- prefix');
  expectRejected((world) => { world.fixtures.characters[0].canonicalName = ''; }, { code: 'INVALID_STRING', recordId: 'character-blockout-daiyu', field: 'canonicalName' }, 'empty fixture character name');
  expectRejected((world) => { world.fixtures.scenes[0].name = ''; }, { code: 'INVALID_STRING', recordId: 'scene-blockout-main', field: 'name' }, 'empty fixture scene name');
});

test('rejects road list entries with invalid targets, order or enabled flag', () => {
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').enabled = false; }, { code: 'INVALID_ROAD_LIST', recordId: 'roadlist-yihong', field: 'enabled' }, 'disabled road list entry');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').enabled = 'yes'; }, { code: 'INVALID_TYPE', recordId: 'roadlist-yihong', field: 'enabled' }, 'string enabled flag');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').order = 0; }, { code: 'INVALID_RANGE', recordId: 'roadlist-yihong', field: 'order' }, 'order zero');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').order = -1; }, { code: 'INVALID_RANGE', recordId: 'roadlist-yihong', field: 'order' }, 'negative order');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').order = 1.5; }, { code: 'INVALID_RANGE', recordId: 'roadlist-yihong', field: 'order' }, 'fractional order');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').targetSceneId = 'scene-blockout-main'; }, { code: 'INVALID_ROAD_LIST', recordId: 'roadlist-yihong', field: 'targetSceneId' }, 'road list targets the main scene');
  expectRejected((world) => { roadOf(world, 'roadlist-xiaoxiang').targetSceneId = 'scene-blockout-yihong'; }, { code: 'DANGLING_REFERENCE', recordId: 'roadlist-xiaoxiang', field: 'targetAnchorId' }, 'road list anchor does not belong to its target scene');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').targetAnchorId = 'anchor-blockout-yihong-door'; }, { code: 'INVALID_ANCHOR_KIND', recordId: 'roadlist-yihong', field: 'targetAnchorId' }, 'road list points at a door anchor');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').targetAnchorId = 'anchor-blockout-main-yihong-return'; }, { code: 'DANGLING_REFERENCE', recordId: 'roadlist-yihong', field: 'targetAnchorId' }, 'road list points at a main return anchor');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').targetAnchorId = 'anchor-blockout-yihong-approach'; }, { code: 'DANGLING_REFERENCE', recordId: 'roadlist-yihong', field: 'targetAnchorId' }, 'road list points at a nonexistent anchor');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').label = ''; }, { code: 'INVALID_STRING', recordId: 'roadlist-yihong', field: 'label' }, 'empty road list label');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').id = 'routes-yihong'; }, { code: 'INVALID_ID', recordId: 'routes-yihong', field: 'id' }, 'road list id without prefix');
  expectRejected((world) => { roadOf(world, 'roadlist-yihong').order = '1'; }, { code: 'INVALID_TYPE', recordId: 'roadlist-yihong', field: 'order' }, 'string order');
});

test('rejects fixture mirrors that drift from runtime scenes, anchors and status', () => {
  expectRejected((world) => { world.fixtures.scenes.find((entry) => entry.id === 'scene-blockout-main').name = '错误名称'; }, { code: 'INVALID_FIXTURE', recordId: 'scene-blockout-main', field: 'name' }, 'fixture scene name mismatch');
  expectRejected((world) => { world.fixtures.scenes = world.fixtures.scenes.filter((entry) => entry.id !== 'scene-blockout-yihong'); }, { code: 'INVALID_FIXTURE', recordId: 'scene-blockout-yihong', field: 'fixtures.scenes' }, 'fixture scene missing');
  expectRejected((world) => { world.fixtures.scenes.push({ id: 'scene-ghost', name: '幽灵', status: 'blockout', testOnly: true }); }, { code: 'DANGLING_REFERENCE', recordId: 'scene-ghost', field: 'id' }, 'fixture scene without runtime scene');
  expectRejected((world) => { fixtureAnchorOf(world, 'anchor-main-spawn').position = [0.1, 0, 8.5]; }, { code: 'INVALID_FIXTURE', recordId: 'anchor-main-spawn', field: 'position' }, 'fixture anchor position drift');
  expectRejected((world) => { anchorOf(world, 'anchor-main-spawn').position = [0, 0, 8.6]; }, { code: 'INVALID_FIXTURE', recordId: 'anchor-main-spawn', field: 'position' }, 'runtime anchor position changed without fixture mirror');
  expectRejected((world) => { fixtureAnchorOf(world, 'anchor-main-spawn').rotationY = 0.5; }, { code: 'INVALID_FIXTURE', recordId: 'anchor-main-spawn', field: 'rotationY' }, 'fixture anchor rotation drift');
  expectRejected((world) => { fixtureAnchorOf(world, 'anchor-blockout-yihong-entry').kind = 'interaction'; }, { code: 'INVALID_FIXTURE', recordId: 'anchor-blockout-yihong-entry', field: 'kind' }, 'fixture anchor kind drift');
  expectRejected((world) => { fixtureAnchorOf(world, 'anchor-blockout-yihong-entry').sceneId = 'scene-blockout-main'; }, { code: 'INVALID_FIXTURE', recordId: 'anchor-blockout-yihong-entry', field: 'sceneId' }, 'fixture anchor sceneId drift');
  expectRejected((world) => { fixtureAnchorOf(world, 'anchor-blockout-main-yihong-door').radius = 0.7; }, { code: 'INVALID_FIXTURE', recordId: 'anchor-blockout-main-yihong-door', field: 'radius' }, 'fixture anchor radius drift');
  expectRejected((world) => { fixtureAnchorOf(world, 'anchor-main-spawn').radius = 0.5; }, { code: 'INVALID_FIXTURE', recordId: 'anchor-main-spawn', field: 'radius' }, 'fixture anchor has a radius the runtime anchor lacks');
  expectRejected((world) => { world.fixtures.anchors = world.fixtures.anchors.filter((entry) => entry.id !== 'anchor-main-spawn'); }, { code: 'INVALID_FIXTURE', recordId: 'anchor-main-spawn', field: 'fixtures.anchors' }, 'fixture anchor missing');
  expectRejected((world) => { delete fixtureAnchorOf(world, 'anchor-blockout-main-yihong-door').radius; }, { code: 'MISSING_FIELD', recordId: 'anchor-blockout-main-yihong-door', field: 'radius' }, 'door fixture anchor without radius');
  expectRejected((world) => { fixtureAnchorOf(world, 'anchor-blockout-main-yihong-door').radius = 3.5; }, { code: 'INVALID_RANGE', recordId: 'anchor-blockout-main-yihong-door', field: 'radius' }, 'door fixture anchor radius out of range');
  expectRejected((world) => { fixtureAnchorOf(world, 'anchor-main-spawn').id = 'spawn-main'; }, { code: 'INVALID_ID', recordId: 'spawn-main', field: 'id' }, 'fixture anchor without anchor- prefix');
  expectRejected((world) => { fixtureAnchorOf(world, 'anchor-main-spawn').position = [0, 0]; }, { code: 'INVALID_VALUE', recordId: 'anchor-main-spawn', field: 'position' }, 'fixture anchor with short position');
  expectRejected((world) => { fixtureAnchorOf(world, 'anchor-main-spawn').testOnly = false; }, { code: 'INVALID_TEST_ONLY', recordId: 'anchor-main-spawn', field: 'testOnly' }, 'fixture anchor testOnly false');
  expectRejected((world) => { world.fixtures.anchors.push({ id: 'anchor-ghost', sceneId: 'scene-blockout-main', kind: 'interaction', position: [0, 0, 0], rotationY: 0, testOnly: true }); }, { code: 'DANGLING_REFERENCE', recordId: 'anchor-ghost', field: 'id' }, 'extra fixture anchor without runtime anchor');
});

// ---------------------------------------------------------------------------
// Loader: URL resolution and happy path
// ---------------------------------------------------------------------------

function jsonResponse(data, init = {}) {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    async text() {
      return typeof data === 'string' ? data : JSON.stringify(data);
    },
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test('resolveContentUrl joins deployment bases and package paths', () => {
  assert.equal(resolveContentUrl('/', 'content/dev-sandbox/world.json'), '/content/dev-sandbox/world.json');
  assert.equal(resolveContentUrl('/garden/', 'content/dev-sandbox/world.json'), '/garden/content/dev-sandbox/world.json');
  assert.equal(resolveContentUrl('/garden', 'content/dev-sandbox/world.json'), '/garden/content/dev-sandbox/world.json');
  assert.equal(resolveContentUrl('', 'content/dev-sandbox/world.json'), 'content/dev-sandbox/world.json');
  assert.equal(resolveContentUrl('https://cdn.example.test/app/', 'content/dev-sandbox/world.json'), 'https://cdn.example.test/app/content/dev-sandbox/world.json');
  assert.equal(resolveContentUrl('https://cdn.example.test/app', 'content/dev-sandbox/world.json'), 'https://cdn.example.test/app/content/dev-sandbox/world.json');
  assert.equal(resolveContentUrl('/garden/', '/content/dev-sandbox/world.json'), '/garden/content/dev-sandbox/world.json');
  assert.equal(resolveContentUrl('/garden/'), '/garden/content/dev-sandbox/world.json');
  assert.equal(resolveContentUrl(undefined, 'content/other.json'), '/content/other.json');
  assert.equal(resolveContentUrl('/base/', 'https://other.example.test/world.json'), 'https://other.example.test/world.json');
  assert.equal(resolveContentUrl(), '/content/dev-sandbox/world.json');
  const previousDocument = globalThis.document;
  globalThis.document = { baseURI: 'https://example.test/garden/' };
  try {
    assert.equal(resolveContentUrl(), 'https://example.test/garden/content/dev-sandbox/world.json');
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});

test('ContentPackageLoader loads, validates and freezes the shipped package', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return jsonResponse(baseWorld);
  };
  const loader = new ContentPackageLoader({ url: 'https://example.test/garden/world.json', fetchImpl, fileLabel: 'content/dev-sandbox/world.json' });
  const manifest = await loader.load();
  assert.equal(manifest.worldId, 'world-dev-sandbox');
  assert.equal(manifest.title, '大观园功能验证环境');
  assert.equal(Object.isFrozen(manifest), true);
  assert.equal(Object.isFrozen(manifest.scenes), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://example.test/garden/world.json');
  assert.equal(calls[0].init.headers.Accept, 'application/json');
  assert.ok(calls[0].init.signal instanceof AbortSignal);
  assert.equal(calls[0].init.signal.aborted, false);
});

test('ContentPackageLoader resolves baseUrl and loadContentPackage supports options and a signal', async () => {
  const requested = [];
  const fetchImpl = async (url, init) => {
    requested.push({ url, signal: init.signal });
    return jsonResponse(baseWorld);
  };
  const fromBase = await new ContentPackageLoader({ baseUrl: '/garden/', fetchImpl }).load();
  assert.equal(fromBase.worldId, 'world-dev-sandbox');
  assert.equal(requested[0].url, '/garden/content/dev-sandbox/world.json');

  const viaOptions = await loadContentPackage({ baseUrl: 'https://example.test/app/', fetchImpl, fileLabel: 'app/world.json' });
  assert.equal(viaOptions.worldId, 'world-dev-sandbox');
  assert.equal(requested[1].url, 'https://example.test/app/content/dev-sandbox/world.json');

  const viaUrl = await loadContentPackage({ url: 'https://example.test/direct.json', fetchImpl });
  assert.equal(viaUrl.worldId, 'world-dev-sandbox');
  assert.equal(requested[2].url, 'https://example.test/direct.json');

  const controller = new AbortController();
  const viaSignal = await loadContentPackage({ url: 'https://example.test/signal.json', fetchImpl, signal: controller.signal });
  assert.equal(viaSignal.worldId, 'world-dev-sandbox');
  assert.equal(requested[3].signal.aborted, false);

  // default url resolution uses the package path
  const viaDefault = await loadContentPackage({ fetchImpl });
  assert.equal(viaDefault.worldId, 'world-dev-sandbox');
  assert.equal(requested[4].url, '/content/dev-sandbox/world.json');
});

test('ContentPackageLoader maps network, HTTP, JSON and validation failures to ContentLoadError codes', async () => {
  const network = await new ContentPackageLoader({
    url: 'https://example.test/world.json',
    fetchImpl: async () => {
      throw new Error('offline');
    },
  }).load().then(() => null, (error) => error);
  assert.ok(network instanceof ContentLoadError);
  assert.ok(network instanceof Error);
  assert.equal(network.name, 'ContentLoadError');
  assert.equal(network.code, 'network');
  assert.equal(network.file, 'https://example.test/world.json');
  assert.equal(isContentLoadError(network), true);
  assert.equal(network.status, undefined);
  assert.equal(network.errors, undefined);
  assert.ok(network.message.length > 0);
  assert.ok(network.cause instanceof Error);

  const syncNetwork = await new ContentPackageLoader({
    url: 'https://example.test/world.json',
    fileLabel: 'content/world.json',
    fetchImpl: () => {
      throw new Error('sync failure');
    },
  }).load().then(() => null, (error) => error);
  assert.ok(syncNetwork instanceof ContentLoadError);
  assert.equal(syncNetwork.code, 'network');
  assert.equal(syncNetwork.file, 'content/world.json');

  const http = await new ContentPackageLoader({
    url: 'https://example.test/world.json',
    fileLabel: 'content/world.json',
    fetchImpl: async () => ({ ok: false, status: 503, async text() { return 'unavailable'; } }),
  }).load().then(() => null, (error) => error);
  assert.ok(http instanceof ContentLoadError);
  assert.equal(http.code, 'http');
  assert.equal(http.status, 503);
  assert.equal(http.file, 'content/world.json');
  assert.equal(http.errors, undefined);
  assert.ok(http.message.includes('503'));

  const notFound = await new ContentPackageLoader({
    url: 'https://example.test/missing.json',
    fetchImpl: async () => ({ ok: false, status: 404, async text() { return 'nope'; } }),
  }).load().then(() => null, (error) => error);
  assert.equal(notFound.code, 'http');
  assert.equal(notFound.status, 404);
  assert.equal(notFound.file, 'https://example.test/missing.json');

  const badJson = await new ContentPackageLoader({
    url: 'https://example.test/broken.json',
    fetchImpl: async () => jsonResponse('{"schemaVersion": 1,'),
  }).load().then(() => null, (error) => error);
  assert.ok(badJson instanceof ContentLoadError);
  assert.equal(badJson.code, 'json');
  assert.equal(badJson.file, 'https://example.test/broken.json');
  assert.equal(badJson.status, undefined);
  assert.equal(badJson.errors, undefined);

  const textFailure = await new ContentPackageLoader({
    url: 'https://example.test/world.json',
    fetchImpl: async () => ({ ok: true, status: 200, async text() { throw new Error('stream broke'); } }),
  }).load().then(() => null, (error) => error);
  assert.ok(textFailure instanceof ContentLoadError);
  assert.equal(textFailure.code, 'network');

  const invalidWorld = cloneWorld();
  invalidWorld.schemaVersion = 2;
  const invalid = await new ContentPackageLoader({
    url: 'https://example.test/world.json',
    fileLabel: 'fixtures/bad-world.json',
    fetchImpl: async () => jsonResponse(invalidWorld),
  }).load().then(() => null, (error) => error);
  assert.ok(invalid instanceof ContentLoadError);
  assert.equal(invalid.code, 'validation');
  assert.equal(invalid.file, 'fixtures/bad-world.json');
  assert.equal(invalid.status, undefined);
  assert.ok(Array.isArray(invalid.errors) && invalid.errors.length > 0);
  assert.ok(invalid.errors.every((error) => error.file === 'fixtures/bad-world.json'));
  assert.ok(invalid.errors.some((error) => error.code === 'INVALID_VALUE' && error.field === 'schemaVersion'));
  assert.ok(invalid.message.length > 0);
});

// ---------------------------------------------------------------------------
// Loader: cancellation, stale results and external signals
// ---------------------------------------------------------------------------

test('cancel aborts the active request, rejects with cancelled and ignores a late response', async () => {
  const pending = deferred();
  let capturedSignal;
  let calls = 0;
  const fetchImpl = (url, init) => {
    calls += 1;
    if (calls === 1) {
      capturedSignal = init.signal;
      return pending.promise;
    }
    return Promise.resolve(jsonResponse(baseWorld));
  };
  const loader = new ContentPackageLoader({ url: 'https://example.test/world.json', fetchImpl });
  const first = loader.load();
  const outcome = first.then(() => ({ value: 'resolved' }), (error) => ({ error }));
  assert.equal(capturedSignal.aborted, false);

  loader.cancel();
  const settled = await outcome;
  assert.equal(settled.value, undefined);
  assert.ok(settled.error instanceof ContentLoadError);
  assert.equal(settled.error.code, 'cancelled');
  assert.equal(settled.error.file, 'https://example.test/world.json');
  assert.equal(capturedSignal.aborted, true);

  // A fetch implementation that ignores the abort signal and resolves late must not change the outcome.
  pending.resolve(jsonResponse(baseWorld));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.ok(settled.error instanceof ContentLoadError);
  assert.equal(settled.error.code, 'cancelled');

  // The loader remains usable after cancel.
  const manifest = await loader.load();
  assert.equal(manifest.worldId, 'world-dev-sandbox');
  assert.equal(calls, 2);

  // cancel() when idle is a safe no-op.
  loader.cancel();
  loader.cancel();
});

test('a newer load supersedes an older one with code stale and the older response can never resolve', async () => {
  const pendingFirst = deferred();
  let calls = 0;
  let firstSignal;
  const fetchImpl = (url, init) => {
    calls += 1;
    if (calls === 1) {
      firstSignal = init.signal;
      return pendingFirst.promise;
    }
    return Promise.resolve(jsonResponse(baseWorld));
  };
  const loader = new ContentPackageLoader({ url: 'https://example.test/world.json', fetchImpl });
  const first = loader.load();
  const firstOutcome = first.then(() => ({ value: 'resolved' }), (error) => ({ error }));
  const second = loader.load();
  const secondValue = await second;
  assert.equal(secondValue.worldId, 'world-dev-sandbox');
  const settledFirst = await firstOutcome;
  assert.equal(settledFirst.value, undefined);
  assert.ok(settledFirst.error instanceof ContentLoadError);
  assert.equal(settledFirst.error.code, 'stale');
  assert.equal(firstSignal.aborted, true);

  // The first fetch resolves late with an invalid payload; it must be ignored.
  pendingFirst.resolve(jsonResponse({ schemaVersion: 99 }));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(settledFirst.error.code, 'stale');
  assert.equal((await second).worldId, 'world-dev-sandbox');
  assert.equal(calls, 2);
});

test('a superseded load rejects stale even while it is still reading the response body', async () => {
  const textGate = deferred();
  let calls = 0;
  let firstSignal;
  const fetchImpl = (url, init) => {
    calls += 1;
    if (calls === 1) {
      firstSignal = init.signal;
      return Promise.resolve({ ok: true, status: 200, text: () => textGate.promise });
    }
    return Promise.resolve(jsonResponse(baseWorld));
  };
  const loader = new ContentPackageLoader({ url: 'https://example.test/world.json', fetchImpl });
  const first = loader.load();
  const firstOutcome = first.then(() => null, (error) => error);
  // Let the first load advance past fetch and into response.text().
  for (let i = 0; i < 6; i += 1) await Promise.resolve();
  const secondValue = await loader.load();
  assert.equal(secondValue.worldId, 'world-dev-sandbox');
  const error = await firstOutcome;
  assert.ok(error instanceof ContentLoadError);
  assert.equal(error.code, 'stale');
  assert.equal(firstSignal.aborted, true);
  textGate.resolve(JSON.stringify(baseWorld));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(error.code, 'stale');
});

test('an external AbortSignal cancels the load and is ignored once the load has settled', async () => {
  const controller = new AbortController();
  const pending = deferred();
  let seenSignal;
  let calls = 0;
  const fetchImpl = (url, init) => {
    calls += 1;
    if (calls === 1) {
      seenSignal = init.signal;
      return pending.promise;
    }
    return Promise.resolve(jsonResponse(baseWorld));
  };
  const loader = new ContentPackageLoader({ url: 'https://example.test/world.json', fetchImpl });
  const outcome = loader.load(controller.signal).then(() => null, (error) => error);
  controller.abort();
  const error = await outcome;
  assert.ok(error instanceof ContentLoadError);
  assert.equal(error.code, 'cancelled');
  assert.equal(seenSignal.aborted, true);

  // A fresh load has its own signal and is unaffected by the already-aborted one.
  const freshController = new AbortController();
  const fresh = loader.load(freshController.signal);
  assert.equal((await fresh).worldId, 'world-dev-sandbox');
  // Aborting after resolution must not throw or cause an unhandled rejection.
  freshController.abort();
  await new Promise((resolve) => setTimeout(resolve, 0));

  // An already-aborted signal rejects immediately without calling fetch.
  let abortCalls = 0;
  const alreadyAborted = AbortSignal.abort();
  const immediate = await new ContentPackageLoader({
    url: 'https://example.test/world.json',
    fetchImpl: async () => {
      abortCalls += 1;
      return jsonResponse(baseWorld);
    },
  }).load(alreadyAborted).then(() => null, (err) => err);
  assert.ok(immediate instanceof ContentLoadError);
  assert.equal(immediate.code, 'cancelled');
  assert.equal(abortCalls, 0);
});

test('an external abort for a superseded load does not affect the newer load', async () => {
  const firstSignalController = new AbortController();
  const pendingFirst = deferred();
  let calls = 0;
  const fetchImpl = () => {
    calls += 1;
    if (calls === 1) return pendingFirst.promise;
    return Promise.resolve(jsonResponse(baseWorld));
  };
  const loader = new ContentPackageLoader({ url: 'https://example.test/world.json', fetchImpl });
  const firstOutcome = loader.load(firstSignalController.signal).then(() => null, (error) => error);
  const second = loader.load();
  const secondValue = await second;
  firstSignalController.abort();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(secondValue.worldId, 'world-dev-sandbox');
  assert.equal((await firstOutcome).code, 'stale');
  pendingFirst.resolve(jsonResponse(baseWorld));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal((await second).worldId, 'world-dev-sandbox');
});

// ---------------------------------------------------------------------------
// Index selector helpers
// ---------------------------------------------------------------------------

test('content index exposes validators, loader symbols and selector helpers', () => {
  const result = validateContentPackage(cloneWorld());
  assert.equal(result.ok, true);
  const manifest = result.value;
  assert.equal(STAGE1_SCHEMA_VERSION, 1);
  assert.equal(findScene(manifest, 'scene-blockout-main').kind, 'main');
  assert.equal(findScene(manifest, 'scene-blockout-yihong').parentSceneId, 'scene-blockout-main');
  assert.equal(findScene(manifest, 'scene-nope'), undefined);
  assert.deepEqual(findAnchor(manifest, 'scene-blockout-xiaoxiang', 'anchor-blockout-xiaoxiang-daiyu-approach').position, [-2.3, 0, 0.5]);
  assert.equal(findAnchor(manifest, 'scene-blockout-xiaoxiang', 'anchor-main-spawn'), undefined);
  assert.equal(findAnchor(manifest, 'scene-nope', 'anchor-main-spawn'), undefined);
  assert.equal(findInfo(manifest, 'info-blockout-jiamu-vase').testOnly, true);
  assert.equal(findInfo(manifest, 'info-nope'), undefined);
  assert.equal(findDialogue(manifest, 'dialogue-blockout-zijuan').speakerCharacterId, 'character-blockout-zijuan');
  assert.equal(findDialogue(manifest, 'dialogue-nope'), undefined);
  assert.equal(findCharacterName(manifest, 'character-blockout-daiyu'), '林黛玉');
  assert.equal(findCharacterName(manifest, 'character-nope'), undefined);
  assert.equal(typeof loadContentPackage, 'function');
  assert.equal(typeof resolveContentUrl, 'function');
  assert.equal(isContentLoadError(new ContentLoadError('x', { code: 'cancelled', file: 'x' })), true);
  assert.equal(isContentLoadError(new Error('x')), false);
});
