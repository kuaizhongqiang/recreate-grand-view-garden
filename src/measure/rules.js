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

export const FRAME_LIMITS = Object.freeze({
  triangles: 1000000,
  drawCalls: 250,
  textureMemoryMiB: 384,
  maxModelBytes: 8 * 1024 * 1024,
  minAvgFps: 30,
  maxP95FrameMs: 33.33,
});

export const TERRAIN_SHARED_TEXTURE_LIMIT_MIB = 64;
export const COURTYARD_LOD0_EXPORT_SET_LIMIT_BYTES = 40 * 1024 * 1024;

export const INSTANCE_LIMITS = Object.freeze({
  perSceneUnit: 400,
  perType: 400,
  lod0SceneTriangleSum: 24000,
});

export const UNIT_LIMITS = Object.freeze({
  courtyard: {
    lod0: { triangles: 60000, drawCalls: 10, textureMemoryMiB: 24 },
    lod1: { triangles: 15000, drawCalls: 3, textureMemoryMiB: 8 },
    lod2: { triangles: 4000, drawCalls: 1, textureMemoryMiB: 2 },
    lod3: { triangles: 1000, drawCalls: 1, textureMemoryMiB: 0.5 },
  },
  terrain: {
    lod0: { triangles: 12000, drawCalls: 1, textureMemoryMiB: null },
    lod1: { triangles: 3000, drawCalls: 1, textureMemoryMiB: null },
    lod2: { triangles: 800, drawCalls: 1, textureMemoryMiB: null },
    lod3: { triangles: 200, drawCalls: 1, textureMemoryMiB: null },
  },
});

/**
 * @typedef {{ minX: number, minZ: number, maxX: number, maxZ: number }} RuntimeBounds
 * @typedef {'terrain' | 'courtyard'} UnitKind
 * @typedef {'lod0' | 'lod1' | 'lod2' | 'lod3'} LodLevel
 * @typedef {{ count: number, scatterDrawCalls: number, scatterTriangles: number }} MeasureInstances
 * @typedef {{
 *   id: string,
 *   kind: UnitKind,
 *   bounds: RuntimeBounds,
 *   lodFiles: Partial<Record<LodLevel, string>>,
 *   lodSwitchDistance?: number,
 *   instances?: MeasureInstances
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
 * @param {string} prefix
 * @returns {MeasureInstances}
 */
