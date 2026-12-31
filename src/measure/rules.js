/**
 * Pure streaming, LOD, manifest, and texture-estimate helpers for the
 * measurement preview. This module has no Three.js or DOM dependency, so the
 * Node tests can cover the baseline rules without a browser or WebGL.
 */

export const TIER_DISTANCES = Object.freeze([80, 180, 320]);
export const COURTYARD_LOAD_DISTANCE = 320;
export const COURTYARD_UNLOAD_DISTANCE = 360;
export const MAX_LOD_SWITCH_DISTANCE = 80;
/** @type {readonly LodLevel[]} */
export const LOD_LEVELS = Object.freeze(['lod0', 'lod1', 'lod2', 'lod3']);

/**
 * @typedef {{ minX: number, minZ: number, maxX: number, maxZ: number }} RuntimeBounds
 * @typedef {'terrain' | 'courtyard'} UnitKind
 * @typedef {'lod0' | 'lod1' | 'lod2' | 'lod3'} LodLevel
 * @typedef {{
 *   id: string,
 *   kind: UnitKind,
 *   bounds: RuntimeBounds,
 *   lodFiles: Partial<Record<LodLevel, string>>,
 *   lodSwitchDistance?: number
 * }} MeasureUnit
 * @typedef {{ id: string, position: [number, number, number], target: [number, number, number] }} MeasureView
 * @typedef {{
 *   schemaVersion: 1,
 *   baseVersion: string | number | null,
 *   sourceRevision: string | null,
 *   units: MeasureUnit[],
 *   views: MeasureView[]
 * }} MeasureManifest
 */

/**
 * Minimum horizontal distance from a point to a runtime-space AABB.
 * @param {RuntimeBounds} bounds
 * @param {number} x
 * @param {number} z
 * @returns {number}
 */
export function distanceToBounds(bounds, x, z) {
  const dx = x < bounds.minX ? bounds.minX - x : x > bounds.maxX ? x - bounds.maxX : 0;
  const dz = z < bounds.minZ ? bounds.minZ - z : z > bounds.maxZ ? z - bounds.maxZ : 0;
  return Math.hypot(dx, dz);
}

/**
 * Baseline LOD tiers: up to 80 m LOD0, 80-180 m LOD1, 180-320 m LOD2, beyond LOD3.
 * @param {number} distance
 * @returns {LodLevel}
 */
export function tierLodForDistance(distance) {
  if (distance <= TIER_DISTANCES[0]) return 'lod0';
  if (distance <= TIER_DISTANCES[1]) return 'lod1';
  if (distance <= TIER_DISTANCES[2]) return 'lod2';
  return 'lod3';
}

/**
 * Effective LOD0 switch distance. An override may only shorten the 80 m
 * boundary: 0 < value <= 80.
 * @param {MeasureUnit} unit
 * @returns {number}
 */
export function lod0SwitchForUnit(unit) {
  const override = unit.lodSwitchDistance;
  if (typeof override === 'number' && override > 0 && override <= MAX_LOD_SWITCH_DISTANCE) return override;
  return TIER_DISTANCES[0];
}

/**
 * Desired LOD for one unit at a distance.
 * @param {MeasureUnit} unit
 * @param {number} distance
 * @returns {LodLevel}
 */
export function lodForUnitDistance(unit, distance) {
  if (unit.kind !== 'courtyard') return tierLodForDistance(distance);
  if (distance <= lod0SwitchForUnit(unit)) return 'lod0';
  if (distance <= TIER_DISTANCES[1]) return 'lod1';
  if (distance <= TIER_DISTANCES[2]) return 'lod2';
  return 'lod3';
}

/**
 * Residency transition for one unit. Terrain cells are always resident and
 * only switch LOD. Courtyards load at <= 320 m, stay loaded at <= 360 m, and
 * unload only above 360 m (40 m hysteresis).
 * @param {MeasureUnit} unit
 * @param {number} distance
 * @param {boolean} loaded
 * @returns {{ loaded: boolean, lod: LodLevel | null }}
 */
