import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isMeasurePreviewRequest, parseMeasureRequest } from '../../src/measure/request.js';
import {
  COURTYARD_LOAD_DISTANCE,
  COURTYARD_UNLOAD_DISTANCE,
  FRAME_LIMITS,
  LOD_LEVELS,
  UNIT_LIMITS,
  distanceToBounds,
  estimateTextureBytes,
  evaluateReferenceMachine,
  frameBudgetChecks,
  frameRateWithinFloor,
  lod0SwitchForUnit,
  lodForUnitDistance,
  parseMeasureManifest,
  provenanceComplete,
  residencyForDistance,
  resolveLodFile,
  tierLodForDistance,
  unitBudgetChecks,
} from '../../src/measure/rules.js';

const terrainUnit = {
  id: 'cell-fixture',
  kind: 'terrain',
  bounds: { minX: -50, minZ: -50, maxX: 50, maxZ: 50 },
  lodFiles: { lod0: 'tile.glb', lod1: 'tile.glb', lod2: 'tile.glb', lod3: 'tile.glb' },
};
const courtyardUnit = {
  id: 'Y2-fixture',
  kind: 'courtyard',
  bounds: { minX: -10, minZ: -10, maxX: 10, maxZ: 10 },
  lodFiles: { lod0: 'y2-lod0.glb', lod1: 'y2-lod1.glb', lod2: 'y2-lod2.glb', lod3: 'y2-lod3.glb' },
};
const validManifest = {
  schemaVersion: 1,
  baseVersion: 1,
  sourceRevision: 'abc1234',
  units: [terrainUnit, courtyardUnit],
  views: [
    { id: 'near', position: [0, 4, 50], target: [0, 0, 0] },
    { id: 'far', position: [0, 4, 250], target: [0, 0, 0] },
  ],
};

test('only the explicit measure preview query selects the measurement scene', () => {
  assert.equal(isMeasurePreviewRequest('?preview=measure'), true);
  assert.equal(isMeasurePreviewRequest('?preview=%20MEASURE%20&manifest=manifest.json'), true);
  assert.equal(isMeasurePreviewRequest('?preview=measure-preview'), false);
  assert.equal(isMeasurePreviewRequest('?preview=shader'), false);
  assert.equal(isMeasurePreviewRequest(''), false);
  assert.deepEqual(parseMeasureRequest('?preview=measure&manifest=%2Fmeasurement%2Fmanifest.json'), {
    manifestUrl: '/measurement/manifest.json',
  });
  assert.deepEqual(parseMeasureRequest('?preview=measure&manifest=%20%20'), { manifestUrl: null });
  assert.deepEqual(parseMeasureRequest('?preview=measure'), { manifestUrl: null });
});

test('main.ts routes the measure preview lazily without changing the default entry', () => {
  const main = readFileSync(new URL('../../src/main.ts', import.meta.url), 'utf8');
  assert.match(main, /isMeasurePreviewRequest/);
  assert.match(main, /import\('\.\/measure\/mount'\)/);
  const mount = readFileSync(new URL('../../src/measure/mount.ts', import.meta.url), 'utf8');
  assert.match(mount, /from 'three\/examples\/jsm\/loaders\/GLTFLoader\.js'/);
});

test('distance to runtime bounds measures horizontal AABB distance', () => {
  const bounds = { minX: -10, minZ: -5, maxX: 10, maxZ: 15 };
  assert.equal(distanceToBounds(bounds, 0, 0), 0);
  assert.equal(distanceToBounds(bounds, 10, 15), 0);
  assert.equal(distanceToBounds(bounds, 10, 25), 10);
  assert.equal(distanceToBounds(bounds, -14, 15), 4);
  assert.equal(distanceToBounds(bounds, -13, 19), 5);
});

test('terrain and default courtyard LOD tiers switch at 80 m, 180 m, and 320 m', () => {
  for (const distance of [0, 80]) {
    assert.equal(tierLodForDistance(distance), 'lod0');
    assert.equal(lodForUnitDistance(terrainUnit, distance), 'lod0');
    assert.equal(lodForUnitDistance(courtyardUnit, distance), 'lod0');
  }
  for (const distance of [80.001, 180]) {
    assert.equal(tierLodForDistance(distance), 'lod1');
    assert.equal(lodForUnitDistance(courtyardUnit, distance), 'lod1');
  }
  for (const distance of [180.001, 320]) {
    assert.equal(tierLodForDistance(distance), 'lod2');
    assert.equal(lodForUnitDistance(courtyardUnit, distance), 'lod2');
  }
  for (const distance of [320.001, 1000]) {
    assert.equal(tierLodForDistance(distance), 'lod3');
    assert.equal(lodForUnitDistance(courtyardUnit, distance), 'lod3');
  }
});

