import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  ASSET_DATA_PATHS,
  BUSINESS_CODE_GRAMMAR,
  REPOSITORY_ROOT,
  loadCourtyardFiles,
  readJson,
} from './asset-data.mjs';

const CATEGORY_ORDER = ['窗', '门', '家具', '灯具', '匾联', '植物', '山石', '构件', '器物', '园圃'];
const CATEGORY_SLUG = {
  窗: 'window',
  门: 'door',
  家具: 'furniture',
  灯具: 'lamp',
  匾联: 'plaque',
  植物: 'plant',
  山石: 'rock',
  构件: 'structure',
  器物: 'utensil',
  园圃: 'plot',
};
const CATEGORY_INFO = [
  { prefix: '窗', name: '窗', description: 'Courtyard and building window opening types driven by the openings array.' },
  { prefix: '门', name: '门', description: 'Courtyard gates and building door opening types driven by the openings array.' },
  { prefix: '家具', name: '家具', description: 'Tables, stools, screens, and other furnishing types.' },
  { prefix: '灯具', name: '灯具', description: 'Reserved for lighting fixture types.' },
  { prefix: '匾联', name: '匾联', description: 'Reserved for plaques and couplets.' },
  { prefix: '植物', name: '植物', description: 'Trees, flowers, bamboo, and planted ground-cover types.' },
  { prefix: '山石', name: '山石', description: 'Rockery stones, outcrops, and hill mass types.' },
  { prefix: '构件', name: '构件', description: 'Garden structures and architectural fitting types such as bridges, trellises, and lattice screens.' },
  { prefix: '器物', name: '器物', description: 'Vats, vessels, utensils, and small courtyard objects.' },
  { prefix: '园圃', name: '园圃', description: 'Farm plots and poultry enclosures.' },
];

const ROCK_NAMES = new Set([
  '山石', '山坡', '山怀坡地', '翠嶂', '插天大山石', '大主山支脉', '东门外山坡', '背后山坡', '置石', '太湖石', '石笋',
]);
const PLOT_NAMES = new Set(['分畦菜田', '鸡鸭鹅栏']);
const STRUCTURE_NAMES = new Set([
  '藤架', '盆景架', '蔷薇架', '宝相花架', '石桥', '竹桥', '玉石牌坊', '槿篱', '竹牖',
]);
const FURNITURE_NAMES = new Set(['石桌石凳', '石凳', '青板石凳', '圆桌椅', '竹墩', '围屏', '香案']);
const UTENSIL_NAMES = new Set([
  '水缸', '鱼缸', '大水缸', '太平缸', '柴垛', '茶炉', '鼎炉', '铜鹤', '石磨', '石香炉', '石碣', '石狮(西)',
  '石狮(东)', '拴马桩', '水井', '泔水桶', '晾衣竿', '钓竿架', '鸡食槽', '酒幌竿', '辘轳架', '桔槔', '酒幌', '辘轳',
]);
const PLANT_NAMES = new Set([
  '垂柳', '柳', '松', '青松', '梨树', '梧桐', '竹丛', '碧桃', '桃树', '枣树', '石榴', '玉兰', '西府海棠', '桂树',
  '桂花', '红梅', '腊梅', '未命名乔木', '秋菊盆花', '芍药', '芭蕉', '香草', '异草藤萝', '梨花', '翠竹', '宝相',
  '杜若', '异草', '菊花', '藤萝', '青芷', '杏花', '柘', '桑', '榆', '槿', '菜花', '芦苇', '蔷薇',
]);

const PLANT_SUBCLASS = new Map([
  ...['松', '青松', '垂柳', '柳', '梨树', '梧桐', '竹丛', '碧桃', '桃树', '枣树', '石榴', '玉兰', '西府海棠', '桂树', '桂花', '红梅', '腊梅', '杏花', '桑', '榆', '槿', '柘', '未命名乔木'].map((name) => [name, '01']),
  ...['秋菊盆花', '芍药', '菊花', '宝相', '蔷薇', '梨花', '菜花', '香草'].map((name) => [name, '02']),
  ...['芭蕉', '异草藤萝', '异草', '藤萝', '杜若', '青芷', '芦苇', '翠竹'].map((name) => [name, '03']),
]);

