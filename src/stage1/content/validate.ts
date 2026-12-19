/**
 * Stage 1 content package validation.
 *
 * The validator is dependency-free and runs in both Node and the browser.
 * It rejects unknown fields, malformed IDs, dangling references and layouts
 * that are not aligned with walkable ground, solid colliders, doorway trigger
 * zones and the testOnly fixture set.
 */
import {
  ACTION_KINDS,
  ANCHOR_KINDS,
  PRIMITIVE_TYPES,
  STAGE1_SCHEMA_VERSION,
  TRIGGER_KINDS,
} from './types.ts';
import type {
  ActionKind,
  AnchorFixtureRecord,
  AnchorKind,
  BlockoutFixtureSet,
  BlockoutPrimitive,
  CharacterFixtureRecord,
  DialogueDefinition,
  InfoDefinition,
  InteractionDefinition,
  PrimitiveType,
  RoadListEntry,
  SceneAnchor,
  SceneFixtureRecord,
  SceneRecord,
  TriggerKind,
  ValidationError,
  ValidationResult,
  Vec3,
  WorldManifest,
} from './types.ts';

const DEFAULT_FILE = '<content>';

const ID_BODY = '[a-z0-9]+(?:-[a-z0-9]+)*';
type IdDomain = 'world' | 'scene' | 'anchor' | 'interaction' | 'info' | 'dialogue' | 'roadlist' | 'fixture' | 'character' | 'primitive';
const ID_PATTERNS: Record<IdDomain, RegExp> = {
  world: new RegExp('^world-' + ID_BODY + '$'),
  scene: new RegExp('^scene-' + ID_BODY + '$'),
  anchor: new RegExp('^anchor-' + ID_BODY + '$'),
  interaction: new RegExp('^interaction-' + ID_BODY + '$'),
  info: new RegExp('^info-' + ID_BODY + '$'),
  dialogue: new RegExp('^dialogue-' + ID_BODY + '$'),
  roadlist: new RegExp('^roadlist-' + ID_BODY + '$'),
  fixture: new RegExp('^fixtures?-' + ID_BODY + '$'),
  character: new RegExp('^character-' + ID_BODY + '$'),
  primitive: new RegExp('^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$'),
};

/** Hard limits for blockout geometry (metres) and interaction ranges. */
const MAX_DIMENSION = 100;
const MAX_HEIGHT = 20;
const MAX_RADIUS = 10;
const MAX_COORDINATE = 1000;
const MIN_DOOR_RADIUS = 0.3;
const MAX_DOOR_RADIUS = 2.5;
const MIN_CLICK_DISTANCE = 0.5;
const MAX_CLICK_DISTANCE = 10;
const MAX_DIALOGUE_LINES = 12;
const EPSILON = 1e-9;

type JsonObject = Record<string, unknown>;

const ROOT_FIELDS: readonly string[] = [
  'schemaVersion',
  'worldId',
  'contentVersion',
  'title',
  'testOnly',
  'entrySceneId',
  'entryAnchorId',
  'coordinates',
  'scenes',
  'interactions',
  'infos',
  'dialogues',
  'roadList',
  'fixtures',
];

const COORDINATE_FIELDS: readonly string[] = ['units', 'up', 'handedness'];
const SCENE_FIELDS: readonly string[] = ['id', 'title', 'kind', 'parentSceneId', 'anchors', 'layout'];
const ANCHOR_FIELDS: readonly string[] = ['id', 'kind', 'position', 'rotationY', 'radius', 'label'];
const INTERACTION_FIELDS: readonly string[] = [
  'id',
  'sceneId',
  'anchorId',
  'action',
  'trigger',
  'targetId',
  'targetAnchorId',
  'targetPrimitiveId',
  'maxDistance',
  'prompt',
];
const INFO_FIELDS: readonly string[] = ['id', 'title', 'body', 'testOnly'];
const DIALOGUE_FIELDS: readonly string[] = ['id', 'speakerCharacterId', 'lines', 'testOnly'];
const FIXTURES_FIELDS: readonly string[] = ['id', 'testOnly', 'characters', 'scenes', 'anchors'];
const CHARACTER_FIELDS: readonly string[] = ['id', 'canonicalName', 'testOnly'];
const FIXTURE_SCENE_FIELDS: readonly string[] = ['id', 'name', 'status', 'testOnly'];
const FIXTURE_ANCHOR_FIELDS: readonly string[] = ['id', 'sceneId', 'kind', 'position', 'rotationY', 'radius', 'testOnly'];
const ROAD_LIST_FIELDS: readonly string[] = ['id', 'label', 'targetSceneId', 'targetAnchorId', 'enabled', 'order'];
const PRIMITIVE_BASE_FIELDS: readonly string[] = ['id', 'type', 'position'];
const SIZE_PRIMITIVE_FIELDS: readonly string[] = ['id', 'type', 'position', 'size'];
const DOOR_FRAME_FIELDS: readonly string[] = ['id', 'type', 'position', 'size', 'openingWidth', 'openingHeight'];
const ROUND_PRIMITIVE_FIELDS: readonly string[] = ['id', 'type', 'position', 'radius', 'height'];

function hasOwn(raw: JsonObject, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(raw, key);
}

function isPlainObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isActionKind(value: unknown): value is ActionKind {
  return typeof value === 'string' && (ACTION_KINDS as readonly string[]).includes(value);
}

function isAnchorKind(value: unknown): value is AnchorKind {
  return typeof value === 'string' && (ANCHOR_KINDS as readonly string[]).includes(value);
}

function isTriggerKind(value: unknown): value is TriggerKind {
  return typeof value === 'string' && (TRIGGER_KINDS as readonly string[]).includes(value);
}

function isPrimitiveType(value: unknown): value is PrimitiveType {
  return typeof value === 'string' && (PRIMITIVE_TYPES as readonly string[]).includes(value);
}

class ValidationContext {
  readonly errors: ValidationError[] = [];
  readonly file: string;

  constructor(file: string) {
    this.file = file;
  }

  add(code: string, message: string, target: { recordId?: string; field?: string } = {}): void {
    const error: ValidationError = { code, file: this.file, message };
    if (target.recordId !== undefined) error.recordId = target.recordId;
    if (target.field !== undefined) error.field = target.field;
    this.errors.push(error);
  }
}

/**
 * One reporting scope for a record (or the root object). When the record has
 * a usable ID, field paths are relative to that record; otherwise they fall
 * back to the document path so the offending location stays identifiable.
 */
class RecordReporter {
  readonly ctx: ValidationContext;
  readonly recordId: string | undefined;
  readonly base: string;
  readonly prefix: string;
  readonly state: { ok: boolean };

  constructor(
    ctx: ValidationContext,
    recordId: string | undefined,
    base: string,
    prefix = '',
    state: { ok: boolean } = { ok: true },
  ) {
    this.ctx = ctx;
    this.recordId = recordId;
    this.base = base;
    this.prefix = prefix;
    this.state = state;
  }

  get ok(): boolean {
    return this.state.ok;
  }

  path(name: string): string {
    const local = this.prefix + name;
    if (this.recordId !== undefined) return local;
    return this.base.length > 0 ? this.base + '.' + local : local;
  }

  fail(code: string, name: string | undefined, message: string): void {
    this.state.ok = false;
    const target: { recordId?: string; field?: string } = {};
    if (this.recordId !== undefined) target.recordId = this.recordId;
    if (name !== undefined) target.field = this.path(name);
    this.ctx.add(code, message, target);
  }

  /** A nested scope that shares this record ID and validity state. */
  child(prefix: string): RecordReporter {
    return new RecordReporter(this.ctx, this.recordId, this.base, this.prefix + prefix, this.state);
  }
}

class IdRegistrar {
  private readonly seen = new Set<string>();

  has(id: string): boolean {
    return this.seen.has(id);
  }

  add(rep: RecordReporter, id: string, domainLabel: string): boolean {
    if (this.seen.has(id)) {
      rep.fail('DUPLICATE_ID', 'id', 'ID "' + id + '" 重复：' + domainLabel + '中已经存在相同的 ID。');
      return false;
    }
    this.seen.add(id);
    return true;
  }
}

function checkAllowed(rep: RecordReporter, raw: JsonObject, allowed: readonly string[]): void {
  for (const key of Object.keys(raw)) {
    if (!allowed.includes(key)) {
      rep.fail('UNKNOWN_FIELD', key, '未知字段 "' + rep.path(key) + '"：阶段 1 内容包不接受未声明字段。');
    }
  }
}

function checkRequired(rep: RecordReporter, raw: JsonObject, required: readonly string[]): void {
  for (const key of required) {
    if (!hasOwn(raw, key)) {
      rep.fail('MISSING_FIELD', key, '缺少必填字段 "' + rep.path(key) + '"。');
    }
  }
}

function readString(rep: RecordReporter, raw: JsonObject, key: string): string | undefined {
  if (!hasOwn(raw, key)) return undefined;
  const value = raw[key];
  if (typeof value !== 'string') {
    rep.fail('INVALID_TYPE', key, '字段 "' + rep.path(key) + '" 必须是字符串。');
    return undefined;
  }
  if (value.trim().length === 0) {
    rep.fail('INVALID_STRING', key, '字段 "' + rep.path(key) + '" 不能为空字符串。');
    return undefined;
  }
  return value;
}