test('lodSwitchDistance may only shorten the LOD0 switch while 180 m and 320 m stay fixed', () => {
  assert.equal(lod0SwitchForUnit(courtyardUnit), 80);
  const shortened = { ...courtyardUnit, lodSwitchDistance: 40 };
  assert.equal(lod0SwitchForUnit(shortened), 40);
  assert.equal(lodForUnitDistance(shortened, 40), 'lod0');
  assert.equal(lodForUnitDistance(shortened, 40.001), 'lod1');
  assert.equal(lodForUnitDistance(shortened, 180), 'lod1');
  assert.equal(lodForUnitDistance(shortened, 180.001), 'lod2');
  assert.equal(lodForUnitDistance(shortened, 320), 'lod2');
  assert.equal(lodForUnitDistance(shortened, 320.001), 'lod3');
  assert.equal(lodForUnitDistance({ ...courtyardUnit, lodSwitchDistance: 120 }, 79), 'lod0');
});

test('courtyard residency loads at 320 m, keeps loaded to 360 m, and unloads above 360 m', () => {
  assert.deepEqual(residencyForDistance(courtyardUnit, COURTYARD_LOAD_DISTANCE, false), { loaded: true, lod: 'lod2' });
  assert.deepEqual(residencyForDistance(courtyardUnit, 320.001, false), { loaded: false, lod: null });
  assert.deepEqual(residencyForDistance(courtyardUnit, 330, true), { loaded: true, lod: 'lod3' });
  assert.deepEqual(residencyForDistance(courtyardUnit, COURTYARD_UNLOAD_DISTANCE, true), { loaded: true, lod: 'lod3' });
  assert.deepEqual(residencyForDistance(courtyardUnit, 360.001, true), { loaded: false, lod: null });
  assert.deepEqual(residencyForDistance(terrainUnit, 1000, false), { loaded: true, lod: 'lod3' });
  assert.deepEqual(residencyForDistance(terrainUnit, 100, true), { loaded: true, lod: 'lod1' });
});

test('lod file resolution falls back to an available level and reports the fallback', () => {
  assert.deepEqual(resolveLodFile(courtyardUnit, 'lod2'), { lod: 'lod2', file: 'y2-lod2.glb', fallback: false });
  assert.deepEqual(
    resolveLodFile({ ...courtyardUnit, lodFiles: { lod0: 'only.glb' } }, 'lod2'),
    { lod: 'lod0', file: 'only.glb', fallback: true },
  );
  assert.deepEqual(
    resolveLodFile({ ...courtyardUnit, lodFiles: { lod3: 'high.glb' } }, 'lod1'),
    { lod: 'lod3', file: 'high.glb', fallback: true },
  );
  assert.equal(resolveLodFile({ ...courtyardUnit, lodFiles: {} }, 'lod1'), null);
  assert.deepEqual(LOD_LEVELS, ['lod0', 'lod1', 'lod2', 'lod3']);
});

test('texture byte estimate uses RGBA8 texels plus one third of mipmap overhead', () => {
  assert.equal(estimateTextureBytes(1024, 1024), Math.ceil(1024 * 1024 * 4 * (4 / 3)));
  assert.equal(estimateTextureBytes(0, 10), 0);
  assert.equal(estimateTextureBytes(Number.NaN, 10), 0);
});

test('parseMeasureManifest normalises a valid manifest and supplies a default view', () => {
  const manifest = parseMeasureManifest(validManifest);
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.baseVersion, 1);
  assert.equal(manifest.sourceRevision, 'abc1234');
  assert.equal(manifest.units.length, 2);
  assert.deepEqual(manifest.views.map((view) => view.id), ['near', 'far']);
  const defaultView = parseMeasureManifest({ schemaVersion: 1, units: [terrainUnit] });
  assert.deepEqual(defaultView.views.map((view) => view.id), ['default']);
  assert.equal(defaultView.baseVersion, null);
  const withInstances = parseMeasureManifest({
    ...validManifest,
    units: [{ ...courtyardUnit, instances: { count: 12, scatterDrawCalls: 2, scatterTriangles: 240 } }, terrainUnit],
  });
  assert.deepEqual(withInstances.units[0].instances, { count: 12, scatterDrawCalls: 2, scatterTriangles: 240 });
});