const OPENING_CLASS = new Map([
  ...['槛窗', '后窗', '四面槅窗', '月洞窗 直径1.5', '碧纱支摘窗'].map((name) => [name, { category: '窗', classCode: '01' }]),
  ...['院门', '院门 双扇板门', '小门楼院门', '跨院门', '正门', '山门(常闭)'].map((name) => [name, { category: '门', classCode: '01', subclass: '01' }]),
  ...['小门', '后门', '后园门', '临水侧门', '通园内门', '东角门', '西角门'].map((name) => [name, { category: '门', classCode: '01', subclass: '02' }]),
  ...['过街门(东)', '过街门“穿云/度月”', '篱门'].map((name) => [name, { category: '门', classCode: '01', subclass: '03' }]),
  ...['隔扇门', '明间隔扇门 四扇', '槅扇门'].map((name) => [name, { category: '门', classCode: '02', subclass: '01' }]),
  ...['隔断门', '碧纱橱门'].map((name) => [name, { category: '门', classCode: '02', subclass: '02' }]),
  ...['板门', '下房单扇门', '单扇门', '退步单扇门', '禅堂门'].map((name) => [name, { category: '门', classCode: '02', subclass: '03' }]),
]);
const WINDOW_SUBCLASS = new Map([
  ['槛窗', '01'],
  ['后窗', '02'],
  ['四面槅窗', '03'],
  ['月洞窗 直径1.5', '04'],
  ['碧纱支摘窗', '05'],
]);

const TRADITIONAL_TO_SIMPLIFIED = new Map([
  ['紅梅', '红梅'],
  ['寶相', '宝相'],
  ['薔薇', '蔷薇'],
  ['蘆葦', '芦苇'],
  ['槿籬', '槿篱'],
  ['異草', '异草'],
  ['藤蘿', '藤萝'],
  ['轆轤', '辘轳'],
  ['竹橋', '竹桥'],
  ['石橋', '石桥'],
]);

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function classifyObject(name) {
  if (ROCK_NAMES.has(name)) return { category: '山石', classCode: '01', subclass: ['置石', '太湖石', '石笋'].includes(name) ? '01' : '02' };
  if (PLOT_NAMES.has(name)) return { category: '园圃', classCode: '01', subclass: '01' };
  if (STRUCTURE_NAMES.has(name)) {
    return {
      category: '构件',
      classCode: '01',
      subclass: ['石桥', '竹桥', '玉石牌坊'].includes(name) ? '02' : '01',
    };
  }
  if (FURNITURE_NAMES.has(name)) {
    return { category: '家具', classCode: '01', subclass: ['围屏', '香案'].includes(name) ? '02' : '01' };
  }
  if (UTENSIL_NAMES.has(name)) {
    return {
      category: '器物',
      classCode: '01',
      subclass: ['水缸', '鱼缸', '大水缸', '太平缸', '水井', '泔水桶'].includes(name) ? '01' : '02',
    };
  }
  if (PLANT_NAMES.has(name)) {
    const subclass = PLANT_SUBCLASS.get(name);
    if (!subclass) throw new Error(`plant "${name}" has no subclass`);
    return { category: '植物', classCode: '01', subclass };
  }
  throw new Error(`object "${name}" has no category classification`);
}

function classifyOpening(name) {
  const info = OPENING_CLASS.get(name);
  if (!info) throw new Error(`opening "${name}" has no classification`);
  if (info.category === '窗') {
    const subclass = WINDOW_SUBCLASS.get(name);
    if (!subclass) throw new Error(`window "${name}" has no subclass`);
    return { category: '窗', classCode: '01', subclass };
  }
  return info;
}

function pushUnique(list, value) {
  if (!list.includes(value)) list.push(value);
}

function referenceFor(fileName, field, index) {
  return `docs/garden-plan/v0.5/园_定稿包/院落/${fileName}#/${field}/${index}`;
}