function readFiniteNumber(rep: RecordReporter, raw: JsonObject, key: string): number | undefined {
  if (!hasOwn(raw, key)) return undefined;
  const value = raw[key];
  if (typeof value !== 'number') {
    rep.fail('INVALID_TYPE', key, '字段 "' + rep.path(key) + '" 必须是数字。');
    return undefined;
  }
  if (!Number.isFinite(value)) {
    rep.fail('INVALID_RANGE', key, '字段 "' + rep.path(key) + '" 必须是有限数字。');
    return undefined;
  }
  return value;
}

function readVec3(rep: RecordReporter, raw: JsonObject, key: string): Vec3 | undefined {
  if (!hasOwn(raw, key)) return undefined;
  const value = raw[key];
  if (!Array.isArray(value)) {
    rep.fail('INVALID_TYPE', key, '字段 "' + rep.path(key) + '" 必须是长度为 3 的数字数组。');
    return undefined;
  }
  if (value.length !== 3) {
    rep.fail('INVALID_VALUE', key, '字段 "' + rep.path(key) + '" 必须恰好包含 3 个数字。');
    return undefined;
  }
  let ok = true;
  const out: number[] = [];
  for (let i = 0; i < 3; i += 1) {
    const item: unknown = value[i];
    if (typeof item !== 'number') {
      rep.fail('INVALID_TYPE', key + '[' + i + ']', '字段 "' + rep.path(key + '[' + i + ']') + '" 必须是数字。');
      ok = false;
      continue;
    }
    if (!Number.isFinite(item)) {
      rep.fail('INVALID_RANGE', key + '[' + i + ']', '字段 "' + rep.path(key + '[' + i + ']') + '" 必须是有限数字。');
      ok = false;
      continue;
    }
    if (Math.abs(item) > MAX_COORDINATE) {
      rep.fail('INVALID_RANGE', key + '[' + i + ']', '字段 "' + rep.path(key + '[' + i + ']') + '" 超出允许的坐标范围（绝对值不超过 ' + MAX_COORDINATE + ' 米）。');
      ok = false;
      continue;
    }
    out.push(item);
  }
  return ok ? [out[0], out[1], out[2]] : undefined;
}

/** Size vector: every dimension > 0 and <= 100, height (index 1) <= 20. */
function readSizeVec3(rep: RecordReporter, raw: JsonObject, key: string): Vec3 | undefined {
  const size = readVec3(rep, raw, key);
  if (size === undefined) return undefined;
  let ok = true;
  for (let i = 0; i < 3; i += 1) {
    if (size[i] <= 0) {
      rep.fail('INVALID_RANGE', key + '[' + i + ']', '尺寸 "' + rep.path(key + '[' + i + ']') + '" 必须大于 0 米。');
      ok = false;
    } else if (size[i] > MAX_DIMENSION) {
      rep.fail('INVALID_RANGE', key + '[' + i + ']', '尺寸 "' + rep.path(key + '[' + i + ']') + '" 不能超过 ' + MAX_DIMENSION + ' 米。');
      ok = false;
    }
  }
  if (size[1] > MAX_HEIGHT) {
    rep.fail('INVALID_RANGE', key + '[1]', '高度 "' + rep.path(key + '[1]') + '" 不能超过 ' + MAX_HEIGHT + ' 米。');
    ok = false;
  }
  return ok ? size : undefined;
}

function validateTestOnlyFlag(rep: RecordReporter, raw: JsonObject, contextLabel: string): void {
  if (hasOwn(raw, 'testOnly') && raw.testOnly !== true) {
    rep.fail('INVALID_TEST_ONLY', 'testOnly', contextLabel + ' 的 testOnly 必须为 true；阶段 1 只接受 testOnly 验证内容包，不能与正式记录混用。');
  }
}

function validatePrimitive(raw: unknown, index: number, sceneRep: RecordReporter): BlockoutPrimitive | undefined {
  const prefix = 'layout[' + index + '].';
  if (!isPlainObject(raw)) {
    sceneRep.fail('INVALID_TYPE', 'layout[' + index + ']', '基本体 layout[' + index + '] 必须是对象。');
    return undefined;
  }
  const rep = sceneRep.child(prefix);
  if (!hasOwn(raw, 'type')) {
    rep.fail('MISSING_FIELD', 'type', '基本体缺少必填字段 "' + rep.path('type') + '"。');
    return undefined;
  }
  if (!isPrimitiveType(raw.type)) {
    if (typeof raw.type !== 'string') {
      rep.fail('INVALID_TYPE', 'type', '基本体字段 "' + rep.path('type') + '" 必须是字符串。');
    } else {
      rep.fail('UNKNOWN_PRIMITIVE', 'type', '未知基本体类型 "' + raw.type + '"；允许的类型为 ' + PRIMITIVE_TYPES.join('、') + '。');
    }
    return undefined;
  }
  const type: PrimitiveType = raw.type;
  const id = readString(rep, raw, 'id');
  if (id !== undefined && !ID_PATTERNS.primitive.test(id)) {
    rep.fail('INVALID_ID', 'id', '基本体 ID "' + id + '" 必须是小写 ASCII 字母、数字与连字符组成的 kebab-case。');
  }
  const position = readVec3(rep, raw, 'position');

  if (type === 'doorFrame') {
    checkAllowed(rep, raw, DOOR_FRAME_FIELDS);
    checkRequired(rep, raw, [...PRIMITIVE_BASE_FIELDS, 'size', 'openingWidth', 'openingHeight'].filter((field) => field !== 'type'));
    const size = readSizeVec3(rep, raw, 'size');
    const openingWidth = readFiniteNumber(rep, raw, 'openingWidth');
    const openingHeight = readFiniteNumber(rep, raw, 'openingHeight');
    if (openingWidth !== undefined) {
      if (openingWidth <= 0 || openingWidth > MAX_DIMENSION) {
        rep.fail('INVALID_RANGE', 'openingWidth', '门框开口宽度必须大于 0 且不超过 ' + MAX_DIMENSION + ' 米。');
      } else if (size !== undefined && openingWidth >= size[0]) {
        rep.fail('INVALID_RANGE', 'openingWidth', '门框开口宽度必须小于外框宽度（' + size[0] + ' 米）。');
      }
    }
    if (openingHeight !== undefined) {
      if (openingHeight <= 0 || openingHeight > MAX_HEIGHT) {
        rep.fail('INVALID_RANGE', 'openingHeight', '门框开口高度必须大于 0 且不超过 ' + MAX_HEIGHT + ' 米。');
      } else if (size !== undefined && openingHeight >= size[1]) {
        rep.fail('INVALID_RANGE', 'openingHeight', '门框开口高度必须小于外框高度（' + size[1] + ' 米）。');
      }
    }
    if (!rep.ok || id === undefined || position === undefined || size === undefined || openingWidth === undefined || openingHeight === undefined) {
      return undefined;
    }
    return { id, type, position, size, openingWidth, openingHeight };
  }

  if (type === 'capsule' || type === 'cylinder') {
    checkAllowed(rep, raw, ROUND_PRIMITIVE_FIELDS);
    checkRequired(rep, raw, [...PRIMITIVE_BASE_FIELDS, 'radius', 'height'].filter((field) => field !== 'type'));
    const radius = readFiniteNumber(rep, raw, 'radius');
    const height = readFiniteNumber(rep, raw, 'height');
    if (radius !== undefined && (radius <= 0 || radius > MAX_RADIUS)) {
      rep.fail('INVALID_RANGE', 'radius', '半径必须大于 0 且不超过 ' + MAX_RADIUS + ' 米。');
    }
    if (height !== undefined && (height <= 0 || height > MAX_HEIGHT)) {
      rep.fail('INVALID_RANGE', 'height', '高度必须大于 0 且不超过 ' + MAX_HEIGHT + ' 米。');
    }
    if (!rep.ok || id === undefined || position === undefined || radius === undefined || height === undefined) {
      return undefined;
    }
    if (radius <= 0 || radius > MAX_RADIUS || height <= 0 || height > MAX_HEIGHT) return undefined;
    return { id, type, position, radius, height };
  }

  checkAllowed(rep, raw, SIZE_PRIMITIVE_FIELDS);
  checkRequired(rep, raw, [...PRIMITIVE_BASE_FIELDS, 'size'].filter((field) => field !== 'type'));
  const size = readSizeVec3(rep, raw, 'size');
  if (!rep.ok || id === undefined || position === undefined || size === undefined) return undefined;
  return { id, type, position, size } as BlockoutPrimitive;
}