export function residencyForDistance(unit, distance, loaded) {
  if (unit.kind === 'terrain') {
    return { loaded: true, lod: lodForUnitDistance(unit, distance) };
  }
  if (loaded) {
    if (distance > COURTYARD_UNLOAD_DISTANCE) return { loaded: false, lod: null };
    return { loaded: true, lod: lodForUnitDistance(unit, distance) };
  }
  if (distance <= COURTYARD_LOAD_DISTANCE) {
    return { loaded: true, lod: lodForUnitDistance(unit, distance) };
  }
  return { loaded: false, lod: null };
}

/**
 * Pick the glb to load for a requested LOD. When the exact level is absent,
 * fall back to the nearest lower level that exists, then to a higher level.
 * @param {MeasureUnit} unit
 * @param {LodLevel} lod
 * @returns {{ lod: LodLevel, file: string, fallback: boolean } | null}
 */
export function resolveLodFile(unit, lod) {
  const wanted = LOD_LEVELS.indexOf(lod);
  for (let index = wanted; index >= 0; index -= 1) {
    const level = LOD_LEVELS[index];
    const file = unit.lodFiles[level];
    if (typeof file === 'string' && file.trim()) return { lod: level, file, fallback: index !== wanted };
  }
  for (let index = wanted + 1; index < LOD_LEVELS.length; index += 1) {
    const level = LOD_LEVELS[index];
    const file = unit.lodFiles[level];
    if (typeof file === 'string' && file.trim()) return { lod: level, file, fallback: true };
  }
  return null;
}

/**
 * Estimated uploaded bytes for one texture: RGBA8 texels plus one third for a
 * full mipmap chain. This is an explicit estimate, not a GPU memory probe.
 * @param {number} width
 * @param {number} height
 * @returns {number}
 */
export function estimateTextureBytes(width, height) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return 0;
  return Math.ceil(width * height * 4 * (4 / 3));
}

/**
 * @param {unknown} value
 * @param {string} prefix
 * @returns {RuntimeBounds}
 */