function collectDataTypes(root) {
  const courtyards = loadCourtyardFiles(root);
  const openings = new Map();
  const objects = new Map();
  const ensureObject = (name) => {
    if (!objects.has(name)) {
      objects.set(name, {
        name,
        classification: classifyObject(name),
        radii: [],
        heights: [],
        widths: [],
        depths: [],
        geometryRefs: [],
        fields: new Set(),
      });
    }
    return objects.get(name);
  };

  for (const [, { fileName, data }] of courtyards.entries()) {
    for (const [index, opening] of (data.openings ?? []).entries()) {
      const width = round(opening.w);
      const height = round(opening.h);
      const key = `${opening.name}|${width}x${height}`;
      if (!openings.has(key)) {
        const classification = classifyOpening(opening.name);
        openings.set(key, {
          key,
          name: opening.name,
          width,
          height,
          classification,
          files: new Set(),
          count: 0,
          firstFile: fileName,
          firstIndex: index,
        });
      }
      const entry = openings.get(key);
      entry.files.add(fileName);
      entry.count += 1;
    }
    for (const [index, item] of (data.furniture ?? []).entries()) {
      const object = ensureObject(item.name);
      object.radii.push(item.r);
      object.geometryRefs.push(referenceFor(fileName, 'furniture', index));
      object.fields.add('furniture');
    }
    for (const [index, item] of (data.trees ?? []).entries()) {
      const name = item[0] || '未命名乔木';
      const object = ensureObject(name);
      object.radii.push(item[3]);
      object.geometryRefs.push(referenceFor(fileName, 'trees', index));
      object.fields.add('trees');
    }
    for (const [index, item] of (data.rocks ?? []).entries()) {
      const object = ensureObject(item.name);
      object.heights.push(item.h);
      object.geometryRefs.push(referenceFor(fileName, 'rocks', index));
      object.fields.add('rocks');
    }
    for (const [index, item] of (data.plant_areas ?? []).entries()) {
      const object = ensureObject(item.name);
      const [x0, y0, x1, y1] = item.rect;
      object.widths.push(Math.abs(x1 - x0));
      object.depths.push(Math.abs(y1 - y0));
      object.geometryRefs.push(referenceFor(fileName, 'plant_areas', index));
      object.fields.add('plant_areas');
    }
    if (Array.isArray(data.bamboo) && data.bamboo.length > 0) {
      const object = ensureObject('竹丛');
      object.geometryRefs.push(referenceFor(fileName, 'bamboo', 0));
      object.fields.add('bamboo');
    }
  }
  return { openings, objects };
}

function collectCandidates(root) {
  const candidates = readJson(root, ASSET_DATA_PATHS.candidates);
  const byName = new Map();
  for (const entry of candidates.entries) {
    const name = TRADITIONAL_TO_SIMPLIFIED.get(entry.name) ?? entry.name;
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push({ ...entry, name });
  }
  return byName;
}