function validateAnchor(
  raw: unknown,
  index: number,
  sceneBase: string,
  ctx: ValidationContext,
  anchorIds: IdRegistrar,
): SceneAnchor | undefined {
  const anchorBase = 'anchors[' + index + ']';
  const base = sceneBase + '.' + anchorBase;
  if (!isPlainObject(raw)) {
    ctx.add('INVALID_TYPE', base + ' 必须是对象。', { field: base });
    return undefined;
  }
  const idCandidate = typeof raw.id === 'string' ? raw.id : undefined;
  const rep = idCandidate !== undefined
    ? new RecordReporter(ctx, idCandidate, base)
    : new RecordReporter(ctx, undefined, sceneBase, anchorBase + '.');
  checkAllowed(rep, raw, ANCHOR_FIELDS);
  checkRequired(rep, raw, ['id', 'kind', 'position', 'rotationY']);
  const id = readString(rep, raw, 'id');
  if (id !== undefined) {
    if (!ID_PATTERNS.anchor.test(id)) {
      rep.fail('INVALID_ID', 'id', '锚点 ID "' + id + '" 必须以 "anchor-" 开头并使用小写 kebab-case。');
    } else {
      anchorIds.add(rep, id, '锚点');
    }
  }
  let kind: AnchorKind | undefined;
  if (hasOwn(raw, 'kind')) {
    if (!isAnchorKind(raw.kind)) {
      if (typeof raw.kind !== 'string') rep.fail('INVALID_TYPE', 'kind', '锚点字段 "kind" 必须是字符串。');
      else rep.fail('INVALID_VALUE', 'kind', '锚点 kind "' + raw.kind + '" 无效；允许的取值为 ' + ANCHOR_KINDS.join('、') + '。');
    } else {
      kind = raw.kind;
    }
  }
  const position = readVec3(rep, raw, 'position');
  const rotationY = readFiniteNumber(rep, raw, 'rotationY');
  let radius: number | undefined;
  if (hasOwn(raw, 'radius')) {
    const value = readFiniteNumber(rep, raw, 'radius');
    if (value !== undefined) {
      if (kind === 'door') {
        if (value < MIN_DOOR_RADIUS || value > MAX_DOOR_RADIUS) {
          rep.fail('INVALID_RANGE', 'radius', '门锚点的触发半径必须在 ' + MIN_DOOR_RADIUS + ' 到 ' + MAX_DOOR_RADIUS + ' 米之间。');
        } else {
          radius = value;
        }
      } else if (value <= 0 || value > MAX_RADIUS) {
        rep.fail('INVALID_RANGE', 'radius', '锚点半径必须大于 0 且不超过 ' + MAX_RADIUS + ' 米。');
      } else {
        radius = value;
      }
    }
  } else if (kind === 'door') {
    rep.fail('MISSING_FIELD', 'radius', '门锚点必须提供触发半径（' + MIN_DOOR_RADIUS + ' 到 ' + MAX_DOOR_RADIUS + ' 米）。');
  }
  let label: string | undefined;
  if (hasOwn(raw, 'label')) label = readString(rep, raw, 'label');
  if (!rep.ok || id === undefined || kind === undefined || position === undefined || rotationY === undefined) {
    return undefined;
  }
  const anchor: SceneAnchor = { id, kind, position, rotationY };
  if (radius !== undefined) anchor.radius = radius;
  if (label !== undefined) anchor.label = label;
  return anchor;
}

function validateSceneRecord(
  raw: unknown,
  index: number,
  ctx: ValidationContext,
  sceneIds: IdRegistrar,
  anchorIds: IdRegistrar,
): SceneRecord | undefined {
  const base = 'scenes[' + index + ']';
  if (!isPlainObject(raw)) {
    ctx.add('INVALID_TYPE', base + ' 必须是对象。', { field: base });
    return undefined;
  }
  const idCandidate = typeof raw.id === 'string' ? raw.id : undefined;
  const rep = new RecordReporter(ctx, idCandidate, base);
  checkAllowed(rep, raw, SCENE_FIELDS);
  checkRequired(rep, raw, SCENE_FIELDS);
  const id = readString(rep, raw, 'id');
  if (id !== undefined) {
    if (!ID_PATTERNS.scene.test(id)) {
      rep.fail('INVALID_ID', 'id', '场景 ID "' + id + '" 必须以 "scene-" 开头并使用小写 kebab-case。');
    } else {
      sceneIds.add(rep, id, '场景');
    }
  }
  const title = readString(rep, raw, 'title');
  let kind: 'main' | 'subscene' | undefined;
  if (hasOwn(raw, 'kind')) {
    if (raw.kind === 'main' || raw.kind === 'subscene') {
      kind = raw.kind;
    } else if (typeof raw.kind !== 'string') {
      rep.fail('INVALID_TYPE', 'kind', '场景字段 "kind" 必须是字符串。');
    } else {
      rep.fail('INVALID_VALUE', 'kind', '场景 kind "' + raw.kind + '" 无效；只允许 "main" 或 "subscene"。');
    }
  }
  let parentSceneId: string | null | undefined;
  if (hasOwn(raw, 'parentSceneId')) {
    if (raw.parentSceneId === null) {
      parentSceneId = null;
    } else if (typeof raw.parentSceneId === 'string' && raw.parentSceneId.trim().length > 0) {
      parentSceneId = raw.parentSceneId;
    } else {
      rep.fail('INVALID_TYPE', 'parentSceneId', '场景字段 "parentSceneId" 必须是非空的场景 ID 字符串或 null。');
    }
  }
  if (kind === 'main' && parentSceneId !== undefined && parentSceneId !== null) {
    rep.fail('INVALID_SCENE_GRAPH', 'parentSceneId', '主场景的 parentSceneId 必须为 null。');
  }
  if (kind === 'subscene' && hasOwn(raw, 'parentSceneId') && typeof parentSceneId !== 'string') {
    rep.fail('INVALID_SCENE_GRAPH', 'parentSceneId', '子场景的 parentSceneId 必须指向主场景的 ID。');
  }

  let childrenOk = true;
  const anchors: SceneAnchor[] = [];
  if (hasOwn(raw, 'anchors')) {
    if (!Array.isArray(raw.anchors)) {
      rep.fail('INVALID_TYPE', 'anchors', '场景字段 "anchors" 必须是数组。');
      childrenOk = false;
    } else {
      for (let i = 0; i < raw.anchors.length; i += 1) {
        const anchor = validateAnchor(raw.anchors[i], i, base, ctx, anchorIds);
        if (anchor === undefined) childrenOk = false;
        else anchors.push(anchor);
      }
    }
  }

  const layout: BlockoutPrimitive[] = [];
  const primitiveIds = new Set<string>();
  if (hasOwn(raw, 'layout')) {
    if (!Array.isArray(raw.layout)) {
      rep.fail('INVALID_TYPE', 'layout', '场景字段 "layout" 必须是数组。');
      childrenOk = false;
    } else {
      for (let i = 0; i < raw.layout.length; i += 1) {
        const primitive = validatePrimitive(raw.layout[i], i, rep);
        if (primitive === undefined) {
          childrenOk = false;
          continue;
        }
        if (primitiveIds.has(primitive.id)) {
          rep.fail('DUPLICATE_ID', 'layout[' + i + '].id', '基本体 ID "' + primitive.id + '" 在场景 "' + (idCandidate ?? '?') + '" 的 layout 中重复。');
          childrenOk = false;
          continue;
        }
        primitiveIds.add(primitive.id);
        layout.push(primitive);
      }
    }
  }

  if (!rep.ok || !childrenOk || id === undefined || title === undefined || kind === undefined || parentSceneId === undefined) {
    return undefined;
  }
  return { id, title, kind, parentSceneId, anchors, layout };
}

function validateInteraction(
  raw: unknown,
  index: number,
  ctx: ValidationContext,
  interactionIds: IdRegistrar,
): InteractionDefinition | undefined {
  const base = 'interactions[' + index + ']';
  if (!isPlainObject(raw)) {
    ctx.add('INVALID_TYPE', base + ' 必须是对象。', { field: base });
    return undefined;
  }
  const idCandidate = typeof raw.id === 'string' ? raw.id : undefined;
  const rep = new RecordReporter(ctx, idCandidate, base);
  checkAllowed(rep, raw, INTERACTION_FIELDS);
  checkRequired(rep, raw, ['id', 'sceneId', 'anchorId', 'action', 'trigger', 'targetId', 'prompt']);

  const id = readString(rep, raw, 'id');
  if (id !== undefined) {
    if (!ID_PATTERNS.interaction.test(id)) {
      rep.fail('INVALID_ID', 'id', '交互 ID "' + id + '" 必须以 "interaction-" 开头并使用小写 kebab-case。');
    } else {
      interactionIds.add(rep, id, '交互');
    }
  }
  const sceneId = readString(rep, raw, 'sceneId');
  const anchorId = readString(rep, raw, 'anchorId');
  const targetId = readString(rep, raw, 'targetId');
  const prompt = readString(rep, raw, 'prompt');

  let action: ActionKind | undefined;
  if (hasOwn(raw, 'action')) {
    if (!isActionKind(raw.action)) {
      if (typeof raw.action !== 'string') rep.fail('INVALID_TYPE', 'action', '交互字段 "action" 必须是字符串。');
      else rep.fail('UNKNOWN_ACTION', 'action', '未知动作 "' + raw.action + '"；阶段 1 只允许 ' + ACTION_KINDS.join('、') + '。');
    } else {
      action = raw.action;
    }
  }
  let trigger: TriggerKind | undefined;
  if (hasOwn(raw, 'trigger')) {
    if (!isTriggerKind(raw.trigger)) {
      if (typeof raw.trigger !== 'string') rep.fail('INVALID_TYPE', 'trigger', '交互字段 "trigger" 必须是字符串。');
      else rep.fail('UNKNOWN_TRIGGER', 'trigger', '未知触发方式 "' + raw.trigger + '"；阶段 1 只允许 ' + TRIGGER_KINDS.join('、') + '。');
    } else {
      trigger = raw.trigger;
    }
  }

  let targetAnchorId: string | undefined;
  if (hasOwn(raw, 'targetAnchorId')) targetAnchorId = readString(rep, raw, 'targetAnchorId');
  let targetPrimitiveId: string | undefined;
  if (hasOwn(raw, 'targetPrimitiveId')) targetPrimitiveId = readString(rep, raw, 'targetPrimitiveId');
  let maxDistance: number | undefined;
  if (hasOwn(raw, 'maxDistance')) {
    const value = readFiniteNumber(rep, raw, 'maxDistance');
    if (value !== undefined) {
      if (value < MIN_CLICK_DISTANCE || value > MAX_CLICK_DISTANCE) {
        rep.fail('INVALID_RANGE', 'maxDistance', 'maxDistance 必须在 ' + MIN_CLICK_DISTANCE + ' 到 ' + MAX_CLICK_DISTANCE + ' 米之间。');
      } else {
        maxDistance = value;
      }
    }
  }

  if (action !== undefined && trigger !== undefined) {
    if (action === 'travel') {
      if (trigger !== 'enter-zone') rep.fail('UNSUPPORTED_COMBINATION', 'trigger', 'travel 动作必须使用 enter-zone 触发。');
      if (hasOwn(raw, 'targetPrimitiveId')) rep.fail('UNSUPPORTED_COMBINATION', 'targetPrimitiveId', 'travel 交互不能声明仅用于点击的 targetPrimitiveId。');
      if (hasOwn(raw, 'maxDistance')) rep.fail('UNSUPPORTED_COMBINATION', 'maxDistance', 'travel 交互不能声明仅用于点击的 maxDistance。');
      if (!hasOwn(raw, 'targetAnchorId')) rep.fail('MISSING_FIELD', 'targetAnchorId', 'travel 交互必须提供 targetAnchorId。');
    } else {
      if (trigger !== 'click') rep.fail('UNSUPPORTED_COMBINATION', 'trigger', action + ' 动作必须使用 click 触发。');
      if (hasOwn(raw, 'targetAnchorId')) rep.fail('UNSUPPORTED_COMBINATION', 'targetAnchorId', '点击类交互不能声明仅用于 travel 的 targetAnchorId。');
      if (!hasOwn(raw, 'targetPrimitiveId')) rep.fail('MISSING_FIELD', 'targetPrimitiveId', '点击类交互必须提供 targetPrimitiveId。');
    }
  }

  if (!rep.ok || id === undefined || sceneId === undefined || anchorId === undefined || action === undefined || trigger === undefined || targetId === undefined || prompt === undefined) {
    return undefined;
  }
  const interaction: InteractionDefinition = { id, sceneId, anchorId, action, trigger, targetId, prompt };
  if (targetAnchorId !== undefined) interaction.targetAnchorId = targetAnchorId;
  if (targetPrimitiveId !== undefined) interaction.targetPrimitiveId = targetPrimitiveId;
  if (maxDistance !== undefined) interaction.maxDistance = maxDistance;
  return interaction;
}

