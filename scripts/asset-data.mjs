import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPOSITORY_ROOT = fileURLToPath(new URL('../', import.meta.url));
export const BUSINESS_CODE_PREFIXES = ['家具', '灯具', '匾联', '植物', '山石', '构件', '器物', '园圃', '窗', '门'];
export const BUSINESS_CODE_PATTERN =
  /^(?:家具|灯具|匾联|植物|山石|构件|器物|园圃|窗|门)[0-9]{2}-[0-9]{2}-[0-9]{2}[a-z]$/u;
export const BUSINESS_CODE_GRAMMAR = '^(?:家具|灯具|匾联|植物|山石|构件|器物|园圃|窗|门)[0-9]{2}-[0-9]{2}-[0-9]{2}[a-z]$';
export function codePrefix(code) {
  if (typeof code !== 'string') return undefined;
  return BUSINESS_CODE_PREFIXES.find((prefix) => code.startsWith(prefix));
}
export const ASSET_ID_PATTERN = /^asset-[a-z0-9]+(?:-[a-z0-9]+)*$/u;
export const PLACEMENT_ID_PATTERN = /^placement-[a-z0-9]+(?:-[a-z0-9]+)*$/u;
export const EVIDENCE_KINDS = ['text', 'inferred', 'fill'];
export const STATUSES = ['proposed', 'blockout', 'in_review', 'production', 'retired'];
export const MAX_LOD_SWITCH_DISTANCE = 80;
export const GARDEN_SCENE_ID = 'garden';
export const PLACEMENT_FRAMES = ['courtyard-local', 'garden'];

export const SCHEMA_PATHS = {
  catalog: 'data/schema/asset-catalog.schema.json',
  placement: 'data/schema/placement-list.schema.json',
};

export const ASSET_DATA_PATHS = {
  catalog: 'data/assets/catalog.json',
  registry: 'data/assets/code-registry.json',
  candidates: 'data/assets/collation/candidates.json',
  collationReport: 'data/assets/collation-report.json',
  placementCoverage: 'data/assets/placement-coverage-report.json',
  placementsDirectory: 'data/assets/placements',
  masterPlan: 'docs/garden-plan/v0.5/园_定稿包/总平面/总平面_数据.json',
  courtyardsDirectory: 'docs/garden-plan/v0.5/园_定稿包/院落',
  corpusDirectory: 'data/literature/hongloumeng',
};

export function readJson(root, relativePath) {
  return JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));
}

function typeOf(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (Number.isInteger(value)) return 'integer';
  return typeof value;
}

function matchesType(value, expected) {
  const actual = typeOf(value);
  if (expected === 'number') return actual === 'number' || actual === 'integer';
  return actual === expected;
}

function deepEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function resolveRef(rootSchema, ref) {
  if (!ref.startsWith('#/')) throw new Error(`unsupported $ref: ${ref}`);
  let current = rootSchema;
  for (const segment of ref.slice(2).split('/')) {
    const key = segment.replace(/~1/gu, '/').replace(/~0/gu, '~');
    current = current?.[key];
  }
  if (!current) throw new Error(`unresolved $ref: ${ref}`);
  return current;
}

/**
 * Validate a value against the JSON Schema 2020-12 subset used by the
 * repository asset schemas. Returns a list of human-readable error strings.
 */