function buildDescriptors(root) {
  const { openings, objects } = collectDataTypes(root);
  const candidates = collectCandidates(root);
  const descriptors = [];

  for (const opening of openings.values()) {
    const category = opening.classification.category;
    descriptors.push({
      key: `opening:${opening.key}`,
      serialKey: opening.name,
      name: opening.name,
      category,
      classCode: opening.classification.classCode,
      subclass: opening.classification.subclass,
      sortName: opening.name,
      sizeW: opening.width,
      sizeH: opening.height,
      kind: 'opening',
      opening,
    });
  }

  for (const [name, entries] of candidates.entries()) {
    if (!objects.has(name)) {
      objects.set(name, {
        name,
        classification: classifyObject(name),
        radii: [],
        heights: [],
        widths: [],
        depths: [],
        geometryRefs: [],
        fields: new Set(),
        candidateEntries: entries,
      });
    } else {
      objects.get(name).candidateEntries = entries;
    }
  }

  for (const object of objects.values()) {
    const { category, classCode, subclass } = object.classification;
    const candidateEntries = object.candidateEntries ?? [];
    const textRefs = [];
    const inferredRefs = [];
    const reasoning = [];
    for (const entry of candidateEntries) {
      if (entry.kind === 'text') {
        for (const ref of entry.sourceRefs) {
          if (!textRefs.some((item) => JSON.stringify(item) === JSON.stringify(ref))) textRefs.push(ref);
        }
      } else if (entry.kind === 'inferred') {
        if (entry.reasoning) pushUnique(reasoning, entry.reasoning);
        for (const ref of entry.sourceRefs ?? []) {
          if (!inferredRefs.some((item) => JSON.stringify(item) === JSON.stringify(ref))) inferredRefs.push(ref);
        }
      }
    }
    let basis;
    if (textRefs.length > 0) {
      basis = { kind: 'text', sourceRefs: textRefs };
    } else if (candidateEntries.length > 0) {
      basis = {
        kind: 'inferred',
        reasoning: reasoning.join(' ') || 'Related to the courtyard description in the imported corpus.',
        sourceRefs: inferredRefs,
      };
      if (basis.sourceRefs.length === 0) delete basis.sourceRefs;
    } else {
      const fields = [...object.fields].sort().join(', ');
      basis = {
        kind: 'fill',
        reference: object.geometryRefs[0],
        reason: `Derived from v0.5 courtyard data ${fields} entries; no textual collation attached.`,
      };
    }
    const nominalSize = {};
    if (object.radii.length > 0) nominalSize.radius = round(Math.max(...object.radii));
    if (object.heights.length > 0) nominalSize.height = round(Math.max(...object.heights));
    if (object.widths.length > 0) nominalSize.width = round(Math.max(...object.widths));
    if (object.depths.length > 0) nominalSize.depth = round(Math.max(...object.depths));
    if (Object.keys(nominalSize).length === 0) {
      nominalSize.note = 'Derived from textual collation; nominal size not fixed.';
    }
    descriptors.push({
      key: `object:${object.name}`,
      serialKey: object.name,
      name: object.name,
      category,
      classCode,
      subclass,
      sortName: `${object.name}|`,
      kind: 'object',
      basis,
      nominalSize,
    });
  }

  for (const descriptor of descriptors) {
    const categoryIndex = CATEGORY_ORDER.indexOf(descriptor.category);
    descriptor.sortTuple = [
      categoryIndex,
      descriptor.classCode,
      descriptor.subclass,
      descriptor.serialKey,
      descriptor.kind === 'opening' ? descriptor.sizeW : 0,
      descriptor.kind === 'opening' ? descriptor.sizeH : 0,
    ];
  }
  descriptors.sort((left, right) => {
    for (let index = 0; index < left.sortTuple.length; index += 1) {
      const a = left.sortTuple[index];
      const b = right.sortTuple[index];
      if (a < b) return -1;
      if (a > b) return 1;
    }
    return 0;
  });
  return descriptors;
}