function validateInfo(raw: unknown, index: number, ctx: ValidationContext, infoIds: IdRegistrar): InfoDefinition | undefined {
  const base = 'infos[' + index + ']';
  if (!isPlainObject(raw)) {
    ctx.add('INVALID_TYPE', base + ' 必须是对象。', { field: base });
    return undefined;
  }
  const idCandidate = typeof raw.id === 'string' ? raw.id : undefined;
  const rep = new RecordReporter(ctx, idCandidate, base);
  checkAllowed(rep, raw, INFO_FIELDS);
  checkRequired(rep, raw, INFO_FIELDS);
  const id = readString(rep, raw, 'id');
  if (id !== undefined) {
    if (!ID_PATTERNS.info.test(id)) {
      rep.fail('INVALID_ID', 'id', '信息 ID "' + id + '" 必须以 "info-" 开头并使用小写 kebab-case。');
    } else {
      infoIds.add(rep, id, '信息记录');
    }
  }
  const title = readString(rep, raw, 'title');
  const body = readString(rep, raw, 'body');
  validateTestOnlyFlag(rep, raw, '信息记录');
  if (!rep.ok || id === undefined || title === undefined || body === undefined) return undefined;
  return { id, title, body, testOnly: true };
}

function validateDialogue(
  raw: unknown,
  index: number,
  ctx: ValidationContext,
  dialogueIds: IdRegistrar,
): DialogueDefinition | undefined {
  const base = 'dialogues[' + index + ']';
  if (!isPlainObject(raw)) {
    ctx.add('INVALID_TYPE', base + ' 必须是对象。', { field: base });
    return undefined;
  }
  const idCandidate = typeof raw.id === 'string' ? raw.id : undefined;
  const rep = new RecordReporter(ctx, idCandidate, base);
  checkAllowed(rep, raw, DIALOGUE_FIELDS);
  checkRequired(rep, raw, DIALOGUE_FIELDS);
  const id = readString(rep, raw, 'id');
  if (id !== undefined) {
    if (!ID_PATTERNS.dialogue.test(id)) {
      rep.fail('INVALID_ID', 'id', '对白 ID "' + id + '" 必须以 "dialogue-" 开头并使用小写 kebab-case。');
    } else {
      dialogueIds.add(rep, id, '对白记录');
    }
  }
  const speakerCharacterId = readString(rep, raw, 'speakerCharacterId');
  let lines: string[] | undefined;
  if (hasOwn(raw, 'lines')) {
    const value = raw.lines;
    if (!Array.isArray(value)) {
      rep.fail('INVALID_TYPE', 'lines', '对白字段 "lines" 必须是字符串数组。');
    } else if (value.length < 1 || value.length > MAX_DIALOGUE_LINES) {
      rep.fail('INVALID_RANGE', 'lines', '对白 lines 必须包含 1 到 ' + MAX_DIALOGUE_LINES + ' 条台词，当前为 ' + value.length + ' 条。');
    } else {
      let linesOk = true;
      const out: string[] = [];
      for (let i = 0; i < value.length; i += 1) {
        const line: unknown = value[i];
        if (typeof line !== 'string') {
          rep.fail('INVALID_TYPE', 'lines[' + i + ']', '台词 "' + rep.path('lines[' + i + ']') + '" 必须是字符串。');
          linesOk = false;
        } else if (line.trim().length === 0) {
          rep.fail('INVALID_STRING', 'lines[' + i + ']', '台词 "' + rep.path('lines[' + i + ']') + '" 不能为空。');
          linesOk = false;
        } else {
          out.push(line);
        }
      }
      if (linesOk) lines = out;
    }
  }
  validateTestOnlyFlag(rep, raw, '对白记录');
  if (!rep.ok || id === undefined || speakerCharacterId === undefined || lines === undefined) return undefined;
  return { id, speakerCharacterId, lines, testOnly: true };
}