export function validateSchema(schema, value, rootSchema = schema, pointer = '', errors = []) {
  if (schema === true) return errors;
  if (schema === false) {
    errors.push(`${pointer || '/'} is not allowed`);
    return errors;
  }
  if (schema.$ref) {
    const target = resolveRef(rootSchema, schema.$ref);
    validateSchema(target, value, rootSchema, pointer, errors);
    return errors;
  }
  if (schema.type !== undefined) {
    const expected = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!expected.some((type) => matchesType(value, type))) {
      errors.push(`${pointer || '/'} must be of type ${expected.join(' or ')}`);
      return errors;
    }
  }
  if (schema.const !== undefined && !deepEqual(value, schema.const)) {
    errors.push(`${pointer || '/'} must equal ${JSON.stringify(schema.const)}`);
  }
  if (schema.enum !== undefined && !schema.enum.some((item) => deepEqual(value, item))) {
    errors.push(`${pointer || '/'} must be one of ${JSON.stringify(schema.enum)}`);
  }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && [...value].length < schema.minLength) {
      errors.push(`${pointer || '/'} must be at least ${schema.minLength} character(s)`);
    }
    if (schema.maxLength !== undefined && [...value].length > schema.maxLength) {
      errors.push(`${pointer || '/'} must be at most ${schema.maxLength} character(s)`);
    }
    if (schema.pattern !== undefined && !new RegExp(schema.pattern, 'u').test(value)) {
      errors.push(`${pointer || '/'} must match pattern ${schema.pattern}`);
    }
  }
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) {
      errors.push(`${pointer || '/'} must be >= ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      errors.push(`${pointer || '/'} must be <= ${schema.maximum}`);
    }
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) {
      errors.push(`${pointer || '/'} must be > ${schema.exclusiveMinimum}`);
    }
    if (schema.exclusiveMaximum !== undefined && value >= schema.exclusiveMaximum) {
      errors.push(`${pointer || '/'} must be < ${schema.exclusiveMaximum}`);
    }
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push(`${pointer || '/'} must have at least ${schema.minItems} item(s)`);
    }
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      errors.push(`${pointer || '/'} must have at most ${schema.maxItems} item(s)`);
    }
    if (schema.items !== undefined) {
      value.forEach((item, index) => {
        validateSchema(schema.items, item, rootSchema, `${pointer}/${index}`, errors);
      });
    }
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const keys = Object.keys(value);
    if (schema.minProperties !== undefined && keys.length < schema.minProperties) {
      errors.push(`${pointer || '/'} must have at least ${schema.minProperties} property`);
    }
    if (schema.maxProperties !== undefined && keys.length > schema.maxProperties) {
      errors.push(`${pointer || '/'} must have at most ${schema.maxProperties} properties`);
    }
    for (const required of schema.required ?? []) {
      if (!(required in value)) errors.push(`${pointer || '/'} is missing required property ${required}`);
    }
    for (const key of keys) {
      if (schema.properties && key in schema.properties) {
        validateSchema(schema.properties[key], value[key], rootSchema, `${pointer}/${key}`, errors);
      } else if (schema.additionalProperties === false) {
        errors.push(`${pointer || '/'} has unexpected property ${key}`);
      } else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
        validateSchema(schema.additionalProperties, value[key], rootSchema, `${pointer}/${key}`, errors);
      }
    }
  }
  for (const subschema of schema.allOf ?? []) {
    validateSchema(subschema, value, rootSchema, pointer, errors);
  }
  if (schema.anyOf) {
    const passed = schema.anyOf.some((subschema) => {
      const probe = [];
      validateSchema(subschema, value, rootSchema, pointer, probe);
      return probe.length === 0;
    });
    if (!passed) errors.push(`${pointer || '/'} must match at least one anyOf branch`);
  }
  if (schema.oneOf) {
    const results = schema.oneOf.map((subschema) => {
      const probe = [];
      validateSchema(subschema, value, rootSchema, pointer, probe);
      return probe;
    });
    const passing = results.filter((probe) => probe.length === 0).length;
    if (passing !== 1) {
      errors.push(`${pointer || '/'} must match exactly one oneOf branch (matched ${passing})`);
    }
  }
  return errors;
}

export function loadSchemas(root = REPOSITORY_ROOT) {
  return {
    catalog: readJson(root, SCHEMA_PATHS.catalog),
    placement: readJson(root, SCHEMA_PATHS.placement),
  };
}

export function loadCorpus(root = REPOSITORY_ROOT) {
  const directory = path.join(root, ASSET_DATA_PATHS.corpusDirectory);
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8'));
  const chapters = new Map();
  for (const descriptor of manifest.chapters) {
    const chapter = JSON.parse(fs.readFileSync(path.join(directory, descriptor.path), 'utf8'));
    chapters.set(chapter.id, chapter);
  }
  return { manifest, chapters };
}

export function loadMasterPlan(root = REPOSITORY_ROOT) {
  return readJson(root, ASSET_DATA_PATHS.masterPlan);
}

export function loadCourtyardFiles(root = REPOSITORY_ROOT) {
  const directory = path.join(root, ASSET_DATA_PATHS.courtyardsDirectory);
  const files = fs
    .readdirSync(directory)
    .filter((name) => /^Y\d+_.+_数据\.json$/u.test(name))
    .sort();
  const byYard = new Map();
  for (const fileName of files) {
    const yard = fileName.slice(0, fileName.indexOf('_'));
    const data = JSON.parse(fs.readFileSync(path.join(directory, fileName), 'utf8'));
    byYard.set(yard, { fileName, data });
  }
  return byYard;
}

function isInsideRoot(root, target) {
  const relative = path.relative(root, target);
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

/**
 * Validate a fill reference. Two documented forms are accepted:
 * - repository path, optionally followed by a JSON pointer (#/json/pointer);
 * - bracketed bibliographic citation such as 《長物志》.
 */
export function validateFillReference(reference, root = REPOSITORY_ROOT, pointer = '/basis') {
  const errors = [];
  if (typeof reference !== 'string' || !reference.trim()) {
    return [`${pointer}.reference is required for fill evidence`];
  }
  const value = reference.trim();
  if (/^《[^《》]+》$/u.test(value)) return errors;
  const hashIndex = value.indexOf('#');
  const filePart = hashIndex === -1 ? value : value.slice(0, hashIndex);
  const pointerPart = hashIndex === -1 ? null : value.slice(hashIndex + 1);
  const looksLikePath = filePart.includes('/') || /\.(?:json|md)$/u.test(filePart);
  if (!looksLikePath) {
    errors.push(
      `${pointer}.reference must be a workspace-relative path (optionally with #/json/pointer) or a bracketed bibliographic citation such as 《長物志》`,
    );
    return errors;
  }
  if (pointerPart !== null && (!pointerPart.startsWith('/') || !filePart.toLowerCase().endsWith('.json'))) {
    errors.push(`${pointer}.reference pointer form must be a .json path followed by #/json/pointer`);
    return errors;
  }
  const target = path.resolve(root, filePart);
  if (!isInsideRoot(root, target)) {
    errors.push(`${pointer}.reference path ${filePart} must stay inside the repository`);
    return errors;
  }
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    errors.push(`${pointer}.reference path ${filePart} does not exist`);
    return errors;
  }
  if (pointerPart !== null) {
    let document;
    try {
      document = JSON.parse(fs.readFileSync(target, 'utf8'));
    } catch {
      errors.push(`${pointer}.reference file ${filePart} is not valid JSON`);
      return errors;
    }
    let current = document;
    for (const rawToken of pointerPart.slice(1).split('/')) {
      const token = rawToken.replace(/~1/gu, '/').replace(/~0/gu, '~');
      if (current === null || typeof current !== 'object') {
        errors.push(`${pointer}.reference pointer ${value} does not resolve`);
        return errors;
      }
      if (Array.isArray(current)) {
        if (!/^(?:0|[1-9][0-9]*)$/u.test(token) || Number(token) >= current.length) {
          errors.push(`${pointer}.reference pointer ${value} does not resolve`);
          return errors;
        }
        current = current[Number(token)];
      } else {
        if (!Object.prototype.hasOwnProperty.call(current, token)) {
          errors.push(`${pointer}.reference pointer ${value} does not resolve`);
          return errors;
        }
        current = current[token];
      }
    }
  }
  return errors;
}