test('measurement gate helpers enforce reference machine, frame floor, budgets, and provenance', () => {
  assert.equal(evaluateReferenceMachine('Intel(R) Core(TM) i5-12490F CPU @ 3.00GHz', 'NVIDIA GeForce RTX 3060'), true);
  assert.equal(evaluateReferenceMachine('Intel Core i7-12700', 'NVIDIA GeForce RTX 3060'), false);
  assert.equal(evaluateReferenceMachine('Intel Core i5-12490F', 'Intel UHD Graphics'), false);

  assert.equal(frameRateWithinFloor({ frames: 60, avgFps: 60, p95Ms: 16.7 }), true);
  assert.equal(frameRateWithinFloor({ frames: 60, avgFps: 60, p95Ms: 33.34 }), false);
  assert.equal(frameRateWithinFloor({ frames: 60, avgFps: 29.9, p95Ms: 16.7 }), false);
  assert.equal(frameRateWithinFloor({ frames: 0, avgFps: 60, p95Ms: 16.7 }), false);

  assert.deepEqual(frameBudgetChecks({ triangles: 1000000, drawCalls: 250, estimatedTextureMiB: 384 }), {
    trianglesWithinFrameCap: true,
    drawCallsWithinFrameCap: true,
    textureMemoryWithinFrameCap: true,
  });
  assert.deepEqual(frameBudgetChecks({ triangles: 1000001, drawCalls: 251, estimatedTextureMiB: 384.1 }), {
    trianglesWithinFrameCap: false,
    drawCallsWithinFrameCap: false,
    textureMemoryWithinFrameCap: false,
  });

  const courtyardOk = unitBudgetChecks('courtyard', 'lod0', {
    triangles: UNIT_LIMITS.courtyard.lod0.triangles,
    estimatedDrawCalls: UNIT_LIMITS.courtyard.lod0.drawCalls,
    estimatedTextureBytes: 24 * 1024 * 1024,
  });
  assert.equal(courtyardOk.every((check) => check.within), true);
  const courtyardOver = unitBudgetChecks('courtyard', 'lod0', {
    triangles: 60001,
    estimatedDrawCalls: 11,
    estimatedTextureBytes: 24 * 1024 * 1024 + 1,
  });
  assert.equal(courtyardOver.every((check) => check.within), false);
  const terrainOk = unitBudgetChecks('terrain', 'lod3', { triangles: 200, estimatedDrawCalls: 1, estimatedTextureBytes: 0 });
  assert.equal(terrainOk.length, 2);
  assert.equal(terrainOk.every((check) => check.within), true);
  assert.deepEqual(unitBudgetChecks('terrain', null, {}), []);

  assert.equal(provenanceComplete({ baseVersion: 1, sourceRevision: 'abc1234' }), true);
  assert.equal(provenanceComplete({ baseVersion: 'fixture', sourceRevision: 'fixture' }), true);
  assert.equal(provenanceComplete({ baseVersion: null, sourceRevision: 'abc1234' }), false);
  assert.equal(provenanceComplete({ baseVersion: 1, sourceRevision: '  ' }), false);
  assert.equal(FRAME_LIMITS.maxP95FrameMs, 33.33);
});

test('parseMeasureManifest rejects invalid shapes and out-of-range values', () => {
  const cases = [
    [null, /JSON object/],
    [{ ...validManifest, schemaVersion: 2 }, /schemaVersion/],
    [{ ...validManifest, units: [] }, /non-empty/],
    [{ ...validManifest, units: [terrainUnit, { ...terrainUnit }] }, /duplicates/],
    [{ ...validManifest, units: [{ ...terrainUnit, kind: 'other' }] }, /terrain or courtyard/],
    [{ ...validManifest, units: [{ ...terrainUnit, bounds: { minX: 5, minZ: 0, maxX: 1, maxZ: 1 } }] }, /minimums/],
    [{ ...validManifest, units: [{ ...terrainUnit, lodFiles: { lod1: 'a.glb' } }] }, /lod0 is required/],
    [{ ...validManifest, units: [{ ...terrainUnit, lodFiles: { lod0: '  ' } }] }, /non-empty path/],
    [{ ...validManifest, units: [{ ...terrainUnit, lodSwitchDistance: 40 }] }, /courtyard units only/],
    [{ ...validManifest, units: [{ ...courtyardUnit, lodSwitchDistance: 81 }] }, /<= 80/],
    [{ ...validManifest, units: [{ ...courtyardUnit, lodSwitchDistance: 0 }] }, /> 0/],
    [{ ...validManifest, units: [{ ...terrainUnit, instances: [] }] }, /instances must be an object/],
    [{ ...validManifest, units: [{ ...terrainUnit, instances: { count: -1, scatterDrawCalls: 0, scatterTriangles: 0 } }] }, /non-negative integer/],
    [{ ...validManifest, units: [{ ...terrainUnit, instances: { count: 1, scatterDrawCalls: 1.5, scatterTriangles: 0 } }] }, /non-negative integer/],
    [{ ...validManifest, units: [{ ...terrainUnit, instances: { count: 1, scatterDrawCalls: 1 } }] }, /scatterTriangles/],
    [{ ...validManifest, views: [] }, /non-empty array/],
    [{ ...validManifest, views: [{ id: 'near', position: [0, 0], target: [0, 0, 0] }] }, /three finite numbers/],
    [{ ...validManifest, views: [validManifest.views[0], validManifest.views[0]] }, /duplicates/],
  ];
  for (const [input, pattern] of cases) {
    assert.throws(() => parseMeasureManifest(input), pattern);
  }
});
