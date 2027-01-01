import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  BASE_CHANGE_CLASSES,
  HILL_HEIGHTS,
  REPOSITORY_ROOT,
  buildBase,
  runGenerator,
  validateChangeRecord,
  validateVersionTransition,
} from '../../blender/base/generate-base.mjs';

const ROOT = REPOSITORY_ROOT;
const baseDir = path.join(ROOT, 'blender', 'base');
const baseFile = path.join(baseDir, 'base.json');
const terrainFile = path.join(baseDir, 'terrain.glb');
const waterFile = path.join(baseDir, 'water.glb');
const masterPlan = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'docs/garden-plan/v0.5/园_定稿包/总平面/总平面_数据.json'), 'utf8'),
);
const sceneIds = Object.keys(masterPlan.placements);

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function parseGlb(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'glTF');
  assert.equal(buffer.readUInt32LE(4), 2);
  assert.equal(buffer.readUInt32LE(8), buffer.length);
  let offset = 12;
  let json = null;
  let binary = null;
  while (offset < buffer.length) {
    const length = buffer.readUInt32LE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const chunk = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'JSON') json = JSON.parse(chunk.toString('utf8'));
    if (type === 'BIN\0') binary = chunk;
    offset += 8 + length;
  }
  assert.ok(json, 'GLB must contain a JSON chunk');
  assert.ok(binary, 'GLB must contain a BIN chunk');
  return { json, binary };
}

function validChangeRecord(overrides = {}) {
  return {
    baseVersion: 2,
    previousVersion: 1,
    changeClass: 'terrain',
    reason: 'Correct the coarse hill falloff after reviewed terrain evidence.',
    affectedCourtyards: ['TB'],
    affectedChunks: ['c1r5'],
    before: { hillHeights: [15, 10, 8, 3, 4, 4] },
    after: { hillHeights: [15, 10, 8, 3, 4, 3.8] },
    evidence: ['blender/base/base.json'],
    approval: {
      approvedBy: 'kuaizhongqiang',
      role: 'maintainer',
      approvedIn: 'https://github.com/kuaizhongqiang/recreate-grand-view-garden/pull/999',
    },
    ...overrides,
  };
}

test('shared base artifacts regenerate deterministically and match the checked-in files', () => {
  const first = buildBase({ root: ROOT });
  const second = buildBase({ root: ROOT });

  assert.deepEqual(
    JSON.parse(fs.readFileSync(baseFile, 'utf8')),
    first.manifest,
    'checked-in base.json must equal a fresh generation',
  );
  assert.ok(fs.readFileSync(terrainFile).equals(first.buffers.terrain), 'terrain.glb must match regeneration');
  assert.ok(fs.readFileSync(waterFile).equals(first.buffers.water), 'water.glb must match regeneration');
  assert.ok(first.buffers.terrain.equals(second.buffers.terrain), 'terrain generation must be deterministic');
  assert.ok(first.buffers.water.equals(second.buffers.water), 'water generation must be deterministic');
  assert.equal(first.manifest.baseVersion, 1);
});