export function validateSourceRef(ref, corpus, options = {}) {
  const { pointer = '', requirePointer = false } = options;
  const errors = [];
  if (!ref || typeof ref !== 'object') return [`${pointer} must be a SourceRef object`];
  const chapter = corpus.chapters.get(ref.chapterId);
  if (!chapter) {
    errors.push(`${pointer}.chapterId ${ref.chapterId} does not exist in the corpus`);
    return errors;
  }
  if (ref.sourceId !== chapter.sourceId) {
    errors.push(`${pointer}.sourceId ${ref.sourceId} does not match ${chapter.sourceId}`);
  }
  const hasStart = Number.isInteger(ref.paragraphStart);
  const hasEnd = Number.isInteger(ref.paragraphEnd);
  if (requirePointer && !hasStart) {
    errors.push(`${pointer}.paragraphStart is required for evidence pointers`);
  }
  if (hasStart && (ref.paragraphStart < 1 || ref.paragraphStart > chapter.paragraphs.length)) {
    errors.push(`${pointer}.paragraphStart ${ref.paragraphStart} is outside chapter ${ref.chapterId}`);
  }
  if (hasEnd && (ref.paragraphEnd < 1 || ref.paragraphEnd > chapter.paragraphs.length)) {
    errors.push(`${pointer}.paragraphEnd ${ref.paragraphEnd} is outside chapter ${ref.chapterId}`);
  }
  if (hasStart && hasEnd && ref.paragraphEnd < ref.paragraphStart) {
    errors.push(`${pointer}.paragraphEnd must not precede paragraphStart`);
  }
  if (requirePointer && ref.quote === undefined) {
    errors.push(`${pointer}.quote is required for evidence pointers`);
  }
  if (ref.quote !== undefined) {
    if (!hasStart) {
      errors.push(`${pointer}.quote requires paragraphStart to locate the cited paragraph`);
    } else if (typeof ref.quote !== 'string' || !ref.quote.length) {
      errors.push(`${pointer}.quote must be a non-empty string`);
    } else if (hasStart && ref.paragraphStart >= 1 && ref.paragraphStart <= chapter.paragraphs.length) {
      const safeEnd =
        hasEnd && ref.paragraphEnd >= ref.paragraphStart && ref.paragraphEnd <= chapter.paragraphs.length
          ? ref.paragraphEnd
          : ref.paragraphStart;
      const text = chapter.paragraphs.slice(ref.paragraphStart - 1, safeEnd).join('\n\n');
      if (!text.includes(ref.quote)) {
        errors.push(`${pointer}.quote was not found in ${ref.chapterId} paragraph(s) ${ref.paragraphStart}-${safeEnd}`);
      }
    }
  }
  return errors;
}