function parseInstances(value, prefix) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${prefix}.instances must be an object.`);
  }
  const instances = /** @type {Record<string, unknown>} */ (value);
  /** @type {Record<string, number>} */
  const parsed = {};
  for (const key of ['count', 'scatterDrawCalls', 'scatterTriangles']) {
    const item = instances[key];
    if (typeof item !== 'number' || !Number.isFinite(item) || item < 0 || !Number.isInteger(item)) {
      throw new Error(`${prefix}.instances.${key} must be a non-negative integer.`);
    }
    parsed[key] = item;
  }
  return {
    count: /** @type {number} */ (parsed.count),
    scatterDrawCalls: /** @type {number} */ (parsed.scatterDrawCalls),
    scatterTriangles: /** @type {number} */ (parsed.scatterTriangles),
  };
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
    /** @type {MeasureInstances | undefined} */
    let instances;
    if (unit.instances !== undefined) {
      instances = parseInstances(unit.instances, prefix);
    }
    /** @type {MeasureUnit} */
    const result = { id: unit.id, kind: unit.kind, bounds, lodFiles };
    if (lodSwitchDistance !== undefined) result.lodSwitchDistance = lodSwitchDistance;
    if (instances !== undefined) result.instances = instances;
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

/**
 * Reference machine check used for baseline performance evidence.
 * @param {string | null | undefined} cpuModel
 * @param {string | null | undefined} gpuRenderer
 * @returns {boolean}
 */
export function evaluateReferenceMachine(cpuModel, gpuRenderer) {
  return Boolean(/12490F/i.test(cpuModel ?? '') && /RTX 3060/i.test(gpuRenderer ?? ''));
}

/**
 * Frame-rate floor check: 30 FPS average floor and p95 frame time <= 33.33 ms.
 * @param {{ frames?: number, avgFps?: number, p95Ms?: number } | null | undefined} fps
 * @returns {boolean}
 */
export function frameRateWithinFloor(fps) {
  return Boolean(
    fps &&
      Number.isFinite(fps.frames) &&
      /** @type {number} */ (fps.frames) > 0 &&
      Number.isFinite(fps.avgFps) &&
      /** @type {number} */ (fps.avgFps) >= FRAME_LIMITS.minAvgFps &&
      Number.isFinite(fps.p95Ms) &&
      /** @type {number} */ (fps.p95Ms) <= FRAME_LIMITS.maxP95FrameMs,
  );
}

/**
 * Aggregate frame budget checks for one view.
 * @param {{ triangles: number, drawCalls: number, estimatedTextureMiB: number }} metrics
 * @returns {{ trianglesWithinFrameCap: boolean, drawCallsWithinFrameCap: boolean, textureMemoryWithinFrameCap: boolean }}
 */
export function frameBudgetChecks(metrics) {
  return {
    trianglesWithinFrameCap: metrics.triangles <= FRAME_LIMITS.triangles,
    drawCallsWithinFrameCap: metrics.drawCalls <= FRAME_LIMITS.drawCalls,
    textureMemoryWithinFrameCap: metrics.estimatedTextureMiB <= FRAME_LIMITS.textureMemoryMiB,
  };
}

/**
 * Per-unit budget checks for a loaded unit at its loaded LOD.
 * Draw calls use the mesh/material-group estimate recorded by the preview.
 * Courtyard instance caps cover LOD0 and LOD1; the LOD0 placement triangle
 * sum uses the observed scatter triangle sum.
 * @param {UnitKind} kind
 * @param {LodLevel | null} lod
 * @param {{
 *   triangles?: number,
 *   estimatedDrawCalls?: number,
 *   estimatedTextureBytes?: number,
 *   instanceCount?: number,
 *   scatterTriangles?: number
 * }} metrics
 * @returns {Array<{ metric: string, value: number, limit: number, within: boolean }>}
 */
export function unitBudgetChecks(kind, lod, metrics) {
  const limits = lod ? UNIT_LIMITS[kind]?.[lod] : null;
  if (!limits) return [];
  const triangles = Number(metrics.triangles ?? 0);
  const drawCalls = Number(metrics.estimatedDrawCalls ?? 0);
  const checks = [
    { metric: 'triangles', value: triangles, limit: limits.triangles, within: triangles <= limits.triangles },
    { metric: 'estimatedDrawCalls', value: drawCalls, limit: limits.drawCalls, within: drawCalls <= limits.drawCalls },
  ];
  if (limits.textureMemoryMiB !== null) {
    const textureMiB = Number(metrics.estimatedTextureBytes ?? 0) / (1024 * 1024);
    checks.push({
      metric: 'textureMemoryMiB',
      value: textureMiB,
      limit: limits.textureMemoryMiB,
      within: textureMiB <= limits.textureMemoryMiB + 1e-9,
    });
  }
  if (kind === 'courtyard' && (lod === 'lod0' || lod === 'lod1')) {
    const instanceCount = Number(metrics.instanceCount ?? 0);
    checks.push({
      metric: 'instanceCount',
      value: instanceCount,
      limit: INSTANCE_LIMITS.perSceneUnit,
      within: instanceCount <= INSTANCE_LIMITS.perSceneUnit,
    });
  }
  if (kind === 'courtyard' && lod === 'lod0') {
    const scatterTriangles = Number(metrics.scatterTriangles ?? 0);
    checks.push({
      metric: 'scatterTriangles',
      value: scatterTriangles,
      limit: INSTANCE_LIMITS.lod0SceneTriangleSum,
      within: scatterTriangles <= INSTANCE_LIMITS.lod0SceneTriangleSum,
    });
  }
  return checks;
}

/**
 * Placement instance and scatter accounting for one mesh. Structural meshes
 * are non-instanced meshes outside any scatter-named node and contribute zero.
 * Instanced meshes contribute their instance count; scatter-named meshes
 * contribute one instance each.
 * @param {{ isInstancedMesh?: boolean, count?: number, drawCalls?: number, triangles?: number, scatterNamed?: boolean }} mesh
 * @returns {{ instanceCount: number, scatterDrawCalls: number, scatterTriangles: number }}
 */
export function placementMeshContribution(mesh) {
  const isInstanced = Boolean(mesh.isInstancedMesh);
  const instances = isInstanced ? Math.max(0, Math.trunc(Number(mesh.count ?? 0))) : 1;
  if (!(isInstanced || mesh.scatterNamed) || instances <= 0) {
    return { instanceCount: 0, scatterDrawCalls: 0, scatterTriangles: 0 };
  }
  return {
    instanceCount: instances,
    scatterDrawCalls: Math.max(0, Number(mesh.drawCalls ?? 0)),
    scatterTriangles: Math.max(0, Number(mesh.triangles ?? 0)),
  };
}

/**
 * Shared terrain texture-set budget check for one view. Only loaded terrain
 * units contribute; courtyard textures keep their own per-unit caps.
 * @param {Array<{ kind?: string, loaded?: boolean, estimatedTextureBytes?: number }>} units
 * @returns {{ terrainSharedTextureMiB: number, terrainSharedTextureWithinCap: boolean }}
 */
export function terrainSharedTextureCheck(units) {
  const bytes = (units ?? [])
    .filter((unit) => unit.kind === 'terrain' && unit.loaded)
    .reduce((sum, unit) => sum + Number(unit.estimatedTextureBytes ?? 0), 0);
  const terrainSharedTextureMiB = bytes / (1024 * 1024);
  return {
    terrainSharedTextureMiB,
    terrainSharedTextureWithinCap: terrainSharedTextureMiB <= TERRAIN_SHARED_TEXTURE_LIMIT_MIB + 1e-9,
  };
}

/**
 * Per-courtyard LOD0 export-set budget checks. Each courtyard unit's resolved
 * LOD0 file size is compared with the 40 MiB export-set budget.
 * @param {MeasureUnit[]} units
 * @param {(file: string) => number | undefined | null} resolveBytes
 * @param {number} [limitBytes]
 * @returns {Array<{ unitId: string, file: string | null, bytes: number | null, limitBytes: number, within: boolean }>}
 */
export function courtyardLod0ExportSetChecks(units, resolveBytes, limitBytes = COURTYARD_LOD0_EXPORT_SET_LIMIT_BYTES) {
  return (units ?? [])
    .filter((unit) => unit.kind === 'courtyard')
    .map((unit) => {
      const file = unit.lodFiles?.lod0 ?? null;
      const rawBytes = file ? Number(resolveBytes(file)) : Number.NaN;
      const bytes = Number.isFinite(rawBytes) && rawBytes >= 0 ? rawBytes : null;
      return {
        unitId: unit.id,
        file,
        bytes,
        limitBytes,
        within: bytes !== null && bytes <= limitBytes,
      };
    });
}

/**
 * Classification of measurement assertions. Flow assertions describe whether
 * the runnable measurement completed; budget assertions describe performance
 * caps and resource budgets; gate assertions cover reference-machine match and
 * manifest provenance.
 * @param {string} id
 * @returns {'flow' | 'budget' | 'gate'}
 */
export function classifyMeasurementAssertion(id) {
  if (
    id === 'model.sizeWithinCap' ||
    /\.budget\./.test(id) ||
    /\.unit\..*\.budget$/.test(id) ||
    /\.frameRateFloor$/.test(id)
  ) {
    return 'budget';
  }
  if (
    ['scene.ready', 'scene.hardwareWebGL', 'views.measured', 'lod.transitionsObserved', 'diagnostics.clean'].includes(id) ||
    /^view\.[^.]+\.(streaming|metrics|frameSample|instancesRecorded)$/.test(id) ||
    /^view\.[^.]+\.unit\..*\.instancesMatch$/.test(id)
  ) {
    return 'flow';
  }
  return 'gate';
}

/**
 * Evaluate measurement gates from recorded assertions.
 * @param {{ assertions: Array<{ id: string, passed: boolean }>, mode: 'artifacts' | 'fixture' | string, viewCount: number }} input
 * @returns {{ measurementOk: boolean, budgetOk: boolean, passed: boolean, baselineEvidence: boolean }}
 */
export function evaluateMeasurementGates(input) {
  const assertions = Array.isArray(input?.assertions) ? input.assertions : [];
  const flowAssertions = assertions.filter((entry) => classifyMeasurementAssertion(entry.id) === 'flow');
  const budgetAssertions = assertions.filter((entry) => classifyMeasurementAssertion(entry.id) === 'budget');
  const measurementOk = flowAssertions.length > 0 && flowAssertions.every((entry) => entry.passed !== false);
  const budgetOk = budgetAssertions.length > 0 && budgetAssertions.every((entry) => entry.passed !== false);
  const gateAssertions =
    input?.mode === 'fixture' ? assertions.filter((entry) => entry.id !== 'referenceMachine.matched') : assertions;
  const viewCount = Number(input?.viewCount ?? 0);
  const passed = gateAssertions.length > 0 && gateAssertions.every((entry) => entry.passed !== false) && viewCount > 0;
  const baselineEvidence = input?.mode === 'artifacts' && passed && measurementOk && budgetOk;
  return { measurementOk, budgetOk, passed, baselineEvidence };
}

/**
 * Provenance check: baseVersion and sourceRevision must be present and non-empty.
 * @param {{ baseVersion?: string | number | null, sourceRevision?: string | null } | null | undefined} manifest
 * @returns {boolean}
 */
export function provenanceComplete(manifest) {
  const baseVersion = manifest?.baseVersion;
  const sourceRevision = manifest?.sourceRevision;
  const baseOk =
    (typeof baseVersion === 'string' && baseVersion.trim().length > 0) ||
    (typeof baseVersion === 'number' && Number.isFinite(baseVersion));
  return Boolean(baseOk && typeof sourceRevision === 'string' && sourceRevision.trim().length > 0);
}