test('baseVersion 1 manifest records datum, water, hill table, courtyard sampling, assumptions, gaps, and checksums', () => {
  const { manifest, buffers } = buildBase({ root: ROOT });
  const base = manifest;

  assert.equal(base.baseVersion, 1);
  assert.equal(base.datum, 0);
  assert.equal(base.waterSurface, -0.4);
  assert.equal(base.pondBed, -1.2);
  assert.equal(base.shorelineBlend, 2);
  assert.equal(base.slopeLimit, 0.5);
  assert.deepEqual(base.hillHeights, HILL_HEIGHTS);
  assert.deepEqual(base.hillHeights, [15, 10, 8, 3, 4, 4]);
  assert.equal(base.hillHeightTable.length, 6);
  assert.deepEqual(base.hillHeightTable.map((hill) => hill.height), [15, 10, 8, 3, 4, 4]);
  assert.equal(base.assumptions.hillHeights, true);
  assert.equal(base.assumptions.hillFalloff, true);
  assert.ok(base.assumptions.notes.length > 0);

  assert.deepEqual(Object.keys(base.courtyards), sceneIds);
  for (const [sceneId, courtyard] of Object.entries(base.courtyards)) {
    assert.equal(courtyard.sceneId, sceneId);
    assert.ok(Array.isArray(courtyard.localCoreGarden));
    assert.ok(Number.isFinite(courtyard.sampledElevation));
    assert.ok(courtyard.inCoreNaturalRelief >= 0);
    assert.ok(courtyard.transitionBandWidth >= 0);
  }
  for (const [sceneId, courtyard] of Object.entries(base.courtyards)) {
    if (sceneId === 'TB' || sceneId === 'Y2') continue;
    assert.equal(courtyard.sampledElevation, 0, `${sceneId} must sample the 0.00 m lowland datum`);
    assert.equal(courtyard.transitionBandWidth, 0, `${sceneId} has no active transition band`);
    assert.equal(courtyard.inCoreNaturalRelief, 0, `${sceneId} has no in-core natural hill relief`);
  }

  const y2 = base.courtyards.Y2;
  assert.equal(y2.sampledElevation, 0);
  assert.ok(y2.transitionBandWidth >= 5.2 && y2.transitionBandWidth <= 5.4, `Y2 band ${y2.transitionBandWidth}`);
  assert.ok(Math.abs(y2.inCoreNaturalRelief - 2.745) <= 0.01, `Y2 relief ${y2.inCoreNaturalRelief}`);

  const tb = base.courtyards.TB;
  assert.equal(tb.sampledElevation, 3.15);
  assert.ok(tb.transitionBandWidth >= 20.3 && tb.transitionBandWidth <= 20.7, `TB band ${tb.transitionBandWidth}`);
  assert.ok(Math.abs(tb.inCoreNaturalRelief - 8.509) <= 0.01, `TB relief ${tb.inCoreNaturalRelief}`);

  assert.ok(base.assertions.coreEdgeContinuity.passed);
  assert.ok(base.assertions.bandOuterContinuity.passed);
  assert.ok(base.assertions.bandSlope.passed);
  assert.ok(base.assertions.bandSlope.maxObservedSlope <= 0.5 + 1e-6);
  assert.ok(base.assertions.bandSlope.samplesChecked > 0);

  const terrainBuffer = fs.readFileSync(terrainFile);
  const waterBuffer = fs.readFileSync(waterFile);
  assert.ok(terrainBuffer.equals(buffers.terrain));
  assert.ok(waterBuffer.equals(buffers.water));
  assert.equal(base.files.terrain.sha256, sha256(terrainBuffer));
  assert.equal(base.files.terrain.bytes, terrainBuffer.length);
  assert.equal(base.files.water.sha256, sha256(waterBuffer));
  assert.equal(base.files.water.bytes, waterBuffer.length);
  assert.equal(base.files.terrain.path, 'blender/base/terrain.glb');
  assert.equal(base.files.water.path, 'blender/base/water.glb');

  const terrainGlb = parseGlb(terrainBuffer);
  const waterGlb = parseGlb(waterBuffer);
  assert.equal(terrainGlb.json.nodes[0].name, 'terrain');
  assert.ok(terrainGlb.json.meshes[0].primitives[0].attributes.POSITION === 0);
  assert.ok(terrainGlb.json.accessors[0].count > 1000);
  assert.deepEqual(
    waterGlb.json.nodes.map((node) => node.name),
    ['water-surface', 'pond-bed', 'shoreline-blend'],
  );
  const surfaceAccessor = waterGlb.json.accessors[waterGlb.json.meshes[0].primitives[0].attributes.POSITION];
  assert.deepEqual([surfaceAccessor.min[2], surfaceAccessor.max[2]], [-0.4, -0.4]);
  const bedAccessor = waterGlb.json.accessors[waterGlb.json.meshes[1].primitives[0].attributes.POSITION];
  assert.deepEqual([bedAccessor.min[2], bedAccessor.max[2]], [-1.2, -1.2]);
  const blendAccessor = waterGlb.json.accessors[waterGlb.json.meshes[2].primitives[0].attributes.POSITION];
  assert.deepEqual([blendAccessor.min[2], blendAccessor.max[2]], [-1.2, -0.4]);
  assert.equal(waterGlb.json.asset.extras.waterSurface, -0.4);
  assert.equal(waterGlb.json.asset.extras.pondBed, -1.2);
  assert.equal(waterGlb.json.asset.extras.shorelineBlend, 2);

  const gaps = base.gaps;
  assert.equal(gaps.Y11_waterside_face.status, 'known gap');
  assert.equal(gaps.Y13_waterside_face.status, 'known gap');
  assert.equal(gaps.Y1_channel.status, 'known gap');
  assert.ok(gaps.Y11_waterside_face.responsibleStage);
  assert.ok(gaps.Y13_waterside_face.responsibleStage);
  assert.ok(gaps.Y1_channel.responsibleStage);
  assert.equal(gaps.schematicState.roads, 'schematic');
  assert.equal(gaps.schematicState.water, 'schematic');
  assert.equal(gaps.schematicState.gardenScenery, 'schematic');
  const deferredNames = gaps.deferredBuildings.map((building) => building.name);
  for (const name of ['榆荫堂', '舡坞', '玉皇庙与达摩庵', '东北角楼', '薛姨妈新居']) {
    assert.ok(deferredNames.includes(name), `missing deferred building ${name}`);
  }
  assert.ok(gaps.notes.some((note) => note.includes('#107')));
  assert.ok(gaps.notes.some((note) => note.includes('#108')));
});