export function validateEvidence(evidence, corpus, pointer = '/basis', options = {}) {
  const { root = REPOSITORY_ROOT } = options;
  const errors = [];
  if (!evidence || typeof evidence !== 'object') return [`${pointer} must be an evidence object`];
  if (!EVIDENCE_KINDS.includes(evidence.kind)) {
    return [`${pointer}.kind must be one of ${EVIDENCE_KINDS.join(', ')}`];
  }
  const refs = evidence.sourceRefs;
  if (evidence.kind === 'text') {
    if (!Array.isArray(refs) || refs.length === 0) {
      errors.push(`${pointer}.sourceRefs is required for text evidence`);
    }
  }
  if (evidence.kind === 'fill') {
    errors.push(...validateFillReference(evidence.reference, root, pointer));
    if (typeof evidence.reason !== 'string' || !evidence.reason.trim()) {
      errors.push(`${pointer}.reason is required for fill evidence`);
    }
    if (Array.isArray(refs) && refs.length > 0) {
      errors.push(`${pointer}.sourceRefs must not be attached to fill evidence`);
    }
  }
  if (evidence.kind === 'inferred') {
    if (typeof evidence.reasoning !== 'string' || !evidence.reasoning.trim()) {
      errors.push(`${pointer}.reasoning is required for inferred evidence`);
    }
  }
  if (Array.isArray(refs)) {
    if (refs.length === 0 && evidence.kind === 'text') {
      // already reported above
    } else if (refs.length === 0) {
      errors.push(`${pointer}.sourceRefs must not be empty when present`);
    }
    refs.forEach((ref, index) => {
      errors.push(
        ...validateSourceRef(ref, corpus, {
          pointer: `${pointer}.sourceRefs/${index}`,
          requirePointer: true,
        }),
      );
    });
  }
  if (evidence.kind === 'text' && (!Array.isArray(refs) || refs.length === 0)) {
    // keep the specific message above
  }
  return errors;
}