function maxIdNumber(entries, slug) {
  let max = 0;
  const pattern = new RegExp(`^asset-${slug}-(\\d+)$`);
  for (const entry of entries) {
    const match = entry.assetId?.match(pattern);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return max;
}

export function buildCatalog({ root = REPOSITORY_ROOT } = {}) {
  const registryPath = path.join(root, ASSET_DATA_PATHS.registry);
  const existing = fs.existsSync(registryPath)
    ? JSON.parse(fs.readFileSync(registryPath, 'utf8')).entries ?? []
    : [];
  const existingByKey = new Map(existing.map((entry) => [entry.key, entry]));
  const descriptors = buildDescriptors(root);

  const groupSerial = new Map();
  const serialUses = new Map();
  for (const entry of existing) {
    if (!entry.key) continue;
    const match = entry.code.match(/^(.*?)(\d{2})-(\d{2})-(\d{2})([a-z])$/u);
    if (!match) continue;
    const prefix = entry.key.startsWith('opening:') ? entry.name : entry.name;
    const groupKey = `${entry.category}|${match[2]}|${match[3]}|${prefix}`;
    const serial = Number(match[4]);
    if (!groupSerial.has(groupKey) || groupSerial.get(groupKey) < serial) groupSerial.set(groupKey, serial);
    const variantsKey = `${groupKey}|${serial}`;
    if (!serialUses.has(variantsKey)) serialUses.set(variantsKey, new Set());
    serialUses.get(variantsKey).add(match[5]);
  }
  const groupMaxSerial = new Map();
  for (const [groupKey, serial] of groupSerial.entries()) {
    const group = groupKey.split('|').slice(0, 3).join('|');
    if (!groupMaxSerial.has(group) || groupMaxSerial.get(group) < serial) groupMaxSerial.set(group, serial);
  }

  const idCounters = new Map();
  for (const category of CATEGORY_ORDER) {
    idCounters.set(category, maxIdNumber(existing, CATEGORY_SLUG[category]));
  }

  const nextVariant = (used) => {
    for (let code = 97; code <= 122; code += 1) {
      const letter = String.fromCharCode(code);
      if (!used.has(letter)) return letter;
    }
    throw new Error('business code variants exhausted');
  };

  const types = [];
  const entries = [];
  for (const descriptor of descriptors) {
    const existingEntry = existingByKey.get(descriptor.key);
    let code;
    let assetId;
    if (existingEntry) {
      code = existingEntry.code;
      assetId = existingEntry.assetId;
    } else {
      const prefix = descriptor.category;
      const serialGroup = `${prefix}|${descriptor.classCode}|${descriptor.subclass}|${descriptor.kind === 'opening' ? descriptor.name : descriptor.serialKey}`;
      const group = `${prefix}|${descriptor.classCode}|${descriptor.subclass}`;
      let serial = groupSerial.get(serialGroup);
      if (descriptor.kind === 'object') {
        if (!serial) {
          serial = (groupMaxSerial.get(group) ?? 0) + 1;
          groupMaxSerial.set(group, serial);
        }
        code = `${prefix}${descriptor.classCode}-${descriptor.subclass}-${String(serial).padStart(2, '0')}a`;
        groupSerial.set(serialGroup, serial);
      } else {
        if (!serial) {
          serial = (groupMaxSerial.get(group) ?? 0) + 1;
          groupMaxSerial.set(group, serial);
          groupSerial.set(serialGroup, serial);
        }
        const usedKey = `${serialGroup}|${serial}`;
        const used = serialUses.get(usedKey) ?? new Set();
        const letter = nextVariant(used);
        used.add(letter);
        serialUses.set(usedKey, used);
        code = `${prefix}${descriptor.classCode}-${descriptor.subclass}-${String(serial).padStart(2, '0')}${letter}`;
      }
      if (entries.some((entry) => entry.code === code)) throw new Error(`duplicate generated code ${code}`);
      const slug = CATEGORY_SLUG[prefix];
      const next = idCounters.get(prefix) + 1;
      idCounters.set(prefix, next);
      assetId = `asset-${slug}-${String(next).padStart(3, '0')}`;
    }

    const type = {
      id: assetId,
      code,
      category: descriptor.category,
      name: descriptor.name,
      nominalSize: descriptor.nominalSize,
      basis: descriptor.basis,
      models: [],
      status: 'proposed',
    };
    if (descriptor.kind === 'opening') {
      type.fit = {
        openingNames: [descriptor.name],
        width: descriptor.opening.width,
        height: descriptor.opening.height,
        tolerance: 0.05,
      };
      type.basis = {
        kind: 'fill',
        reference: referenceFor(descriptor.opening.firstFile, 'openings', descriptor.opening.firstIndex),
        reason: `Opening type derived from the opening name and size in the v0.5 courtyard data (${[...descriptor.opening.files].sort().join(', ')} openings arrays); the opening position comes from the courtyard openings array through this fit rule.`,
      };
      type.nominalSize = { width: descriptor.opening.width, height: descriptor.opening.height };
    }
    types.push(type);
    const registryEntry = {
      key: descriptor.key,
      code,
      assetId,
      category: descriptor.category,
      name: descriptor.name,
    };
    if (descriptor.kind === 'opening') {
      registryEntry.note = `${descriptor.opening.width}m x ${descriptor.opening.height}m opening variant (${descriptor.opening.count} courtyard instance(s))`;
    }
    entries.push(registryEntry);
  }

  const catalog = { schemaVersion: 1, types };
  const registry = {
    schemaVersion: 1,
    grammar: BUSINESS_CODE_GRAMMAR,
    categories: CATEGORY_INFO,
    entries,
  };
  return { catalog, registry };
}

export function writeCatalog({ root = REPOSITORY_ROOT } = {}) {
  const { catalog, registry } = buildCatalog({ root });
  const catalogPath = path.join(root, ASSET_DATA_PATHS.catalog);
  const registryPath = path.join(root, ASSET_DATA_PATHS.registry);
  fs.mkdirSync(path.dirname(catalogPath), { recursive: true });
  fs.writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
  fs.writeFileSync(registryPath, `${JSON.stringify(registry, null, 2)}\n`, 'utf8');
  return { catalog, registry };
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  const { catalog, registry } = writeCatalog();
  console.log(
    `Built asset catalog with ${catalog.types.length} type(s) and code registry with ${registry.entries.length} entry/entries across ${registry.categories.length} categories.`,
  );
}

export { CATEGORY_ORDER, CATEGORY_SLUG };