function parseBounds(value, prefix) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${prefix} must be an object.`);
  }
  const bounds = /** @type {Record<string, unknown>} */ (value);
  const numbers = ['minX', 'minZ', 'maxX', 'maxZ'].map((key) => bounds[key]);
  if (!numbers.every((item) => typeof item === 'number' && Number.isFinite(item))) {
    throw new Error(`${prefix} needs finite minX, minZ, maxX, maxZ numbers.`);
  }
  const minX = /** @type {number} */ (numbers[0]);
  const minZ = /** @type {number} */ (numbers[1]);
  const maxX = /** @type {number} */ (numbers[2]);
  const maxZ = /** @type {number} */ (numbers[3]);
  if (minX > maxX || minZ > maxZ) throw new Error(`${prefix} minimums must not exceed maximums.`);
  return { minX, minZ, maxX, maxZ };
}

/**
 * @param {unknown} value
 * @param {string} prefix
 * @returns {[number, number, number]}
 */
function parseVec3(value, prefix) {
  if (!Array.isArray(value) || value.length !== 3 || !value.every((item) => typeof item === 'number' && Number.isFinite(item))) {
    throw new Error(`${prefix} must be three finite numbers.`);
  }
  return [
    /** @type {number} */ (value[0]),
    /** @type {number} */ (value[1]),
    /** @type {number} */ (value[2]),
  ];
}

/**
 * @param {unknown} value
 * @returns {MeasureView[]}
 */
function parseViews(value) {
  if (value === undefined) {
    return [{ id: 'default', position: [0, 20, 80], target: [0, 0, 0] }];
  }
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error('Measurement manifest views must be a non-empty array when provided.');
  }
  const ids = new Set();
  return value.map((entry, index) => {
    const prefix = `views[${index}]`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(`${prefix} must be an object.`);
    }
    const view = /** @type {Record<string, unknown>} */ (entry);
    if (typeof view.id !== 'string' || !view.id.trim()) {
      throw new Error(`${prefix}.id must be a non-empty string.`);
    }
    if (ids.has(view.id)) {
      throw new Error(`${prefix}.id duplicates ${view.id}.`);
    }
    ids.add(view.id);
    return {
      id: view.id,
      position: parseVec3(view.position, `${prefix}.position`),
      target: parseVec3(view.target, `${prefix}.target`),
    };
  });
}

/**
 * Validate and normalise a measurement manifest object.
 * @param {unknown} input
 * @returns {MeasureManifest}
 */
export function parseMeasureManifest(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Measurement manifest must be a JSON object.');
  }
  const raw = /** @type {Record<string, unknown>} */ (input);
  if (raw.schemaVersion !== 1) {
    throw new Error('Measurement manifest schemaVersion must be 1.');
  }
  const rawUnits = raw.units;
  if (!Array.isArray(rawUnits) || rawUnits.length === 0) {
    throw new Error('Measurement manifest units must be a non-empty array.');
  }
  const unitIds = new Set();
  const units = rawUnits.map((entry, index) => {
    const prefix = `units[${index}]`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(`${prefix} must be an object.`);
    }
    const unit = /** @type {Record<string, unknown>} */ (entry);
    if (typeof unit.id !== 'string' || !unit.id.trim()) {
      throw new Error(`${prefix}.id must be a non-empty string.`);
    }
    if (unitIds.has(unit.id)) {
      throw new Error(`${prefix}.id duplicates ${unit.id}.`);
    }
    unitIds.add(unit.id);
    if (unit.kind !== 'terrain' && unit.kind !== 'courtyard') {
      throw new Error(`${prefix}.kind must be terrain or courtyard.`);
    }
    const bounds = parseBounds(unit.bounds, `${prefix}.bounds`);
    if (!unit.lodFiles || typeof unit.lodFiles !== 'object' || Array.isArray(unit.lodFiles)) {
      throw new Error(`${prefix}.lodFiles must be an object.`);
    }
    const lodFilesInput = /** @type {Record<string, unknown>} */ (unit.lodFiles);
    /** @type {Partial<Record<LodLevel, string>>} */
    const lodFiles = {};
    for (const level of LOD_LEVELS) {
      if (lodFilesInput[level] === undefined) continue;
      const value = lodFilesInput[level];
      if (typeof value !== 'string' || !value.trim()) {
        throw new Error(`${prefix}.lodFiles.${level} must be a non-empty path.`);
      }
      lodFiles[level] = value;
    }
    if (!lodFiles.lod0) {
      throw new Error(`${prefix}.lodFiles.lod0 is required.`);
    }
    let lodSwitchDistance;
    if (unit.lodSwitchDistance !== undefined) {
      if (unit.kind !== 'courtyard') {
        throw new Error(`${prefix}.lodSwitchDistance applies to courtyard units only.`);
      }
      if (typeof unit.lodSwitchDistance !== 'number' || !(unit.lodSwitchDistance > 0) || unit.lodSwitchDistance > MAX_LOD_SWITCH_DISTANCE) {
        throw new Error(`${prefix}.lodSwitchDistance must be > 0 and <= ${MAX_LOD_SWITCH_DISTANCE}.`);
      }
      lodSwitchDistance = unit.lodSwitchDistance;
    }
    /** @type {MeasureUnit} */
    const result = { id: unit.id, kind: unit.kind, bounds, lodFiles };
    if (lodSwitchDistance !== undefined) result.lodSwitchDistance = lodSwitchDistance;
    return result;
  });
  const views = parseViews(raw.views);
  return {
    schemaVersion: 1,
    baseVersion: typeof raw.baseVersion === 'string' || typeof raw.baseVersion === 'number' ? raw.baseVersion : null,
    sourceRevision: typeof raw.sourceRevision === 'string' ? raw.sourceRevision : null,
    units,
    views,
  };
}