export function validateRegistry(registry, options = {}) {
  const { catalog } = options;
  const errors = [];
  if (!registry || typeof registry !== 'object' || Array.isArray(registry)) {
    return ['code registry must be a JSON object'];
  }
  if (registry.schemaVersion !== 1) errors.push('code registry schemaVersion must be 1');
  if (!Array.isArray(registry.categories) || registry.categories.length === 0) {
    errors.push('code registry must list categories');
  }
  if (!Array.isArray(registry.entries)) {
    errors.push('code registry entries must be an array');
    return errors;
  }
  const prefixes = new Set();
  for (const [index, category] of (registry.categories ?? []).entries()) {
    if (!category || typeof category !== 'object') {
      errors.push(`/categories/${index} must be an object`);
      continue;
    }
    if (typeof category.prefix !== 'string' || !category.prefix.trim()) {
      errors.push(`/categories/${index}.prefix is required`);
      continue;
    }
    if (prefixes.has(category.prefix)) errors.push(`/categories/${index}.prefix duplicates ${category.prefix}`);
    prefixes.add(category.prefix);
    if (typeof category.name !== 'string' || !category.name.trim()) {
      errors.push(`/categories/${index}.name is required`);
    }
    if (typeof category.description !== 'string' || !category.description.trim()) {
      errors.push(`/categories/${index}.description is required`);
    }
  }
  const codes = new Map();
  const assetIds = new Map();
  const keys = new Set();
  for (const [index, entry] of registry.entries.entries()) {
    const prefix = `/entries/${index}`;
    if (!entry || typeof entry !== 'object') {
      errors.push(`${prefix} must be an object`);
      continue;
    }
    for (const field of ['key', 'code', 'assetId', 'category', 'name']) {
      if (typeof entry[field] !== 'string' || !entry[field].trim()) {
        errors.push(`${prefix}.${field} is required`);
      }
    }
    if (typeof entry.key === 'string' && entry.key.trim()) {
      if (keys.has(entry.key)) errors.push(`${prefix}.key duplicates ${entry.key}`);
      keys.add(entry.key);
    }
    if (typeof entry.code === 'string') {
      if (!BUSINESS_CODE_PATTERN.test(entry.code)) errors.push(`${prefix}.code ${entry.code} does not match the business code grammar`);
      if (codes.has(entry.code)) errors.push(`${prefix}.code duplicates ${entry.code}`);
      codes.set(entry.code, entry.assetId);
      const codeCategory = codePrefix(entry.code);
      if (!codeCategory) {
        errors.push(`${prefix}.code ${entry.code} has no registered category prefix`);
      } else {
        if (entry.category && entry.category !== codeCategory) {
          errors.push(`${prefix}.category must match code prefix ${codeCategory}`);
        }
        if (!prefixes.has(codeCategory)) {
          errors.push(`${prefix}.code uses unregistered category prefix ${codeCategory}`);
        }
      }
    }
    if (typeof entry.assetId === 'string') {
      if (!ASSET_ID_PATTERN.test(entry.assetId)) errors.push(`${prefix}.assetId ${entry.assetId} is not a valid asset ID`);
      if (assetIds.has(entry.assetId)) errors.push(`${prefix}.assetId duplicates ${entry.assetId}`);
      assetIds.set(entry.assetId, entry.code);
    }
  }
  if (catalog) {
    const typesById = new Map((catalog.types ?? []).map((type) => [type.id, type]));
    for (const [index, entry] of registry.entries.entries()) {
      if (!entry || typeof entry.assetId !== 'string') continue;
      const type = typesById.get(entry.assetId);
      if (!type) {
        errors.push(`/entries/${index}.assetId ${entry.assetId} does not exist in the asset catalog`);
        continue;
      }
      if (type.code !== entry.code) errors.push(`/entries/${index}.code ${entry.code} does not match catalog code ${type.code}`);
      if (type.name !== entry.name) errors.push(`/entries/${index}.name ${entry.name} does not match catalog name ${type.name}`);
      if (type.category !== entry.category) {
        errors.push(`/entries/${index}.category ${entry.category} does not match catalog category ${type.category}`);
      }
    }
    for (const type of catalog.types ?? []) {
      if (!assetIds.has(type.id)) errors.push(`catalog type ${type.id} is missing a registry entry`);
    }
  }
  return errors;
}