test('change records accept the documented shape and reject malformed or mis-versioned records', () => {
  const valid = validChangeRecord();
  assert.deepEqual(validateChangeRecord(valid, { sceneIds }), []);
  assert.equal(BASE_CHANGE_CLASSES.length, 6);

  for (const changeClass of BASE_CHANGE_CLASSES) {
    assert.deepEqual(validateChangeRecord(validChangeRecord({ changeClass }), { sceneIds }), [], changeClass);
  }

  assert.ok(
    validateChangeRecord(validChangeRecord({ changeClass: 'weather' }), { sceneIds }).some((error) =>
      error.includes('changeClass'),
    ),
  );
  assert.ok(
    validateChangeRecord(validChangeRecord({ reason: '  ' }), { sceneIds }).some((error) => error.includes('reason')),
  );
  assert.ok(
    validateChangeRecord(validChangeRecord({ affectedCourtyards: [] }), { sceneIds }).some((error) =>
      error.includes('affectedCourtyards'),
    ),
  );
  assert.ok(
    validateChangeRecord(validChangeRecord({ affectedCourtyards: ['Y99'] }), { sceneIds }).some((error) =>
      error.includes('unknown courtyard'),
    ),
  );
  assert.ok(
    validateChangeRecord(validChangeRecord({ affectedChunks: ['c7r0'] }), { sceneIds }).some((error) =>
      error.includes('affectedChunks'),
    ),
  );
  assert.ok(
    validateChangeRecord(validChangeRecord({ before: null }), { sceneIds }).some((error) =>
      error.includes('before'),
    ),
  );
  assert.ok(
    validateChangeRecord(validChangeRecord({ after: {} }), { sceneIds }).some((error) => error.includes('after')),
  );
  assert.ok(
    validateChangeRecord(validChangeRecord({ evidence: [] }), { sceneIds }).some((error) =>
      error.includes('evidence'),
    ),
  );
  assert.ok(
    validateChangeRecord(
      validChangeRecord({ approval: { approvedBy: '', role: 'maintainer', approvedIn: 'pr' } }),
      { sceneIds },
    ).some((error) => error.includes('approval')),
  );
  assert.ok(
    validateChangeRecord(
      validChangeRecord({ approval: { approvedBy: 'someone', role: 'contributor', approvedIn: 'pr' } }),
      { sceneIds },
    ).some((error) => error.includes('approval')),
  );
  assert.ok(
    validateChangeRecord(validChangeRecord({ previousVersion: 0 }), { sceneIds }).some((error) =>
      error.includes('previousVersion'),
    ),
  );
  assert.ok(
    validateChangeRecord(validChangeRecord({ baseVersion: 3, previousVersion: 1 }), { sceneIds }).some((error) =>
      error.includes('increment'),
    ),
  );

  assert.deepEqual(validateVersionTransition({ existingVersion: 1, requestedVersion: 1, record: null }), []);
  assert.deepEqual(validateVersionTransition({ existingVersion: 1, requestedVersion: 2, record: valid }), []);
  assert.ok(
    validateVersionTransition({ existingVersion: 1, requestedVersion: 2, record: null }).some((error) =>
      error.includes('changes/2.json'),
    ),
  );
  assert.ok(
    validateVersionTransition({ existingVersion: 1, requestedVersion: 3, record: valid }).some((error) =>
      error.includes('increment'),
    ),
  );
  assert.ok(
    validateVersionTransition({ existingVersion: 2, requestedVersion: 1, record: valid }).some((error) =>
      error.includes('decrease'),
    ),
  );
  assert.deepEqual(
    validateVersionTransition({ existingVersion: 1, requestedVersion: 1, record: valid }).filter(Boolean).length > 0,
    true,
    'a change record is only valid for the next version',
  );
});