function validateFixtures(
  raw: unknown,
  ctx: ValidationContext,
  characterIds: IdRegistrar,
  fixtureSceneIds: IdRegistrar,
  fixtureAnchorIds: IdRegistrar,
): BlockoutFixtureSet | undefined {
  if (!isPlainObject(raw)) {
    ctx.add('INVALID_TYPE', 'fixtures 必须是对象。', { field: 'fixtures' });
    return undefined;
  }
  const idCandidate = typeof raw.id === 'string' ? raw.id : undefined;
  const rep = new RecordReporter(ctx, idCandidate, 'fixtures');
  checkAllowed(rep, raw, FIXTURES_FIELDS);
  checkRequired(rep, raw, FIXTURES_FIELDS);
  const id = readString(rep, raw, 'id');
  if (id !== undefined && !ID_PATTERNS.fixture.test(id)) {
    rep.fail('INVALID_ID', 'id', '夹具集 ID "' + id + '" 必须以 "fixtures-" 开头并使用小写 kebab-case。');
  }
  validateTestOnlyFlag(rep, raw, '夹具集');

  let childrenOk = true;
  const characters: CharacterFixtureRecord[] = [];
  if (hasOwn(raw, 'characters')) {
    if (!Array.isArray(raw.characters)) {
      rep.fail('INVALID_TYPE', 'characters', '夹具集字段 "characters" 必须是数组。');
      childrenOk = false;
    } else {
      for (let i = 0; i < raw.characters.length; i += 1) {
        const item: unknown = raw.characters[i];
        const itemBase = 'fixtures.characters[' + i + ']';
        if (!isPlainObject(item)) {
          ctx.add('INVALID_TYPE', itemBase + ' 必须是对象。', { field: itemBase });
          childrenOk = false;
          continue;
        }
        const cidCandidate = typeof item.id === 'string' ? item.id : undefined;
        const crep = cidCandidate !== undefined
          ? new RecordReporter(ctx, cidCandidate, itemBase)
          : rep.child('characters[' + i + '].');
        checkAllowed(crep, item, CHARACTER_FIELDS);
        checkRequired(crep, item, CHARACTER_FIELDS);
        const cid = readString(crep, item, 'id');
        if (cid !== undefined) {
          if (!ID_PATTERNS.character.test(cid)) {
            crep.fail('INVALID_ID', 'id', '人物夹具 ID "' + cid + '" 必须以 "character-" 开头并使用小写 kebab-case。');
          } else {
            characterIds.add(crep, cid, '人物夹具');
          }
        }
        const canonicalName = readString(crep, item, 'canonicalName');
        validateTestOnlyFlag(crep, item, '人物夹具');
        if (!crep.ok || cid === undefined || canonicalName === undefined) {
          childrenOk = false;
        } else {
          characters.push({ id: cid, canonicalName, testOnly: true });
        }
      }
    }
  }

  const fixtureScenes: SceneFixtureRecord[] = [];
  if (hasOwn(raw, 'scenes')) {
    if (!Array.isArray(raw.scenes)) {
      rep.fail('INVALID_TYPE', 'scenes', '夹具集字段 "scenes" 必须是数组。');
      childrenOk = false;
    } else {
      for (let i = 0; i < raw.scenes.length; i += 1) {
        const item: unknown = raw.scenes[i];
        const itemBase = 'fixtures.scenes[' + i + ']';
        if (!isPlainObject(item)) {
          ctx.add('INVALID_TYPE', itemBase + ' 必须是对象。', { field: itemBase });
          childrenOk = false;
          continue;
        }
        const sidCandidate = typeof item.id === 'string' ? item.id : undefined;
        const srep = sidCandidate !== undefined
          ? new RecordReporter(ctx, sidCandidate, itemBase)
          : rep.child('scenes[' + i + '].');
        checkAllowed(srep, item, FIXTURE_SCENE_FIELDS);
        checkRequired(srep, item, FIXTURE_SCENE_FIELDS);
        const sid = readString(srep, item, 'id');
        if (sid !== undefined) {
          if (!ID_PATTERNS.scene.test(sid)) {
            srep.fail('INVALID_ID', 'id', '夹具场景 ID "' + sid + '" 必须以 "scene-" 开头并使用小写 kebab-case。');
          } else {
            fixtureSceneIds.add(srep, sid, '夹具场景');
          }
        }
        const name = readString(srep, item, 'name');
        let status: 'blockout' | undefined;
        if (hasOwn(item, 'status')) {
          if (item.status === 'blockout') status = 'blockout';
          else if (typeof item.status !== 'string') srep.fail('INVALID_TYPE', 'status', '夹具场景字段 "status" 必须是字符串。');
          else srep.fail('INVALID_VALUE', 'status', '夹具场景 status 必须为 "blockout"，当前为 "' + item.status + '"。');
        }
        validateTestOnlyFlag(srep, item, '夹具场景');
        if (!srep.ok || sid === undefined || name === undefined || status === undefined) {
          childrenOk = false;
        } else {
          fixtureScenes.push({ id: sid, name, status, testOnly: true });
        }
      }
    }
  }

  const fixtureAnchors: AnchorFixtureRecord[] = [];
  if (hasOwn(raw, 'anchors')) {
    if (!Array.isArray(raw.anchors)) {
      rep.fail('INVALID_TYPE', 'anchors', '夹具集字段 "anchors" 必须是数组。');
      childrenOk = false;
    } else {
      for (let i = 0; i < raw.anchors.length; i += 1) {
        const item: unknown = raw.anchors[i];
        const itemBase = 'fixtures.anchors[' + i + ']';
        if (!isPlainObject(item)) {
          ctx.add('INVALID_TYPE', itemBase + ' 必须是对象。', { field: itemBase });
          childrenOk = false;
          continue;
        }
        const aidCandidate = typeof item.id === 'string' ? item.id : undefined;
        const arep = aidCandidate !== undefined
          ? new RecordReporter(ctx, aidCandidate, itemBase)
          : rep.child('anchors[' + i + '].');
        checkAllowed(arep, item, FIXTURE_ANCHOR_FIELDS);
        checkRequired(arep, item, ['id', 'sceneId', 'kind', 'position', 'rotationY', 'testOnly']);
        const aid = readString(arep, item, 'id');
        if (aid !== undefined) {
          if (!ID_PATTERNS.anchor.test(aid)) {
            arep.fail('INVALID_ID', 'id', '夹具锚点 ID "' + aid + '" 必须以 "anchor-" 开头并使用小写 kebab-case。');
          } else {
            fixtureAnchorIds.add(arep, aid, '夹具锚点');
          }
        }
        const sceneId = readString(arep, item, 'sceneId');
        let kind: AnchorKind | undefined;
        if (hasOwn(item, 'kind')) {
          if (isAnchorKind(item.kind)) kind = item.kind;
          else if (typeof item.kind !== 'string') arep.fail('INVALID_TYPE', 'kind', '夹具锚点字段 "kind" 必须是字符串。');
          else arep.fail('INVALID_VALUE', 'kind', '夹具锚点 kind "' + item.kind + '" 无效；允许的取值为 ' + ANCHOR_KINDS.join('、') + '。');
        }
        const position = readVec3(arep, item, 'position');
        const rotationY = readFiniteNumber(arep, item, 'rotationY');
        let radius: number | undefined;
        if (hasOwn(item, 'radius')) {
          const value = readFiniteNumber(arep, item, 'radius');
          if (value !== undefined) {
            if (kind === 'door') {
              if (value < MIN_DOOR_RADIUS || value > MAX_DOOR_RADIUS) {
                arep.fail('INVALID_RANGE', 'radius', '门锚点的触发半径必须在 ' + MIN_DOOR_RADIUS + ' 到 ' + MAX_DOOR_RADIUS + ' 米之间。');
              } else {
                radius = value;
              }
            } else if (value <= 0 || value > MAX_RADIUS) {
              arep.fail('INVALID_RANGE', 'radius', '锚点半径必须大于 0 且不超过 ' + MAX_RADIUS + ' 米。');
            } else {
              radius = value;
            }
          }
        } else if (kind === 'door') {
          arep.fail('MISSING_FIELD', 'radius', '门锚点的夹具记录必须提供触发半径。');
        }
        validateTestOnlyFlag(arep, item, '夹具锚点');
        if (!arep.ok || aid === undefined || sceneId === undefined || kind === undefined || position === undefined || rotationY === undefined) {
          childrenOk = false;
          continue;
        }
        const anchor: AnchorFixtureRecord = { id: aid, sceneId, kind, position, rotationY, testOnly: true };
        if (radius !== undefined) anchor.radius = radius;
        fixtureAnchors.push(anchor);
      }
    }
  }

  if (!rep.ok || !childrenOk || id === undefined) return undefined;
  return { id, testOnly: true, characters, scenes: fixtureScenes, anchors: fixtureAnchors };
}

function validateRoadListEntry(
  raw: unknown,
  index: number,
  ctx: ValidationContext,
  roadListIds: IdRegistrar,
): RoadListEntry | undefined {
  const base = 'roadList[' + index + ']';
  if (!isPlainObject(raw)) {
    ctx.add('INVALID_TYPE', base + ' 必须是对象。', { field: base });
    return undefined;
  }
  const idCandidate = typeof raw.id === 'string' ? raw.id : undefined;
  const rep = new RecordReporter(ctx, idCandidate, base);
  checkAllowed(rep, raw, ROAD_LIST_FIELDS);
  checkRequired(rep, raw, ROAD_LIST_FIELDS);
  const id = readString(rep, raw, 'id');
  if (id !== undefined) {
    if (!ID_PATTERNS.roadlist.test(id)) {
      rep.fail('INVALID_ID', 'id', '路线条目 ID "' + id + '" 必须以 "roadlist-" 开头并使用小写 kebab-case。');
    } else {
      roadListIds.add(rep, id, '路线条目');
    }
  }
  const label = readString(rep, raw, 'label');
  const targetSceneId = readString(rep, raw, 'targetSceneId');
  const targetAnchorId = readString(rep, raw, 'targetAnchorId');
  if (hasOwn(raw, 'enabled')) {
    if (typeof raw.enabled !== 'boolean') {
      rep.fail('INVALID_TYPE', 'enabled', '路线条目字段 "enabled" 必须是布尔值 true。');
    } else if (raw.enabled !== true) {
      rep.fail('INVALID_ROAD_LIST', 'enabled', '路线条目必须 enabled: true；阶段 1 不接受禁用的路线条目。');
    }
  }
  let order: number | undefined;
  if (hasOwn(raw, 'order')) {
    if (typeof raw.order !== 'number') {
      rep.fail('INVALID_TYPE', 'order', '路线条目字段 "order" 必须是正整数。');
    } else if (!Number.isInteger(raw.order) || raw.order <= 0) {
      rep.fail('INVALID_RANGE', 'order', '路线条目字段 "order" 必须是正整数。');
    } else {
      order = raw.order;
    }
  }
  if (!rep.ok || id === undefined || label === undefined || targetSceneId === undefined || targetAnchorId === undefined || order === undefined) {
    return undefined;
  }
  return { id, label, targetSceneId, targetAnchorId, enabled: true, order };
}

interface SemanticInput {
  worldId: string;
  entrySceneId: string;
  entryAnchorId: string;
  scenes: SceneRecord[];
  interactions: InteractionDefinition[];
  infos: InfoDefinition[];
  dialogues: DialogueDefinition[];
  roadList: RoadListEntry[];
  fixtures: BlockoutFixtureSet;
}

type Footprint =
  | { kind: 'rect'; id: string; primitiveId: string; minX: number; maxX: number; minZ: number; maxZ: number }
  | { kind: 'circle'; id: string; primitiveId: string; x: number; z: number; radius: number };