export function validateCatalog(catalog, options = {}) {
  const { schemas = loadSchemas(options.root), registry, corpus, root = REPOSITORY_ROOT } = options;
  const errors = validateSchema(schemas.catalog, catalog);
  if (!Array.isArray(catalog?.types)) return errors;
  const ids = new Set();
  const codes = new Set();
  for (const [index, type] of catalog.types.entries()) {
    if (typeof type?.id === 'string') {
      if (!ASSET_ID_PATTERN.test(type.id)) errors.push(`/types/${index}.id ${type.id} is not a valid asset ID`);
      if (ids.has(type.id)) errors.push(`/types/${index}.id duplicates ${type.id}`);
      ids.add(type.id);
    }
    if (typeof type?.code === 'string') {
      if (!BUSINESS_CODE_PATTERN.test(type.code)) errors.push(`/types/${index}.code ${type.code} does not match the business code grammar`);
      if (codes.has(type.code)) errors.push(`/types/${index}.code duplicates ${type.code}`);
      codes.add(type.code);
    }
    if (type?.category && typeof type?.code === 'string') {
      const prefix = codePrefix(type.code);
      if (prefix && type.category !== prefix) {
        errors.push(`/types/${index}.category ${type.category} must match code prefix ${prefix}`);
      }
    }
    if (Array.isArray(type?.models) && typeof type?.id === 'string') {
      for (const [modelIndex, model] of type.models.entries()) {
        if (!model || typeof model !== 'object') continue;
        if (typeof model.lod === 'string') {
          const expectedPath = `public/models/${type.id}/${type.id}-${model.lod}.glb`;
          if (model.path !== expectedPath) {
            errors.push(`/types/${index}/models/${modelIndex}.path ${model.path} must be ${expectedPath}`);
          }
        }
        const expectedSource = `blender/${type.id}/${type.id}.blend`;
        if (model.source !== expectedSource) {
          errors.push(`/types/${index}/models/${modelIndex}.source ${model.source} must be ${expectedSource}`);
        }
      }
    }
    if (typeof type?.lodSwitchDistance === 'number'
      && (!(type.lodSwitchDistance > 0) || type.lodSwitchDistance > MAX_LOD_SWITCH_DISTANCE)) {
      errors.push(`/types/${index}.lodSwitchDistance ${type.lodSwitchDistance} must be > 0 and <= ${MAX_LOD_SWITCH_DISTANCE}`);
    }
  }
  if (corpus) {
    for (const [index, type] of catalog.types.entries()) {
      if (type?.basis) errors.push(...validateEvidence(type.basis, corpus, `/types/${index}/basis`, { root }));
    }
  }
  if (registry) errors.push(...validateRegistry(registry, { catalog }));
  return errors;
}

export function sceneBounds(masterPlan) {
  const bounds = new Map();
  for (const [sceneId, scene] of Object.entries(masterPlan.placements ?? {})) {
    const [minX, minY, maxX, maxY] = scene.local_core;
    bounds.set(sceneId, { minX, minY, maxX, maxY, yardFile: scene.yard_file, name: scene.name });
  }
  return bounds;
}