test('shared base inspection scene and preview exist without changing frozen base artifacts', () => {
  const manifest = JSON.parse(fs.readFileSync(baseFile, 'utf8'));
  const blend = fs.readFileSync(path.join(baseDir, 'shared-base.blend'));
  assert.equal(blend.subarray(0, 7).toString('ascii'), 'BLENDER');
  assert.ok(blend.length > 100000);
  const preview = fs.readFileSync(path.join(baseDir, 'shared-base-preview.png'));
  assert.equal(preview.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.ok(preview.length > 10000);
  const detailPreview = fs.readFileSync(path.join(baseDir, 'shared-base-preview-detail.png'));
  assert.equal(detailPreview.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.ok(detailPreview.length > 10000);
  const scriptPath = path.join(baseDir, 'generate-base-blend.py');
  assert.ok(fs.existsSync(scriptPath));
  const script = fs.readFileSync(scriptPath, 'utf8');
  assert.ok(script.includes('shared-base.blend'));
  assert.ok(script.includes('shared-base-preview.png'));
  assert.ok(script.includes('shared-base-preview-detail.png'));
  assert.ok(script.includes('terrain.glb'));
  assert.ok(script.includes('water.glb'));
  assert.ok(script.includes('Architecture'));
  assert.ok(script.includes('smooth_polyline'));
  assert.equal(sha256(fs.readFileSync(terrainFile)), manifest.files.terrain.sha256);
  assert.equal(sha256(fs.readFileSync(waterFile)), manifest.files.water.sha256);
  assert.equal(JSON.parse(fs.readFileSync(baseFile, 'utf8')).files.terrain.sha256, manifest.files.terrain.sha256);
});

test('generator rejects malformed source master plan input and missing hill height entries', () => {
  const brokenHills = { ...masterPlan, hills: masterPlan.hills.slice(0, 5) };
  assert.throws(
    () => buildBase({ root: ROOT, masterPlan: brokenHills }),
    /hill height|hills/i,
  );
  const brokenPlacements = { ...masterPlan, placements: { ...masterPlan.placements, Y2: { ...masterPlan.placements.Y2, local_core: [-20, -6, 29] } } };
  assert.throws(
    () => buildBase({ root: ROOT, masterPlan: brokenPlacements }),
    /local_core/i,
  );
});

test('generator applies an approved version change record and rejects malformed version bumps', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'gvg-base-'));
  try {
    const copyRelative = (relativePath) => {
      const source = path.join(ROOT, relativePath);
      const destination = path.join(temp, relativePath);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.copyFileSync(source, destination);
    };
    copyRelative('docs/garden-plan/v0.5/园_定稿包/总平面/总平面_数据.json');
    const courtyardSource = path.join(ROOT, 'docs/garden-plan/v0.5/园_定稿包/院落');
    for (const fileName of fs.readdirSync(courtyardSource).filter((name) => name.endsWith('_数据.json'))) {
      copyRelative(`docs/garden-plan/v0.5/园_定稿包/院落/${fileName}`);
    }
    for (const relativePath of ['blender/base/base.json', 'blender/base/terrain.glb', 'blender/base/water.glb']) {
      copyRelative(relativePath);
    }

    assert.throws(
      () => runGenerator({ root: temp, requestedVersion: 2 }),
      /blender\/base\/changes\/2\.json/,
    );
    fs.mkdirSync(path.join(temp, 'blender/base/changes'), { recursive: true });
    fs.writeFileSync(
      path.join(temp, 'blender/base/changes/2.json'),
      `${JSON.stringify(validChangeRecord({ approval: { approvedBy: 'someone', role: 'contributor', approvedIn: 'pr' } }), null, 2)}\n`,
      'utf8',
    );
    assert.throws(
      () => runGenerator({ root: temp, requestedVersion: 2 }),
      /approval\.role/,
    );
    fs.writeFileSync(
      path.join(temp, 'blender/base/changes/2.json'),
      `${JSON.stringify(validChangeRecord(), null, 2)}\n`,
      'utf8',
    );
    const upgraded = runGenerator({ root: temp, requestedVersion: 2 });
    assert.equal(upgraded.manifest.baseVersion, 2);
    assert.equal(upgraded.manifest.changeRecords.length, 1);
    assert.equal(upgraded.manifest.changeRecords[0].baseVersion, 2);
    assert.equal(upgraded.manifest.changeRecords[0].path, 'blender/base/changes/2.json');
    const upgradedTerrain = fs.readFileSync(path.join(temp, 'blender/base/terrain.glb'));
    assert.equal(upgraded.manifest.files.terrain.sha256, sha256(upgradedTerrain));
    assert.equal(runGenerator({ root: temp, check: true }).checked, true);
    assert.throws(
      () => runGenerator({ root: temp, requestedVersion: 4 }),
      /increment/,
    );
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