interface GroundFootprint {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function buildFootprints(scene: SceneRecord): { grounds: GroundFootprint[]; obstacles: Footprint[] } {
  const grounds: GroundFootprint[] = [];
  const obstacles: Footprint[] = [];
  for (const primitive of scene.layout) {
    const x = primitive.position[0];
    const z = primitive.position[2];
    if (primitive.type === 'ground') {
      const halfX = primitive.size[0] / 2;
      const halfZ = primitive.size[2] / 2;
      grounds.push({ id: primitive.id, minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ });
    } else if (primitive.type === 'wall' || primitive.type === 'box' || primitive.type === 'pedestal') {
      const halfX = primitive.size[0] / 2;
      const halfZ = primitive.size[2] / 2;
      obstacles.push({
        kind: 'rect',
        id: primitive.id,
        primitiveId: primitive.id,
        minX: x - halfX,
        maxX: x + halfX,
        minZ: z - halfZ,
        maxZ: z + halfZ,
      });
    } else if (primitive.type === 'capsule' || primitive.type === 'cylinder') {
      obstacles.push({ kind: 'circle', id: primitive.id, primitiveId: primitive.id, x, z, radius: primitive.radius });
    } else if (primitive.type === 'doorFrame') {
      const outerWidth = primitive.size[0];
      const depth = primitive.size[2];
      const halfOuter = outerWidth / 2;
      const halfOpening = primitive.openingWidth / 2;
      const minZ = z - depth / 2;
      const maxZ = z + depth / 2;
      if (halfOuter > halfOpening) {
        obstacles.push({
          kind: 'rect',
          id: primitive.id + '#pillar-left',
          primitiveId: primitive.id,
          minX: x - halfOuter,
          maxX: x - halfOpening,
          minZ,
          maxZ,
        });
        obstacles.push({
          kind: 'rect',
          id: primitive.id + '#pillar-right',
          primitiveId: primitive.id,
          minX: x + halfOpening,
          maxX: x + halfOuter,
          minZ,
          maxZ,
        });
      }
    }
  }
  return { grounds, obstacles };
}

function pointOnGround(x: number, z: number, grounds: readonly GroundFootprint[]): boolean {
  for (const ground of grounds) {
    if (x >= ground.minX - EPSILON && x <= ground.maxX + EPSILON && z >= ground.minZ - EPSILON && z <= ground.maxZ + EPSILON) {
      return true;
    }
  }
  return false;
}

function obstacleAt(x: number, z: number, obstacle: Footprint): boolean {
  if (obstacle.kind === 'circle') {
    const dx = x - obstacle.x;
    const dz = z - obstacle.z;
    const reach = obstacle.radius + EPSILON;
    return dx * dx + dz * dz <= reach * reach;
  }
  return (
    x >= obstacle.minX - EPSILON &&
    x <= obstacle.maxX + EPSILON &&
    z >= obstacle.minZ - EPSILON &&
    z <= obstacle.maxZ + EPSILON
  );
}

function findEnterZoneTrigger(
  interactions: readonly InteractionDefinition[],
  sceneById: ReadonlyMap<string, SceneRecord>,
  sceneId: string,
  point: Vec3,
): { interaction: InteractionDefinition; anchor: SceneAnchor } | undefined {
  const scene = sceneById.get(sceneId);
  if (scene === undefined) return undefined;
  for (const other of interactions) {
    if (other.action !== 'travel' || other.trigger !== 'enter-zone' || other.sceneId !== sceneId) continue;
    const anchor = scene.anchors.find((candidate) => candidate.id === other.anchorId);
    if (anchor === undefined || anchor.kind !== 'door' || anchor.radius === undefined) continue;
    const dx = point[0] - anchor.position[0];
    const dz = point[2] - anchor.position[2];
    if (dx * dx + dz * dz < anchor.radius * anchor.radius) {
      return { interaction: other, anchor };
    }
  }
  return undefined;
}

function runSemanticChecks(ctx: ValidationContext, input: SemanticInput): void {
  const { worldId, entrySceneId, entryAnchorId, scenes, interactions, infos, dialogues, roadList, fixtures } = input;
  const sceneById = new Map<string, SceneRecord>();
  for (const scene of scenes) sceneById.set(scene.id, scene);
  const infoById = new Map<string, InfoDefinition>();
  for (const info of infos) infoById.set(info.id, info);
  const dialogueById = new Map<string, DialogueDefinition>();
  for (const dialogue of dialogues) dialogueById.set(dialogue.id, dialogue);
  const anchorById = new Map<string, { sceneId: string; anchor: SceneAnchor }>();
  for (const scene of scenes) {
    for (const anchor of scene.anchors) anchorById.set(anchor.id, { sceneId: scene.id, anchor });
  }

  // Scene graph: exactly one main root; every subscene belongs to it.
  const mainScenes = scenes.filter((scene) => scene.kind === 'main');
  let mainScene: SceneRecord | undefined;
  if (mainScenes.length === 0) {
    ctx.add('INVALID_SCENE_GRAPH', '内容包必须且只能包含一个主场景（kind 为 "main"），当前没有任何主场景。', { field: 'scenes' });
  } else if (mainScenes.length > 1) {
    ctx.add('INVALID_SCENE_GRAPH', '内容包必须且只能包含一个主场景，但发现 ' + mainScenes.length + ' 个：' + mainScenes.map((scene) => scene.id).join('、') + '。', { field: 'scenes' });
  } else {
    mainScene = mainScenes[0];
  }
  for (const scene of scenes) {
    if (scene.kind !== 'subscene') continue;
    const parent = scene.parentSceneId as string;
    if (!sceneById.has(parent)) {
      ctx.add('DANGLING_REFERENCE', '子场景 "' + scene.id + '" 的 parentSceneId "' + parent + '" 不存在。', { recordId: scene.id, field: 'parentSceneId' });
    } else if (mainScene !== undefined && parent !== mainScene.id) {
      ctx.add('INVALID_SCENE_GRAPH', '子场景 "' + scene.id + '" 的 parentSceneId 必须指向主场景 "' + mainScene.id + '"。', { recordId: scene.id, field: 'parentSceneId' });
    }
  }

  // Entry scene and spawn anchor.
  const entryScene = sceneById.get(entrySceneId);
  if (entryScene === undefined) {
    ctx.add('DANGLING_REFERENCE', '入口场景 entrySceneId "' + entrySceneId + '" 不存在。', { recordId: worldId, field: 'entrySceneId' });
  } else {
    if (entryScene.kind !== 'main') {
      ctx.add('INVALID_ENTRY', '入口场景 "' + entrySceneId + '" 必须是主场景（kind 为 "main"）。', { recordId: worldId, field: 'entrySceneId' });
    }
    const entryAnchor = entryScene.anchors.find((anchor) => anchor.id === entryAnchorId);
    if (entryAnchor === undefined) {
      ctx.add('DANGLING_REFERENCE', '入口锚点 entryAnchorId "' + entryAnchorId + '" 不在入口场景 "' + entrySceneId + '" 中。', { recordId: worldId, field: 'entryAnchorId' });
    } else if (entryAnchor.kind !== 'spawn') {
      ctx.add('INVALID_ANCHOR_KIND', '入口锚点 "' + entryAnchorId + '" 的 kind 必须为 "spawn"，当前为 "' + entryAnchor.kind + '"。', { recordId: worldId, field: 'entryAnchorId' });
    }
  }

  // Dialogue speakers resolve only to the package's own fixture characters.
  const characterIdSet = new Set<string>();
  for (const character of fixtures.characters) characterIdSet.add(character.id);
  for (const dialogue of dialogues) {
    if (!characterIdSet.has(dialogue.speakerCharacterId)) {
      ctx.add('DANGLING_REFERENCE', '对白 "' + dialogue.id + '" 的说话者 speakerCharacterId "' + dialogue.speakerCharacterId + '" 未在 fixtures.characters 中定义。', { recordId: dialogue.id, field: 'speakerCharacterId' });
    }
  }

  // Interaction targets, anchors and trigger-zone exclusion.
  for (const interaction of interactions) {
    const scene = sceneById.get(interaction.sceneId);
    if (scene === undefined) {
      ctx.add('DANGLING_REFERENCE', '交互 "' + interaction.id + '" 引用的场景 sceneId "' + interaction.sceneId + '" 不存在。', { recordId: interaction.id, field: 'sceneId' });
      continue;
    }
    const anchor = scene.anchors.find((candidate) => candidate.id === interaction.anchorId);
    if (anchor === undefined) {
      ctx.add('DANGLING_REFERENCE', '交互 "' + interaction.id + '" 的锚点 anchorId "' + interaction.anchorId + '" 不在场景 "' + scene.id + '" 中。', { recordId: interaction.id, field: 'anchorId' });
      continue;
    }

    if (interaction.action === 'inspect' || interaction.action === 'talk') {
      if (anchor.kind !== 'interaction') {
        ctx.add('INVALID_ANCHOR_KIND', '点击交互 "' + interaction.id + '" 的锚点 "' + anchor.id + '" 必须是 kind "interaction"，当前为 "' + anchor.kind + '"。', { recordId: interaction.id, field: 'anchorId' });
      }
      const targetPrimitiveId = interaction.targetPrimitiveId;
      if (targetPrimitiveId === undefined) {
        ctx.add('MISSING_FIELD', '点击交互 "' + interaction.id + '" 缺少 targetPrimitiveId。', { recordId: interaction.id, field: 'targetPrimitiveId' });
      } else if (!scene.layout.some((primitive) => primitive.id === targetPrimitiveId)) {
        ctx.add('DANGLING_REFERENCE', '点击交互 "' + interaction.id + '" 的 targetPrimitiveId "' + targetPrimitiveId + '" 不在场景 "' + scene.id + '" 的 layout 中。', { recordId: interaction.id, field: 'targetPrimitiveId' });
      }
      if (interaction.action === 'inspect') {
        if (!infoById.has(interaction.targetId)) {
          ctx.add('DANGLING_REFERENCE', 'inspect 交互 "' + interaction.id + '" 的 targetId "' + interaction.targetId + '" 未解析到任何 InfoDefinition。', { recordId: interaction.id, field: 'targetId' });
        }
      } else if (!dialogueById.has(interaction.targetId)) {
        ctx.add('DANGLING_REFERENCE', 'talk 交互 "' + interaction.id + '" 的 targetId "' + interaction.targetId + '" 未解析到任何 DialogueDefinition。', { recordId: interaction.id, field: 'targetId' });
      }
      continue;
    }

    // travel
    if (anchor.kind !== 'door') {
      ctx.add('INVALID_ANCHOR_KIND', 'travel 交互 "' + interaction.id + '" 的锚点 "' + anchor.id + '" 必须是 kind "door"，当前为 "' + anchor.kind + '"。', { recordId: interaction.id, field: 'anchorId' });
    }
    const targetScene = sceneById.get(interaction.targetId);
    if (targetScene === undefined) {
      ctx.add('DANGLING_REFERENCE', 'travel 交互 "' + interaction.id + '" 的 targetId "' + interaction.targetId + '" 未解析到任何场景。', { recordId: interaction.id, field: 'targetId' });
      continue;
    }
    if (targetScene.id === scene.id) {
      ctx.add('INVALID_TARGET', 'travel 交互 "' + interaction.id + '" 的 targetId 不能指向自身场景。', { recordId: interaction.id, field: 'targetId' });
    }
    const targetAnchorId = interaction.targetAnchorId;
    if (targetAnchorId === undefined) {
      ctx.add('MISSING_FIELD', 'travel 交互 "' + interaction.id + '" 缺少 targetAnchorId。', { recordId: interaction.id, field: 'targetAnchorId' });
      continue;
    }
    const targetAnchor = targetScene.anchors.find((candidate) => candidate.id === targetAnchorId);
    if (targetAnchor === undefined) {
      ctx.add('DANGLING_REFERENCE', 'travel 交互 "' + interaction.id + '" 的 targetAnchorId "' + targetAnchorId + '" 不在目标场景 "' + targetScene.id + '" 中。', { recordId: interaction.id, field: 'targetAnchorId' });
      continue;
    }
    if (targetAnchor.kind !== 'arrival') {
      ctx.add('INVALID_ANCHOR_KIND', 'travel 交互 "' + interaction.id + '" 的 targetAnchorId "' + targetAnchorId + '" 必须是 kind "arrival"，当前为 "' + targetAnchor.kind + '"。', { recordId: interaction.id, field: 'targetAnchorId' });
    }
    const trigger = findEnterZoneTrigger(interactions, sceneById, targetScene.id, targetAnchor.position);
    if (trigger !== undefined) {
      ctx.add('ANCHOR_IN_TRIGGER', 'travel 交互 "' + interaction.id + '" 的到达锚点 "' + targetAnchorId + '" 落在目标场景 "' + targetScene.id + '" 的门口触发区（锚点 "' + trigger.anchor.id + '"）内，会立即再次触发。', { recordId: interaction.id, field: 'targetAnchorId' });
    }
  }

  // Road list entries: unique positive order, enabled subscene + arrival anchor outside triggers.
  const orderOwners = new Map<number, string>();
  for (const entry of roadList) {
    const existing = orderOwners.get(entry.order);
    if (existing !== undefined) {
      ctx.add('DUPLICATE_ORDER', '路线条目 "' + entry.id + '" 的 order ' + entry.order + ' 与 "' + existing + '" 重复。', { recordId: entry.id, field: 'order' });
    } else {
      orderOwners.set(entry.order, entry.id);
    }
    const targetScene = sceneById.get(entry.targetSceneId);
    if (targetScene === undefined) {
      ctx.add('DANGLING_REFERENCE', '路线条目 "' + entry.id + '" 的 targetSceneId "' + entry.targetSceneId + '" 不存在。', { recordId: entry.id, field: 'targetSceneId' });
      continue;
    }
    if (targetScene.kind !== 'subscene') {
      ctx.add('INVALID_ROAD_LIST', '路线条目 "' + entry.id + '" 必须指向 kind "subscene" 的场景，当前指向 "' + targetScene.id + '"（' + targetScene.kind + '）。', { recordId: entry.id, field: 'targetSceneId' });
    }
    const targetAnchor = targetScene.anchors.find((candidate) => candidate.id === entry.targetAnchorId);
    if (targetAnchor === undefined) {
      ctx.add('DANGLING_REFERENCE', '路线条目 "' + entry.id + '" 的 targetAnchorId "' + entry.targetAnchorId + '" 不在目标场景 "' + targetScene.id + '" 中。', { recordId: entry.id, field: 'targetAnchorId' });
      continue;
    }
    if (targetAnchor.kind !== 'arrival') {
      ctx.add('INVALID_ANCHOR_KIND', '路线条目 "' + entry.id + '" 的 targetAnchorId "' + entry.targetAnchorId + '" 必须是 kind "arrival"，当前为 "' + targetAnchor.kind + '"。', { recordId: entry.id, field: 'targetAnchorId' });
    }
    const trigger = findEnterZoneTrigger(interactions, sceneById, targetScene.id, targetAnchor.position);
    if (trigger !== undefined) {
      ctx.add('ANCHOR_IN_TRIGGER', '路线条目 "' + entry.id + '" 的到达锚点 "' + entry.targetAnchorId + '" 落在目标场景 "' + targetScene.id + '" 的门口触发区（锚点 "' + trigger.anchor.id + '"）内，会立即再次触发。', { recordId: entry.id, field: 'targetAnchorId' });
    }
  }

  // Fixture consistency: the testOnly mirror must match runtime scenes and anchors exactly.
  const fixtureSceneById = new Map<string, SceneFixtureRecord>();
  for (const fixtureScene of fixtures.scenes) fixtureSceneById.set(fixtureScene.id, fixtureScene);
  for (const fixtureScene of fixtures.scenes) {
    const runtime = sceneById.get(fixtureScene.id);
    if (runtime === undefined) {
      ctx.add('DANGLING_REFERENCE', '夹具场景 "' + fixtureScene.id + '" 在内容包 scenes 中不存在。', { recordId: fixtureScene.id, field: 'id' });
      continue;
    }
    if (fixtureScene.name !== runtime.title) {
      ctx.add('INVALID_FIXTURE', '夹具场景 "' + fixtureScene.id + '" 的 name "' + fixtureScene.name + '" 与运行时场景 title "' + runtime.title + '" 不一致。', { recordId: fixtureScene.id, field: 'name' });
    }
  }
  for (const scene of scenes) {
    if (!fixtureSceneById.has(scene.id)) {
      ctx.add('INVALID_FIXTURE', '场景 "' + scene.id + '" 在 fixtures.scenes 中缺少对应的 testOnly 夹具记录。', { recordId: scene.id, field: 'fixtures.scenes' });
    }
  }
  const fixtureAnchorIdSet = new Set<string>();
  for (const fixtureAnchor of fixtures.anchors) fixtureAnchorIdSet.add(fixtureAnchor.id);
  for (const fixtureAnchor of fixtures.anchors) {
    const runtimeEntry = anchorById.get(fixtureAnchor.id);
    if (runtimeEntry === undefined) {
      ctx.add('DANGLING_REFERENCE', '夹具锚点 "' + fixtureAnchor.id + '" 在内容包锚点中不存在。', { recordId: fixtureAnchor.id, field: 'id' });
      continue;
    }
    const runtimeAnchor = runtimeEntry.anchor;
    if (fixtureAnchor.sceneId !== runtimeEntry.sceneId) {
      ctx.add('INVALID_FIXTURE', '夹具锚点 "' + fixtureAnchor.id + '" 的 sceneId "' + fixtureAnchor.sceneId + '" 与运行时锚点所在场景 "' + runtimeEntry.sceneId + '" 不一致。', { recordId: fixtureAnchor.id, field: 'sceneId' });
    }
    if (fixtureAnchor.kind !== runtimeAnchor.kind) {
      ctx.add('INVALID_FIXTURE', '夹具锚点 "' + fixtureAnchor.id + '" 的 kind "' + fixtureAnchor.kind + '" 与运行时锚点 "' + runtimeAnchor.kind + '" 不一致。', { recordId: fixtureAnchor.id, field: 'kind' });
    }
    if (
      fixtureAnchor.position[0] !== runtimeAnchor.position[0] ||
      fixtureAnchor.position[1] !== runtimeAnchor.position[1] ||
      fixtureAnchor.position[2] !== runtimeAnchor.position[2]
    ) {
      ctx.add('INVALID_FIXTURE', '夹具锚点 "' + fixtureAnchor.id + '" 的 position 与运行时锚点不一致。', { recordId: fixtureAnchor.id, field: 'position' });
    }
    if (fixtureAnchor.rotationY !== runtimeAnchor.rotationY) {
      ctx.add('INVALID_FIXTURE', '夹具锚点 "' + fixtureAnchor.id + '" 的 rotationY 与运行时锚点不一致。', { recordId: fixtureAnchor.id, field: 'rotationY' });
    }
    if (fixtureAnchor.radius !== runtimeAnchor.radius) {
      ctx.add('INVALID_FIXTURE', '夹具锚点 "' + fixtureAnchor.id + '" 的 radius 与运行时锚点不一致。', { recordId: fixtureAnchor.id, field: 'radius' });
    }
  }
  for (const anchorId of anchorById.keys()) {
    if (!fixtureAnchorIdSet.has(anchorId)) {
      ctx.add('INVALID_FIXTURE', '锚点 "' + anchorId + '" 在 fixtures.anchors 中缺少对应的 testOnly 夹具记录。', { recordId: anchorId, field: 'fixtures.anchors' });
    }
  }

  // Geometry alignment: anchors sit on a ground footprint and outside solid collider footprints.
  // Click interaction target primitives are non-solid for this check.
  for (const scene of scenes) {
    const footprints = buildFootprints(scene);
    // Interactive click targets are non-solid for anchor placement checks.
    const excluded = new Set<string>();
    for (const interaction of interactions) {
      if (interaction.sceneId === scene.id && interaction.trigger === 'click' && interaction.action !== 'travel' && interaction.targetPrimitiveId !== undefined) {
        excluded.add(interaction.targetPrimitiveId);
      }
    }
    for (const anchor of scene.anchors) {
      const x = anchor.position[0];
      const z = anchor.position[2];
      if (!pointOnGround(x, z, footprints.grounds)) {
        ctx.add('ANCHOR_NOT_ON_GROUND', '锚点 "' + anchor.id + '" 的位置 (' + x + ', ' + anchor.position[1] + ', ' + z + ') 不在场景 "' + scene.id + '" 的任何 ground 地面范围内。', { recordId: anchor.id, field: 'position' });
      }
      let blockerId: string | undefined;
      for (const obstacle of footprints.obstacles) {
        if (excluded.has(obstacle.primitiveId)) continue;
        if (obstacleAt(x, z, obstacle)) {
          blockerId = obstacle.id;
          break;
        }
      }
      if (blockerId !== undefined) {
        ctx.add('ANCHOR_BLOCKED', '锚点 "' + anchor.id + '" 落在场景 "' + scene.id + '" 的实心碰撞体 "' + blockerId + '" 范围内；交互接近点、出生点与到达点必须位于阻挡之外。', { recordId: anchor.id, field: 'position' });
      }
    }
  }
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    for (const key of Object.keys(value as object)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
    Object.freeze(value);
  }
  return value;
}

export function validateContentPackage(input: unknown, options: { file?: string } = {}): ValidationResult {
  const ctx = new ValidationContext(options.file ?? DEFAULT_FILE);
  if (!isPlainObject(input)) {
    ctx.add('INVALID_TYPE', '内容包根节点必须是 JSON 对象。', { field: '<root>' });
    return { ok: false, errors: ctx.errors };
  }
  const raw = input;
  const root = new RecordReporter(ctx, undefined, '');
  checkAllowed(root, raw, ROOT_FIELDS);
  checkRequired(root, raw, ROOT_FIELDS);

  if (hasOwn(raw, 'schemaVersion') && raw.schemaVersion !== STAGE1_SCHEMA_VERSION) {
    root.fail('INVALID_VALUE', 'schemaVersion', 'schemaVersion 必须为 ' + STAGE1_SCHEMA_VERSION + '。');
  }
  const worldIdValue = readString(root, raw, 'worldId');
  let worldId: string | undefined;
  if (worldIdValue !== undefined) {
    if (!ID_PATTERNS.world.test(worldIdValue)) {
      root.fail('INVALID_ID', 'worldId', 'worldId "' + worldIdValue + '" 必须以 "world-" 开头并使用小写 kebab-case。');
    } else {
      worldId = worldIdValue;
    }
  }
  const contentVersion = readString(root, raw, 'contentVersion');
  const title = readString(root, raw, 'title');
  validateTestOnlyFlag(root, raw, '内容包根节点');
  const entrySceneId = readString(root, raw, 'entrySceneId');
  const entryAnchorId = readString(root, raw, 'entryAnchorId');

  let coordinates: WorldManifest['coordinates'] | undefined;
  if (hasOwn(raw, 'coordinates')) {
    if (!isPlainObject(raw.coordinates)) {
      root.fail('INVALID_TYPE', 'coordinates', '字段 "coordinates" 必须是对象。');
    } else {
      const coordRaw = raw.coordinates;
      const coordRep = root.child('coordinates.');
      checkAllowed(coordRep, coordRaw, COORDINATE_FIELDS);
      checkRequired(coordRep, coordRaw, COORDINATE_FIELDS);
      if (hasOwn(coordRaw, 'units') && coordRaw.units !== 'meters') coordRep.fail('INVALID_VALUE', 'units', 'coordinates.units 必须为 "meters"。');
      if (hasOwn(coordRaw, 'up') && coordRaw.up !== 'y') coordRep.fail('INVALID_VALUE', 'up', 'coordinates.up 必须为 "y"。');
      if (hasOwn(coordRaw, 'handedness') && coordRaw.handedness !== 'right') coordRep.fail('INVALID_VALUE', 'handedness', 'coordinates.handedness 必须为 "right"。');
      if (coordRep.ok) coordinates = { units: 'meters', up: 'y', handedness: 'right' };
    }
  }

  const sceneIds = new IdRegistrar();
  const anchorIds = new IdRegistrar();
  const interactionIds = new IdRegistrar();
  const infoIds = new IdRegistrar();
  const dialogueIds = new IdRegistrar();
  const roadListIds = new IdRegistrar();
  const characterIds = new IdRegistrar();
  const fixtureSceneIds = new IdRegistrar();
  const fixtureAnchorIds = new IdRegistrar();

  const scenes: SceneRecord[] = [];
  if (hasOwn(raw, 'scenes')) {
    if (!Array.isArray(raw.scenes)) {
      root.fail('INVALID_TYPE', 'scenes', '字段 "scenes" 必须是数组。');
    } else {
      if (raw.scenes.length === 0) root.fail('INVALID_VALUE', 'scenes', '字段 "scenes" 至少需要包含一个场景。');
      for (let i = 0; i < raw.scenes.length; i += 1) {
        const scene = validateSceneRecord(raw.scenes[i], i, ctx, sceneIds, anchorIds);
        if (scene !== undefined) scenes.push(scene);
      }
    }
  }

  const interactions: InteractionDefinition[] = [];
  if (hasOwn(raw, 'interactions')) {
    if (!Array.isArray(raw.interactions)) {
      root.fail('INVALID_TYPE', 'interactions', '字段 "interactions" 必须是数组。');
    } else {
      for (let i = 0; i < raw.interactions.length; i += 1) {
        const interaction = validateInteraction(raw.interactions[i], i, ctx, interactionIds);
        if (interaction !== undefined) interactions.push(interaction);
      }
    }
  }

  const infos: InfoDefinition[] = [];
  if (hasOwn(raw, 'infos')) {
    if (!Array.isArray(raw.infos)) {
      root.fail('INVALID_TYPE', 'infos', '字段 "infos" 必须是数组。');
    } else {
      for (let i = 0; i < raw.infos.length; i += 1) {
        const info = validateInfo(raw.infos[i], i, ctx, infoIds);
        if (info !== undefined) infos.push(info);
      }
    }
  }

  const dialogues: DialogueDefinition[] = [];
  if (hasOwn(raw, 'dialogues')) {
    if (!Array.isArray(raw.dialogues)) {
      root.fail('INVALID_TYPE', 'dialogues', '字段 "dialogues" 必须是数组。');
    } else {
      for (let i = 0; i < raw.dialogues.length; i += 1) {
        const dialogue = validateDialogue(raw.dialogues[i], i, ctx, dialogueIds);
        if (dialogue !== undefined) dialogues.push(dialogue);
      }
    }
  }

  let fixtures: BlockoutFixtureSet | undefined;
  if (hasOwn(raw, 'fixtures')) {
    fixtures = validateFixtures(raw.fixtures, ctx, characterIds, fixtureSceneIds, fixtureAnchorIds);
  }

  const roadList: RoadListEntry[] = [];
  if (hasOwn(raw, 'roadList')) {
    if (!Array.isArray(raw.roadList)) {
      root.fail('INVALID_TYPE', 'roadList', '字段 "roadList" 必须是数组。');
    } else {
      for (let i = 0; i < raw.roadList.length; i += 1) {
        const entry = validateRoadListEntry(raw.roadList[i], i, ctx, roadListIds);
        if (entry !== undefined) roadList.push(entry);
      }
    }
  }

  if (ctx.errors.length > 0) return { ok: false, errors: ctx.errors };
  if (
    worldId === undefined ||
    contentVersion === undefined ||
    title === undefined ||
    entrySceneId === undefined ||
    entryAnchorId === undefined ||
    coordinates === undefined ||
    fixtures === undefined
  ) {
    ctx.add('INVALID_VALUE', '内容包缺少必需的根级字段。', { field: '<root>' });
    return { ok: false, errors: ctx.errors };
  }

  runSemanticChecks(ctx, {
    worldId,
    entrySceneId,
    entryAnchorId,
    scenes,
    interactions,
    infos,
    dialogues,
    roadList,
    fixtures,
  });
  if (ctx.errors.length > 0) return { ok: false, errors: ctx.errors };

  const candidate: WorldManifest = {
    schemaVersion: STAGE1_SCHEMA_VERSION,
    worldId,
    contentVersion,
    title,
    testOnly: true,
    entrySceneId,
    entryAnchorId,
    coordinates,
    scenes,
    interactions,
    infos,
    dialogues,
    roadList,
    fixtures,
  };
  const value = deepFreeze(structuredClone(candidate));
  return { ok: true, value };
}

/** Selector helper: find a runtime scene by ID. */
export function findScene(manifest: WorldManifest, sceneId: string): SceneRecord | undefined {
  return manifest.scenes.find((scene) => scene.id === sceneId);
}

/** Selector helper: find an anchor inside one runtime scene. */
export function findAnchor(manifest: WorldManifest, sceneId: string, anchorId: string): SceneAnchor | undefined {
  return findScene(manifest, sceneId)?.anchors.find((anchor) => anchor.id === anchorId);
}

/** Selector helper: find an info record by ID. */
export function findInfo(manifest: WorldManifest, infoId: string): InfoDefinition | undefined {
  return manifest.infos.find((info) => info.id === infoId);
}

/** Selector helper: find a dialogue record by ID. */
export function findDialogue(manifest: WorldManifest, dialogueId: string): DialogueDefinition | undefined {
  return manifest.dialogues.find((dialogue) => dialogue.id === dialogueId);
}

/** Selector helper: resolve a fixture character's display name. */
export function findCharacterName(manifest: WorldManifest, characterId: string): string | undefined {
  return manifest.fixtures.characters.find((character) => character.id === characterId)?.canonicalName;
}