export function pointInPolygon(x, y, polygon) {
  if (!Array.isArray(polygon) || polygon.length < 3) return false;
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    const [xi, yi] = polygon[index];
    const [xj, yj] = polygon[previous];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function gardenFrameConfig(masterPlan) {
  const boundary = masterPlan?.boundary ?? [];
  const cores = Object.entries(masterPlan?.placements ?? {}).map(([sceneId, scene]) => {
    const [minX, minY, maxX, maxY] = scene.local_core;
    const [offsetX, offsetY] = scene.offset;
    return {
      sceneId,
      minX: minX + offsetX,
      minY: minY + offsetY,
      maxX: maxX + offsetX,
      maxY: maxY + offsetY,
    };
  });
  return { boundary, cores };
}

export function validatePlacementFile(file, options = {}) {
  const {
    fileName,
    catalog,
    bounds,
    garden,
    corpus,
    root = REPOSITORY_ROOT,
    schemas = loadSchemas(options.root),
  } = options;
  const prefixName = fileName ?? 'placement';
  const errors = validateSchema(schemas.placement, file).map((error) => `${prefixName}: ${error}`);
  if (fileName && file?.sceneId && path.basename(fileName, '.json') !== file.sceneId) {
    errors.push(`${fileName}: sceneId ${file.sceneId} does not match the file name`);
  }
  if (file && typeof file === 'object') {
    if (!PLACEMENT_FRAMES.includes(file.frame)) {
      errors.push(`${prefixName}: frame ${String(file.frame)} must be one of ${PLACEMENT_FRAMES.join(', ')}`);
    }
    if (file.frame === GARDEN_SCENE_ID && file.sceneId !== GARDEN_SCENE_ID) {
      errors.push(`${prefixName}: frame ${GARDEN_SCENE_ID} requires sceneId ${GARDEN_SCENE_ID}`);
    }
    if (file.frame !== GARDEN_SCENE_ID && file.sceneId === GARDEN_SCENE_ID) {
      errors.push(`${prefixName}: sceneId ${GARDEN_SCENE_ID} requires frame ${GARDEN_SCENE_ID}`);
    }
  }
  if (!Array.isArray(file?.placements)) return errors;
  const typeIds = new Set((catalog?.types ?? []).map((type) => type.id));
  const localIds = new Set();
  for (const [index, placement] of file.placements.entries()) {
    const prefix = `${prefixName}:/placements/${index}`;
    if (typeof placement?.id === 'string') {
      if (!PLACEMENT_ID_PATTERN.test(placement.id)) errors.push(`${prefix}.id ${placement.id} is not a valid placement ID`);
      if (localIds.has(placement.id)) errors.push(`${prefix}.id duplicates ${placement.id}`);
      localIds.add(placement.id);
    }
    if (catalog && typeof placement?.assetId === 'string' && !typeIds.has(placement.assetId)) {
      errors.push(`${prefix}.assetId ${placement.assetId} does not exist in the asset catalog`);
    }
    if (placement?.position && typeof placement.position === 'object') {
      const { x, y, z } = placement.position;
      if (typeof x === 'number' && typeof y === 'number' && typeof z === 'number') {
        if (file?.frame === GARDEN_SCENE_ID) {
          if (!garden || !Array.isArray(garden.boundary) || !Array.isArray(garden.cores)) {
            errors.push(`${prefixName}: garden-frame validation requires the master plan boundary and scene cores`);
          } else {
            if (!pointInPolygon(x, y, garden.boundary)) {
              errors.push(`${prefix}.position (${x}, ${y}) is outside the master plan boundary`);
            }
            for (const core of garden.cores) {
              if (x >= core.minX && x <= core.maxX && y >= core.minY && y <= core.maxY) {
                errors.push(
                  `${prefix}.position (${x}, ${y}) falls inside local_core of scene ${core.sceneId}; use that scene's courtyard-local placement file`,
                );
              }
            }
            if (z < -1.2) errors.push(`${prefix}.position.z ${z} must not be below the garden pond bed (-1.20 m)`);
          }
        } else if (bounds) {
          if (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY) {
            errors.push(
              `${prefix}.position (${x}, ${y}) is outside local_core (${bounds.minX}, ${bounds.minY}, ${bounds.maxX}, ${bounds.maxY})`,
            );
          }
          if (z < 0) errors.push(`${prefix}.position.z ${z} must not be below courtyard local elevation zero`);
        }
      }
    }
    if (corpus && placement?.basis) {
      errors.push(...validateEvidence(placement.basis, corpus, `${prefix}.basis`, { root }));
    }
  }
  return errors;
}

export function validateFitCoverage(options = {}) {
  const { root = REPOSITORY_ROOT, catalog, courtyards, masterPlan } = options;
  const errors = [];
  const types = catalog?.types ?? [];
  const courtyardFiles = courtyards ?? loadCourtyardFiles(root);
  const plan = masterPlan ?? loadMasterPlan(root);
  const toleranceFor = (type) => type.fit.tolerance;
  const matches = (type, opening) =>
    type.fit.openingNames.includes(opening.name) &&
    Math.abs(opening.w - type.fit.width) <= toleranceFor(type) + 1e-9 &&
    Math.abs(opening.h - type.fit.height) <= toleranceFor(type) + 1e-9;
  const fitTypes = types.filter((type) => type.fit);
  for (const [yard, { fileName, data }] of courtyardFiles.entries()) {
    for (const [index, opening] of (data.openings ?? []).entries()) {
      const found = fitTypes.filter((type) => matches(type, opening));
      if (found.length === 0) {
        errors.push(`${fileName}:/openings/${index} (${opening.id} ${opening.name} ${opening.w}x${opening.h}) has no matching fit rule`);
      } else if (found.length > 1) {
        errors.push(`${fileName}:/openings/${index} (${opening.id} ${opening.name} ${opening.w}x${opening.h}) matches multiple fit rules`);
      }
    }
  }
  const sceneIds = new Set(Object.keys(plan.placements ?? {}));
  for (const [yard, scene] of Object.entries(plan.placements ?? {})) {
    if (!courtyardFiles.has(scene.yard_file)) errors.push(`scene ${yard} references missing courtyard file group ${scene.yard_file}`);
    if (!sceneIds.has(yard)) errors.push(`scene ${yard} is not declared in the master plan`);
  }
  return errors;
}

export function validateCollation(candidates, report, corpus, options = {}) {
  const { root = REPOSITORY_ROOT } = options;
  const errors = [];
  if (!candidates || typeof candidates !== 'object') return ['collation candidates must be an object'];
  if (candidates.schemaVersion !== 1) errors.push('collation candidates schemaVersion must be 1');
  if (!Array.isArray(candidates.entries)) return [...errors, 'collation candidates entries must be an array'];
  const ids = new Set();
  let textCount = 0;
  let inferredCount = 0;
  for (const [index, entry] of candidates.entries.entries()) {
    const prefix = `/collation/entries/${index}`;
    if (!entry || typeof entry !== 'object') {
      errors.push(`${prefix} must be an object`);
      continue;
    }
    for (const field of ['id', 'name', 'courtyard']) {
      if (typeof entry[field] !== 'string' || !entry[field].trim()) errors.push(`${prefix}.${field} is required`);
    }
    if (typeof entry.id === 'string') {
      if (ids.has(entry.id)) errors.push(`${prefix}.id duplicates ${entry.id}`);
      ids.add(entry.id);
    }
    if (entry.kind === 'text') {
      textCount += 1;
      errors.push(...validateEvidence({ kind: 'text', sourceRefs: entry.sourceRefs }, corpus, `${prefix}.basis`, { root }));
    } else if (entry.kind === 'inferred') {
      inferredCount += 1;
      errors.push(
        ...validateEvidence(
          { kind: 'inferred', reasoning: entry.reasoning, sourceRefs: entry.sourceRefs },
          corpus,
          `${prefix}.basis`,
          { root },
        ),
      );
    } else {
      errors.push(`${prefix}.kind must be text or inferred`);
    }
  }
  if (report && typeof report === 'object') {
    if (report.schemaVersion !== 1) errors.push('collation report schemaVersion must be 1');
    if (report.summary?.textEntries !== textCount) {
      errors.push(`collation report textEntries ${report.summary?.textEntries} does not match candidates ${textCount}`);
    }
    if (report.summary?.inferredEntries !== inferredCount) {
      errors.push(`collation report inferredEntries ${report.summary?.inferredEntries} does not match candidates ${inferredCount}`);
    }
    if (!Array.isArray(report.doubtful)) errors.push('collation report must list doubtful items');
  }
  return errors;
}

export function validateDataset(root = REPOSITORY_ROOT) {
  const errors = [];
  let schemas;
  let corpus;
  let masterPlan;
  let catalog;
  let registry;
  let candidates;
  let report;
  try {
    schemas = loadSchemas(root);
    corpus = loadCorpus(root);
    masterPlan = loadMasterPlan(root);
    catalog = readJson(root, ASSET_DATA_PATHS.catalog);
    registry = readJson(root, ASSET_DATA_PATHS.registry);
    candidates = readJson(root, ASSET_DATA_PATHS.candidates);
    report = readJson(root, ASSET_DATA_PATHS.collationReport);
  } catch (error) {
    return [`failed to load repository inputs: ${error.message}`];
  }
  errors.push(...validateCatalog(catalog, { schemas, registry, corpus, root }));
  errors.push(...validateCollation(candidates, report, corpus, { root }));
  const bounds = sceneBounds(masterPlan);
  const garden = gardenFrameConfig(masterPlan);

  const placementsDirectory = path.join(root, ASSET_DATA_PATHS.placementsDirectory);
  if (!fs.existsSync(placementsDirectory)) {
    errors.push(`missing placements directory: ${ASSET_DATA_PATHS.placementsDirectory}`);
  } else {
    const files = fs.readdirSync(placementsDirectory).filter((name) => name.endsWith('.json')).sort();
    if (files.length === 0) errors.push('placements directory contains no placement files');
    const globalIds = new Map();
    for (const fileName of files) {
      const file = JSON.parse(fs.readFileSync(path.join(placementsDirectory, fileName), 'utf8'));
      const isGarden = file.sceneId === GARDEN_SCENE_ID;
      const scene = isGarden ? undefined : bounds.get(file.sceneId);
      if (!isGarden && !scene) errors.push(`${fileName}: sceneId ${file.sceneId} is not a scene in the v0.5 master plan`);
      errors.push(
        ...validatePlacementFile(file, {
          fileName,
          catalog,
          bounds: scene,
          garden,
          corpus,
          root,
          schemas,
        }),
      );
      for (const placement of file.placements ?? []) {
        if (typeof placement?.id === 'string') {
          if (globalIds.has(placement.id)) {
            errors.push(`${fileName}: placement id ${placement.id} duplicates ${globalIds.get(placement.id)}`);
          }
          globalIds.set(placement.id, fileName);
        }
      }
    }
    for (const sceneId of bounds.keys()) {
      if (!files.includes(`${sceneId}.json`)) errors.push(`missing placement file for scene ${sceneId}`);
    }
  }

  errors.push(...validateFitCoverage({ root, catalog, masterPlan }));
  return errors;
}
