import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  ASSET_DATA_PATHS,
  BUSINESS_CODE_PATTERN,
  REPOSITORY_ROOT,
  SCHEMA_PATHS,
  loadCorpus,
  loadMasterPlan,
  loadSchemas,
  gardenFrameConfig,
  readJson,
  sceneBounds,
  validateCatalog,
  validateCollation,
  validateDataset,
  validateEvidence,
  validateFillReference,
  validateFitCoverage,
  validatePlacementFile,
  validateRegistry,
  validateSchema,
} from '../asset-data.mjs';
import { buildCatalog } from '../build-asset-catalog.mjs';
import { COURTYARD_RULES, extractCollation, normalizeText } from '../extract-asset-evidence.mjs';
import { buildPlacements } from '../seed-asset-placements.mjs';

const ROOT = REPOSITORY_ROOT;
const schemas = loadSchemas(ROOT);
const corpus = loadCorpus(ROOT);
const masterPlan = loadMasterPlan(ROOT);
const bounds = sceneBounds(masterPlan);
const catalog = readJson(ROOT, ASSET_DATA_PATHS.catalog);
const registry = readJson(ROOT, ASSET_DATA_PATHS.registry);
const candidates = readJson(ROOT, ASSET_DATA_PATHS.candidates);
const collationReport = readJson(ROOT, ASSET_DATA_PATHS.collationReport);
const coverage = readJson(ROOT, ASSET_DATA_PATHS.placementCoverage);
const validPlacementFile = (sceneId) =>
  readJson(ROOT, `${ASSET_DATA_PATHS.placementsDirectory}/${sceneId}.json`);
const clone = (value) => JSON.parse(JSON.stringify(value));

test('asset catalog and placement schemas reuse the narrative SourceRef shape and required fields', () => {
  const narrative = readJson(ROOT, 'data/schema/narrative-catalog.schema.json');
  for (const schema of [schemas.catalog, schemas.placement]) {
    assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
    assert.deepEqual(schema.$defs.SourceRef.required, ['sourceId', 'chapterId']);
    assert.deepEqual(Object.keys(schema.$defs.SourceRef.properties), Object.keys(narrative.$defs.SourceRef.properties));
    assert.deepEqual(schema.$defs.EvidenceSourceRef.required, ['sourceId', 'chapterId', 'paragraphStart', 'quote']);
    assert.deepEqual(schema.$defs.SourceRefList.items.$ref, '#/$defs/EvidenceSourceRef');
    assert.deepEqual(schema.$defs.Evidence.oneOf.length, 3);
    assert.deepEqual(schema.$defs.Status.enum, ['proposed', 'blockout', 'in_review', 'production', 'retired']);
  }
  assert.deepEqual(schemas.placement.$defs.CourtyardPlacementList.required, ['schemaVersion', 'sceneId', 'frame', 'placements']);
  assert.deepEqual(schemas.placement.$defs.GardenPlacementList.required, ['schemaVersion', 'sceneId', 'frame', 'placements']);
  assert.deepEqual(schemas.placement.$defs.Placement.required, [
    'id', 'assetId', 'locationId', 'position', 'rotationY', 'basis', 'status',
  ]);
  assert.deepEqual(schemas.catalog.$defs.AssetType.properties.code.$ref, '#/$defs/BusinessCode');
  assert.equal(schemas.placement.$defs.CourtyardPlacementList.properties.frame.const, 'courtyard-local');
  assert.equal(schemas.placement.$defs.GardenPlacementList.properties.frame.const, 'garden');
  assert.equal(schemas.placement.$defs.GardenPlacementList.properties.sceneId.$ref, '#/$defs/GardenSceneId');
  assert.equal(schemas.placement.$defs.GardenSceneId.const, 'garden');
  assert.equal(schemas.placement.$defs.SceneId.enum.includes('garden'), false);
  assert.equal(schemas.placement.$defs.SceneId.enum.includes('Y12'), false);
});

test('checked-in asset data passes schema, cross-reference, evidence, coordinate, and fit validation', () => {
  assert.deepEqual(validateDataset(ROOT), []);
  assert.deepEqual(validateCatalog(catalog, { schemas, registry, corpus, root: ROOT }), []);
  assert.deepEqual(validateRegistry(registry, { catalog }), []);
  assert.deepEqual(validateFitCoverage({ root: ROOT, catalog }), []);
});

test('model registrations require nested per-asset paths with matching LOD suffix and source', () => {
  const valid = clone(catalog);
  const validType = valid.types.find((item) => item.id === 'asset-rock-008');
  validType.models = [{
    lod: 'lod1',
    path: 'public/models/asset-rock-008/asset-rock-008-lod1.glb',
    triangles: 1200,
    sha256: 'a'.repeat(64),
    source: 'blender/asset-rock-008/asset-rock-008.blend',
    blender: '4.5',
  }];
  assert.deepEqual(validateCatalog(valid, { schemas, registry, corpus, root: ROOT }), []);

  const flatPath = clone(valid);
  flatPath.types.find((item) => item.id === 'asset-rock-008').models[0].path = 'public/models/asset-rock-008-lod1.glb';
  assert.ok(validateCatalog(flatPath, { schemas, corpus, root: ROOT }).some((error) => error.includes('/models/0/path')));

  const wrongLod = clone(valid);
  wrongLod.types.find((item) => item.id === 'asset-rock-008').models[0].path = 'public/models/asset-rock-008/asset-rock-008-lod2.glb';
  assert.ok(validateCatalog(wrongLod, { schemas, corpus, root: ROOT }).some((error) => error.includes('must be public/models/asset-rock-008/asset-rock-008-lod1.glb')));

  const wrongDirectory = clone(valid);
  wrongDirectory.types.find((item) => item.id === 'asset-rock-008').models[0].path = 'public/models/asset-rock-010/asset-rock-008-lod1.glb';
  assert.ok(validateCatalog(wrongDirectory, { schemas, corpus, root: ROOT }).some((error) => error.includes('must be public/models/asset-rock-008/asset-rock-008-lod1.glb')));

  const wrongSource = clone(valid);
  wrongSource.types.find((item) => item.id === 'asset-rock-008').models[0].source = 'blender/asset-rock-010/asset-rock-010.blend';
  assert.ok(validateCatalog(wrongSource, { schemas, corpus, root: ROOT }).some((error) => error.includes('must be blender/asset-rock-008/asset-rock-008.blend')));
});

test('lodSwitchDistance may only shorten the 80 m LOD0 switch boundary', () => {
  const valid = clone(catalog);
  valid.types[0].lodSwitchDistance = 80;
  assert.deepEqual(validateCatalog(valid, { schemas, registry, corpus, root: ROOT }), []);
  valid.types[0].lodSwitchDistance = 35;
  assert.deepEqual(validateCatalog(valid, { schemas, registry, corpus, root: ROOT }), []);

  const tooFar = clone(catalog);
  tooFar.types[0].lodSwitchDistance = 81;
  const tooFarErrors = validateCatalog(tooFar, { schemas, corpus, root: ROOT });
  assert.ok(tooFarErrors.some((error) => error.includes('lodSwitchDistance 81 must be > 0 and <= 80')));
  assert.ok(tooFarErrors.some((error) => error.includes('must be <= 80')));

  const zero = clone(catalog);
  zero.types[0].lodSwitchDistance = 0;
  assert.ok(validateCatalog(zero, { schemas, corpus, root: ROOT }).some((error) => error.includes('lodSwitchDistance 0 must be > 0 and <= 80')));

  const negative = clone(catalog);
  negative.types[0].lodSwitchDistance = -10;
  assert.ok(validateCatalog(negative, { schemas, corpus, root: ROOT }).some((error) => error.includes('lodSwitchDistance -10 must be > 0 and <= 80')));
});

test('catalog and placement files are deterministic outputs of their generator scripts', () => {
  const generatedCatalog = buildCatalog({ root: ROOT });
  assert.deepEqual(generatedCatalog.catalog, catalog);
  assert.deepEqual(generatedCatalog.registry, registry);
  const { files, report } = buildPlacements({ root: ROOT });
  for (const [sceneId, file] of files.entries()) {
    assert.deepEqual(validPlacementFile(sceneId), file, sceneId);
  }
  assert.deepEqual(report, coverage);
  const { candidates: generatedCandidates, report: generatedReport } = extractCollation({ root: ROOT });
  assert.deepEqual(generatedCandidates, candidates);
  assert.deepEqual(generatedReport, collationReport);
});

test('placement seeds cover every scene and mapping gap is reported', () => {
  assert.equal(coverage.summary.scenes, Object.keys(masterPlan.placements).length);
  assert.equal(coverage.summary.openings.total, coverage.summary.openings.matched);
  assert.equal(coverage.summary.openings.unmatched, 0);
  assert.equal(coverage.summary.unmappedObjectEntries, 0);
  assert.ok(coverage.summary.placements > 0);
  assert.ok(coverage.summary.skippedOutsideLocalCore > 0);
  let total = 0;
  for (const sceneId of bounds.keys()) {
    const file = validPlacementFile(sceneId);
    assert.equal(file.frame, 'courtyard-local');
    assert.equal(file.sceneId, sceneId);
    total += file.placements.length;
    for (const placement of file.placements) {
      assert.equal(placement.basis.kind, 'fill');
      assert.match(placement.basis.reference, /^docs\/garden-plan\/v0\.5\/园_定稿包\/院落\/.+_数据\.json#\/(?:furniture|trees|rocks|plant_areas|bamboo)\/\d+$/u);
      assert.ok(placement.basis.reason.length > 0);
      assert.equal(placement.status, 'proposed');
    }
    assert.equal(file.placements.length, coverage.scenes[sceneId].placements);
  }
  assert.equal(total, coverage.summary.placements);
});

test('code registry covers every catalog type with unique grammar-valid codes', () => {
  assert.equal(registry.entries.length, catalog.types.length);
  assert.equal(new Set(registry.entries.map((entry) => entry.code)).size, registry.entries.length);
  assert.equal(new Set(registry.entries.map((entry) => entry.assetId)).size, registry.entries.length);
  assert.equal(new Set(registry.entries.map((entry) => entry.key)).size, registry.entries.length);
  for (const entry of registry.entries) {
    assert.match(entry.code, BUSINESS_CODE_PATTERN);
    assert.ok(entry.code.startsWith(entry.category));
  }
  const typeById = new Map(catalog.types.map((type) => [type.id, type]));
  for (const entry of registry.entries) {
    const type = typeById.get(entry.assetId);
    assert.ok(type, entry.assetId);
    assert.equal(type.code, entry.code);
    assert.equal(type.name, entry.name);
    assert.equal(type.category, entry.category);
    assert.ok(Array.isArray(type.models));
  }
  assert.equal(catalog.types.filter((type) => type.fit).length > 0, true);
});

test('text evidence resolves to quoted source paragraphs and collation report matches candidates', () => {
  const expected = [
    ['Y1', '翠竹', 'text', 'chapter-040', 4],
    ['Y2', '西府海棠', 'text', 'chapter-017', 26],
    ['Y3', '異草', 'inferred', 'chapter-017', 18],
    ['Y4', '杏花', 'text', 'chapter-017', 13],
    ['Y4', '杏花', 'inferred', 'chapter-017', 11],
    ['Y8', '紅梅', 'text', 'chapter-050', 93],
    ['Y10', '桂花', 'text', 'chapter-038', 1],
    ['TB', '桂花', 'text', 'chapter-075', 8],
  ];
  for (const [courtyard, name, kind, chapterId, paragraph] of expected) {
    const entry = candidates.entries.find(
      (item) => item.courtyard === courtyard && item.name === name && item.kind === kind,
    );
    assert.ok(entry, `${courtyard} ${name} ${kind}`);
    const ref = entry.sourceRefs.find((item) => item.chapterId === chapterId && item.paragraphStart === paragraph);
    assert.ok(ref, `${courtyard} ${name} ${kind} resolves to ${chapterId}:${paragraph}`);
    const chapter = corpus.chapters.get(chapterId);
    assert.ok(chapter.paragraphs[paragraph - 1].includes(ref.quote), `${courtyard} ${name} quote is in the paragraph`);
  }
  const multiRef = candidates.entries.filter((entry) => entry.sourceRefs.length > 1);
  assert.ok(multiRef.length > 0);
  assert.equal(collationReport.summary.entries, candidates.entries.length);
  assert.equal(collationReport.summary.textEntries, candidates.entries.filter((entry) => entry.kind === 'text').length);
  assert.equal(collationReport.summary.inferredEntries, candidates.entries.filter((entry) => entry.kind === 'inferred').length);
  assert.ok(collationReport.doubtful.length > 0);
  assert.equal(
    collationReport.doubtful.every((entry) => entry.reason.length > 0 && entry.sample.length > 0),
    true,
  );
});

test('collation keeps text and inferred evidence separate and only direct alias mentions are text', () => {
  const ruleByName = new Map(COURTYARD_RULES.map((rule) => [rule.sceneId, rule]));
  for (const entry of candidates.entries.filter((item) => item.kind === 'text')) {
    const rule = ruleByName.get(entry.courtyard);
    assert.ok(rule, entry.courtyard);
    const aliases = rule.aliases.map((alias) => normalizeText(alias));
    for (const ref of entry.sourceRefs) {
      const paragraph = normalizeText(corpus.chapters.get(ref.chapterId).paragraphs[ref.paragraphStart - 1]);
      assert.ok(
        aliases.some((alias) => paragraph.includes(alias)),
        `${entry.courtyard} ${entry.name} text ref ${ref.chapterId}:${ref.paragraphStart} mentions an alias`,
      );
    }
  }
  for (const entry of candidates.entries) {
    for (const ref of entry.sourceRefs) {
      assert.ok(Number.isInteger(ref.paragraphStart) && ref.paragraphStart >= 1, entry.id);
      assert.ok(typeof ref.quote === 'string' && ref.quote.length > 0, entry.id);
    }
  }

  const refsOf = (courtyard, name, kind) =>
    candidates.entries
      .filter((item) => item.courtyard === courtyard && item.name === name && item.kind === kind)
      .flatMap((item) => item.sourceRefs.map((ref) => `${ref.chapterId}#${ref.paragraphStart}`));
  assert.deepEqual(refsOf('Y1', '翠竹', 'text'), ['chapter-040#4', 'chapter-040#5']);
  assert.deepEqual(refsOf('Y1', '翠竹', 'inferred'), ['chapter-017#7']);
  assert.deepEqual(refsOf('Y4', '杏花', 'text'), ['chapter-017#13']);
  assert.deepEqual(refsOf('Y4', '杏花', 'inferred'), ['chapter-017#11', 'chapter-017#12']);
  assert.deepEqual(refsOf('Y15', '柳', 'text'), ['chapter-058#8']);
  assert.deepEqual(refsOf('Y15', '柳', 'inferred'), ['chapter-017#6']);
  assert.deepEqual(refsOf('Y2', '薔薇', 'text'), ['chapter-031#7']);
  assert.deepEqual(refsOf('Y2', '薔薇', 'inferred'), ['chapter-017#27']);
  assert.deepEqual(refsOf('Y16', '柳', 'text'), []);
  assert.deepEqual(refsOf('Y16', '柳', 'inferred'), []);

  const textFrom = (courtyard, name) =>
    candidates.entries.find((item) => item.courtyard === courtyard && item.name === name && item.kind === 'text');
  assert.ok(textFrom('Y2', '西府海棠')?.sourceRefs.some((ref) => ref.chapterId === 'chapter-017' && ref.paragraphStart === 26));
  assert.ok(textFrom('Y2', '碧桃')?.sourceRefs.some((ref) => ref.chapterId === 'chapter-017' && ref.paragraphStart === 26));
  assert.ok(textFrom('Y11', '槿籬')?.sourceRefs.some((ref) => ref.chapterId === 'chapter-049' && ref.paragraphStart === 19));
  assert.ok(textFrom('Y11', '竹牖')?.sourceRefs.some((ref) => ref.chapterId === 'chapter-049' && ref.paragraphStart === 19));

  assert.equal(collationReport.courtyards.JY.entries, 0);
  assert.ok(
    collationReport.ambiguous.some(
      (item) => item.courtyard === 'JY' && item.name === '桂花' && item.chapterId === 'chapter-075' && item.paragraph === 8,
    ),
  );
  for (const rule of COURTYARD_RULES) {
    assert.ok(collationReport.courtyards[rule.sceneId].aliasHits > 0, `${rule.sceneId} has a corpus alias hit`);
  }
  const willow = catalog.types.find((type) => type.name === '柳');
  assert.ok(willow);
  assert.equal(willow.basis.kind, 'text');
  assert.equal(
    willow.basis.sourceRefs.some((ref) => ref.chapterId === 'chapter-027' && ref.paragraphStart === 4),
    false,
  );
});

test('validation rejects a dangling assetId', () => {
  const file = clone(validPlacementFile('Y2'));
  file.placements[0].assetId = 'asset-not-in-catalog';
  const errors = validatePlacementFile(file, { fileName: 'Y2.json', catalog, bounds: bounds.get('Y2'), corpus, schemas });
  assert.ok(errors.some((error) => error.includes('does not exist in the asset catalog')));
});

test('validation rejects text evidence without sourceRefs', () => {
  const file = clone(validPlacementFile('Y2'));
  file.placements[0].basis = { kind: 'text', sourceRefs: [] };
  const errors = validatePlacementFile(file, { fileName: 'Y2.json', catalog, bounds: bounds.get('Y2'), corpus, schemas });
  assert.ok(errors.some((error) => error.includes('sourceRefs') || error.includes('oneOf')));
  assert.ok(validateEvidence({ kind: 'text' }, corpus).some((error) => error.includes('sourceRefs')));
});

test('validation rejects coordinates outside local_core', () => {
  const file = clone(validPlacementFile('Y2'));
  file.placements[0].position.x = 999;
  const errors = validatePlacementFile(file, { fileName: 'Y2.json', catalog, bounds: bounds.get('Y2'), corpus, schemas });
  assert.ok(errors.some((error) => error.includes('outside local_core')));
});

test('validation rejects duplicate placement IDs and duplicate catalog IDs', () => {
  const file = clone(validPlacementFile('Y2'));
  file.placements.push(clone(file.placements[0]));
  const errors = validatePlacementFile(file, { fileName: 'Y2.json', catalog, bounds: bounds.get('Y2'), corpus, schemas });
  assert.ok(errors.some((error) => error.includes('duplicates')));

  const brokenCatalog = clone(catalog);
  brokenCatalog.types.push(clone(brokenCatalog.types[0]));
  const catalogErrors = validateCatalog(brokenCatalog, { schemas });
  assert.ok(catalogErrors.some((error) => error.includes('duplicates')));
});

const gardenConfig = gardenFrameConfig(masterPlan);
const validGardenFile = () => ({
  schemaVersion: 1,
  sceneId: 'garden',
  frame: 'garden',
  placements: [
    {
      id: 'placement-garden-test-001',
      assetId: 'asset-rock-003',
      locationId: 'location-garden-terrain',
      position: { x: 300, y: 250, z: 0 },
      rotationY: 0,
      basis: {
        kind: 'fill',
        reference: 'docs/garden-plan/v0.5/园_定稿包/总平面/总平面_数据.json#/water/0',
        reason: 'Garden-frame placement validation fixture referencing the master plan data.',
      },
      status: 'proposed',
    },
  ],
});

test('validation rejects a placement file without frame or with mismatched scene and frame', () => {
  const file = clone(validPlacementFile('Y2'));
  delete file.frame;
  const errors = validatePlacementFile(file, { fileName: 'Y2.json', catalog, bounds: bounds.get('Y2'), corpus, schemas });
  assert.ok(errors.some((error) => error.includes('frame')));

  const gardenFrame = clone(validPlacementFile('Y2'));
  gardenFrame.frame = 'garden';
  const gardenErrors = validatePlacementFile(gardenFrame, {
    fileName: 'Y2.json', catalog, bounds: bounds.get('Y2'), garden: gardenConfig, corpus, schemas,
  });
  assert.ok(gardenErrors.some((error) => error.includes('frame') && error.includes('garden')));

  const gardenScene = clone(validPlacementFile('Y2'));
  gardenScene.sceneId = 'garden';
  const sceneErrors = validatePlacementFile(gardenScene, {
    fileName: 'Y2.json', catalog, garden: gardenConfig, corpus, schemas,
  });
  assert.ok(sceneErrors.some((error) => error.includes('sceneId') && error.includes('garden')));
});

test('validation accepts garden-frame placements inside the boundary and outside every local_core', () => {
  const file = validGardenFile();
  assert.deepEqual(validateSchema(schemas.placement, file), []);
  assert.deepEqual(
    validatePlacementFile(file, {
      fileName: 'garden.json', catalog, garden: gardenConfig, corpus, schemas, root: ROOT,
    }),
    [],
  );

  const waterSurface = validGardenFile();
  waterSurface.placements[0].position = { x: 300, y: 250, z: -0.4 };
  assert.deepEqual(
    validatePlacementFile(waterSurface, {
      fileName: 'garden.json', catalog, garden: gardenConfig, corpus, schemas, root: ROOT,
    }),
    [],
  );
});

test('validation rejects garden-frame placements outside the boundary, inside a local_core, below the pond bed, or mislabeled', () => {
  const outsideBoundary = validGardenFile();
  outsideBoundary.placements[0].position = { x: 10, y: 100, z: 0 };
  const outsideErrors = validatePlacementFile(outsideBoundary, {
    fileName: 'garden.json', catalog, garden: gardenConfig, corpus, schemas, root: ROOT,
  });
  assert.ok(outsideErrors.some((error) => error.includes('outside the master plan boundary')));

  const insideCore = validGardenFile();
  insideCore.placements[0].position = { x: 175, y: 80, z: 0 };
  const coreErrors = validatePlacementFile(insideCore, {
    fileName: 'garden.json', catalog, garden: gardenConfig, corpus, schemas, root: ROOT,
  });
  assert.ok(coreErrors.some((error) => error.includes('local_core') && error.includes('Y2')));

  const belowPondBed = validGardenFile();
  belowPondBed.placements[0].position = { x: 300, y: 250, z: -1.21 };
  const datumErrors = validatePlacementFile(belowPondBed, {
    fileName: 'garden.json', catalog, garden: gardenConfig, corpus, schemas, root: ROOT,
  });
  assert.ok(datumErrors.some((error) => error.includes('pond bed')));

  const wrongFileName = validGardenFile();
  const nameErrors = validatePlacementFile(wrongFileName, {
    fileName: 'Y2.json', catalog, garden: gardenConfig, corpus, schemas, root: ROOT,
  });
  assert.ok(nameErrors.some((error) => error.includes('does not match the file name')));

  const missingConfigErrors = validatePlacementFile(validGardenFile(), {
    fileName: 'garden.json', catalog, corpus, schemas, root: ROOT,
  });
  assert.ok(missingConfigErrors.some((error) => error.includes('requires the master plan boundary')));
});

test('validation rejects an unknown frame value in garden and courtyard files', () => {
  for (const fileName of ['garden.json', 'Y2.json']) {
    const file = clone(fileName === 'garden.json' ? validGardenFile() : validPlacementFile('Y2'));
    file.frame = 'world';
    const errors = validatePlacementFile(file, {
      fileName, catalog, bounds: bounds.get('Y2'), garden: gardenConfig, corpus, schemas, root: ROOT,
    });
    assert.ok(errors.some((error) => error.includes('frame') && error.includes('world')), `${fileName} unknown frame`);
  }
});

test('validation rejects garden-frame files missing required list or placement fields', () => {
  const gardenOptions = {
    fileName: 'garden.json', catalog, garden: gardenConfig, corpus, schemas, root: ROOT,
  };
  for (const field of ['schemaVersion', 'sceneId', 'frame', 'placements']) {
    const file = validGardenFile();
    delete file[field];
    const errors = validatePlacementFile(file, gardenOptions);
    assert.ok(errors.length > 0, `missing ${field} must be rejected`);
  }
  for (const field of ['id', 'assetId', 'locationId', 'position', 'rotationY', 'basis', 'status']) {
    const file = validGardenFile();
    delete file.placements[0][field];
    const errors = validatePlacementFile(file, gardenOptions);
    assert.ok(errors.length > 0, `missing placement ${field} must be rejected`);
  }
});

test('validation rejects garden-frame placements with dangling assetId or invalid evidence', () => {
  const gardenOptions = {
    fileName: 'garden.json', catalog, garden: gardenConfig, corpus, schemas, root: ROOT,
  };
  const dangling = validGardenFile();
  dangling.placements[0].assetId = 'asset-not-in-catalog';
  assert.ok(
    validatePlacementFile(dangling, gardenOptions).some((error) => error.includes('does not exist in the asset catalog')),
  );

  const fillWithoutReference = validGardenFile();
  fillWithoutReference.placements[0].basis = { kind: 'fill', reason: 'missing reference' };
  const referenceErrors = validatePlacementFile(fillWithoutReference, gardenOptions);
  assert.ok(referenceErrors.some((error) => error.includes('reference')));

  const fillWithoutReason = validGardenFile();
  fillWithoutReason.placements[0].basis = { kind: 'fill', reference: '《長物志》' };
  const reasonErrors = validatePlacementFile(fillWithoutReason, gardenOptions);
  assert.ok(reasonErrors.some((error) => error.includes('reason')));

  const textWithoutRefs = validGardenFile();
  textWithoutRefs.placements[0].basis = { kind: 'text', sourceRefs: [] };
  const refsErrors = validatePlacementFile(textWithoutRefs, gardenOptions);
  assert.ok(refsErrors.some((error) => error.includes('sourceRefs')));

  const textWithBadQuote = validGardenFile();
  textWithBadQuote.placements[0].basis = {
    kind: 'text',
    sourceRefs: [
      { sourceId: 'source-wikisource-hongloumeng', chapterId: 'chapter-017', paragraphStart: 7, quote: 'not in the corpus' },
    ],
  };
  const quoteErrors = validatePlacementFile(textWithBadQuote, gardenOptions);
  assert.ok(quoteErrors.some((error) => error.includes('quote was not found')));
});

test('validation rejects fill evidence without reference or reason and text evidence with missing quote', () => {
  const missingFill = clone(validPlacementFile('Y2'));
  missingFill.placements[0].basis = { kind: 'fill' };
  const fillErrors = validatePlacementFile(missingFill, {
    fileName: 'Y2.json', catalog, bounds: bounds.get('Y2'), corpus, schemas,
  });
  assert.ok(fillErrors.length > 0);
  assert.ok(validateEvidence({ kind: 'fill' }, corpus).some((error) => error.includes('reference')));
  assert.ok(
    validateEvidence({ kind: 'fill', reference: '《長物志》' }, corpus).some((error) => error.includes('reason')),
  );

  const badQuote = {
    kind: 'text',
    sourceRefs: [
      { sourceId: 'source-wikisource-hongloumeng', chapterId: 'chapter-017', paragraphStart: 7, quote: 'not in the corpus' },
    ],
  };
  assert.ok(validateEvidence(badQuote, corpus).some((error) => error.includes('quote was not found')));

  const missingQuote = {
    kind: 'text',
    sourceRefs: [{ sourceId: 'source-wikisource-hongloumeng', chapterId: 'chapter-017', paragraphStart: 7 }],
  };
  assert.ok(validateEvidence(missingQuote, corpus).some((error) => error.includes('quote is required')));
  const schemaMissingQuote = validateSchema(schemas.placement, {
    ...clone(validPlacementFile('Y2')),
    placements: [
      {
        ...clone(validPlacementFile('Y2').placements[0]),
        basis: { kind: 'text', sourceRefs: missingQuote.sourceRefs },
      },
    ],
  });
  assert.ok(schemaMissingQuote.length > 0);

  const outOfRange = {
    kind: 'text',
    sourceRefs: [
      { sourceId: 'source-wikisource-hongloumeng', chapterId: 'chapter-017', paragraphStart: 999, quote: '翠竹' },
    ],
  };
  assert.ok(validateEvidence(outOfRange, corpus).some((error) => error.includes('outside chapter')));

  const inferredEndOnly = {
    kind: 'inferred',
    reasoning: 'reason',
    sourceRefs: [
      { sourceId: 'source-wikisource-hongloumeng', chapterId: 'chapter-017', paragraphEnd: 7, quote: '翠竹' },
    ],
  };
  const inferredErrors = validateEvidence(inferredEndOnly, corpus);
  assert.ok(inferredErrors.some((error) => error.includes('paragraphStart is required')));
  assert.ok(inferredErrors.some((error) => error.includes('quote requires paragraphStart')));
  const inferredOutOfRange = {
    kind: 'inferred',
    reasoning: 'reason',
    sourceRefs: [{ sourceId: 'source-wikisource-hongloumeng', chapterId: 'chapter-017', paragraphEnd: 999 }],
  };
  assert.ok(validateEvidence(inferredOutOfRange, corpus).some((error) => error.includes('outside chapter')));

  const badKind = validateSchema(schemas.placement, {
    ...clone(validPlacementFile('Y2')),
    placements: [
      {
        ...clone(validPlacementFile('Y2').placements[0]),
        basis: { kind: 'text', reference: '《長物志》', reason: 'reason' },
      },
    ],
  });
  assert.ok(badKind.length > 0);
});

test('candidate reference tables in both fill-rule languages are accepted fill references', () => {
  for (const relative of ['docs/asset-fill-rules.md', 'docs/asset-fill-rules.zh.md']) {
    const heading = relative.endsWith('.zh.md') ? '## 参照候选' : '## Candidate references';
    const lines = fs.readFileSync(path.join(ROOT, relative), 'utf8').split('\n');
    const start = lines.indexOf(heading);
    assert.ok(start >= 0, `${relative} heading`);
    let count = 0;
    for (let index = start + 1; index < lines.length && !lines[index].startsWith('## '); index += 1) {
      const line = lines[index];
      if (!line.startsWith('|') || /^\|\s*---/u.test(line)) continue;
      const cell = line.split('|')[1].trim();
      if (cell === 'Reference' || cell === '参照') continue;
      const match = cell.match(/^`([^`]+)`$/u);
      assert.ok(match, `${relative} reference cell must be inline code: ${cell}`);
      assert.deepEqual(validateFillReference(match[1], ROOT), [], `${relative} ${match[1]}`);
      count += 1;
    }
    assert.equal(count, 6, `${relative} candidate reference rows`);
  }
});

test('prerequisite decisions cite v0.5 bridge, roof, and name-only facts accurately', () => {
  const courtyard = (file) => readJson(ROOT, `docs/garden-plan/v0.5/园_定稿包/院落/${file}`);
  const y10 = courtyard('Y10_藕香榭_数据.json');
  const y16 = courtyard('Y16_滴翠亭_数据.json');
  assert.equal(y10.bridges.filter(([name]) => name === '竹桥').length, 3);
  assert.equal(y10.bridges.some(([name]) => name === '曲桥'), false);
  assert.equal(y16.bridges.filter(([name]) => name === '曲桥').length, 7);
  assert.equal(JSON.stringify(courtyard('Y2_怡红院_数据.json')).includes('卷棚'), false);
  assert.equal(JSON.stringify(courtyard('Y3_蘅芜苑_数据.json')).includes('卷棚'), true);
  assert.equal(JSON.stringify(courtyard('Y13_凹晶溪馆_数据.json')).includes('卷棚'), true);

  const finalization = fs.readFileSync(
    path.join(ROOT, 'docs/garden-plan/v0.5/文稿/定稿记录_v0.5.md'),
    'utf8',
  );
  assert.match(finalization, /boat dock/);
  assert.match(finalization, /Aunt Xue's new residence/);
  for (const relative of ['docs/asset-prerequisite-decisions.md', 'docs/asset-prerequisite-decisions.zh.md']) {
    const text = fs.readFileSync(path.join(ROOT, relative), 'utf8');
    assert.equal(text.includes('Y10 `bridges` 曲桥'), false, `${relative} wrong bridge source`);
    assert.equal(text.includes('Y10 `bridges` 中的曲桥'), false, `${relative} wrong bridge source`);
    assert.equal(text.includes('Y2/Y3/Y13 卷棚'), false, `${relative} wrong Y2 roof attribution`);
    if (relative.endsWith('.zh.md')) {
      assert.equal(text.includes('Y10 `bridges` 中的竹桥'), true, `${relative} missing Y10 竹桥 source`);
    } else {
      assert.equal(text.includes('Y10 `bridges` 竹桥'), true, `${relative} missing Y10 竹桥 source`);
    }
  }
});

test('type dimension rules define unique expected heights for TB rock and variable-r Y1 trees', () => {
  const courtyard = (file) => readJson(ROOT, `docs/garden-plan/v0.5/园_定稿包/院落/${file}`);
  const y12 = courtyard('Y12_嘉荫堂凸碧山庄_数据.json');
  const y1 = courtyard('Y1_潇湘馆_数据.json');
  const catalogTypes = readJson(ROOT, ASSET_DATA_PATHS.catalog).types;
  const catalogType = (id) => catalogTypes.find((type) => type.id === id);

  const rock = y12.furniture[22];
  const rockType = catalogType('asset-rock-008');
  assert.deepEqual({ name: rock.name, r: rock.r }, { name: '山石', r: 1.3 });
  assert.equal(rock.h, undefined);
  assert.equal(rock.outline, undefined);
  assert.deepEqual(rockType.nominalSize, { radius: 1.8, height: 2.2 });
  const tbPlacements = readJson(ROOT, `${ASSET_DATA_PATHS.placementsDirectory}/TB.json`).placements;
  const rockPlacement = tbPlacements.find((placement) => placement.id === 'placement-tb-furniture-023');
  assert.equal(rockPlacement.assetId, 'asset-rock-008');
  assert.equal(rockPlacement.basis.reference.endsWith('#/furniture/22'), true);
  assert.deepEqual(
    { footprint: 2 * rock.r, height: rockType.nominalSize.height },
    { footprint: 2.6, height: 2.2 },
  );

  const pearType = catalogType('asset-plant-013');
  assert.deepEqual(pearType.nominalSize, { radius: 2 });
  const pears = y1.trees
    .filter(([name]) => name === '梨树')
    .map(([, , , radius]) => ({ r: radius, footprint: 2 * radius, height: Math.max(2 * radius, 2.5) }));
  assert.deepEqual(pears, [
    { r: 2, footprint: 4, height: 4 },
    { r: 1.5, footprint: 3, height: 3 },
  ]);

  const bananaType = catalogType('asset-plant-037');
  assert.deepEqual(bananaType.nominalSize, { radius: 1.3, width: 10, depth: 10 });
  const bananas = y1.trees
    .filter(([name]) => name === '芭蕉')
    .map(([, , , radius]) => ({ r: radius, footprint: 2 * radius, height: Math.max(2 * radius, 2.5) }));
  assert.deepEqual(bananas, [
    { r: 1.3, footprint: 2.6, height: 2.6 },
    { r: 1.1, footprint: 2.2, height: 2.5 },
  ]);

  for (const relative of ['docs/asset-prerequisite-decisions.md', 'docs/asset-prerequisite-decisions.zh.md']) {
    const text = fs.readFileSync(path.join(ROOT, relative), 'utf8');
    assert.ok(text.includes('placement-tb-furniture-023'), `${relative} missing TB rock example`);
    assert.ok(text.includes('2.6 m') && text.includes('2.2 m'), `${relative} missing TB rock expected values`);
    assert.ok(text.includes('4.0 m') && text.includes('3.0 m'), `${relative} missing Y1 pear expected values`);
    assert.ok(text.includes('2.6 m') && text.includes('2.5 m'), `${relative} missing Y1 banana expected values`);
    assert.equal(text.includes('only without instance data'), false, `${relative} fallback conflict`);
    assert.equal(text.includes('只在没有实例数据时'), false, `${relative} fallback conflict`);
  }
});

test('validation resolves fill references and rejects dangling paths, pointers, and malformed citations', () => {
  const file = clone(validPlacementFile('Y2'));
  assert.ok(file.placements[0].basis.kind === 'fill');
  assert.deepEqual(validateFillReference(file.placements[0].basis.reference, ROOT), []);
  assert.deepEqual(validateFillReference('《長物志》', ROOT), []);

  const missingFile = clone(file);
  missingFile.placements[0].basis.reference = 'docs/does/not/exist.json#/foo/0';
  assert.ok(
    validatePlacementFile(missingFile, { fileName: 'Y2.json', catalog, bounds: bounds.get('Y2'), corpus, schemas, root: ROOT })
      .some((error) => error.includes('does not exist')),
  );

  const missingPointer = clone(file);
  missingPointer.placements[0].basis.reference =
    'docs/garden-plan/v0.5/园_定稿包/院落/Y2_怡红院_数据.json#/furniture/9999';
  assert.ok(
    validatePlacementFile(missingPointer, { fileName: 'Y2.json', catalog, bounds: bounds.get('Y2'), corpus, schemas, root: ROOT })
      .some((error) => error.includes('does not resolve')),
  );

  assert.ok(validateFillReference('doc', ROOT).some((error) => error.includes('workspace-relative path')));
  assert.ok(validateFillReference('docs/nonexistent.md', ROOT).some((error) => error.includes('does not exist')));
  assert.ok(validateFillReference('../outside.json', ROOT).some((error) => error.includes('inside the repository')));
});

test('validation rejects corrupted catalog evidence against the corpus', () => {
  const brokenCatalog = clone(catalog);
  const type = brokenCatalog.types.find((item) => item.basis.kind === 'text');
  assert.ok(type);
  type.basis.sourceRefs[0] = {
    sourceId: 'source-wikisource-hongloumeng',
    chapterId: 'chapter-120',
    paragraphStart: 1,
    quote: 'NOT IN CORPUS',
  };
  const errors = validateCatalog(brokenCatalog, { schemas, registry, corpus, root: ROOT });
  assert.ok(errors.some((error) => error.includes('quote was not found')));
  assert.ok(validateCatalog(brokenCatalog, { schemas, registry, corpus, root: ROOT }).length > 0);
});

test('validation rejects registry corruption and incomplete opening fit rules', () => {
  const brokenRegistry = clone(registry);
  brokenRegistry.entries[0].code = '窗1-01-01a';
  assert.ok(validateRegistry(brokenRegistry, { catalog }).some((error) => error.includes('business code grammar')));

  const duplicateRegistry = clone(registry);
  duplicateRegistry.entries.push(clone(duplicateRegistry.entries[0]));
  assert.ok(validateRegistry(duplicateRegistry, { catalog }).some((error) => error.includes('duplicates')));

  const missingKey = clone(registry);
  delete missingKey.entries[0].key;
  assert.ok(validateRegistry(missingKey, { catalog }).some((error) => error.includes('key is required')));

  const duplicateKey = clone(registry);
  duplicateKey.entries[1].key = duplicateKey.entries[2].key;
  assert.ok(validateRegistry(duplicateKey, { catalog }).some((error) => error.includes('key duplicates')));

  const missingEntry = clone(registry);
  missingEntry.entries = missingEntry.entries.slice(1);
  assert.ok(validateRegistry(missingEntry, { catalog }).some((error) => error.includes('missing a registry entry')));

  const catalogWithoutFits = clone(catalog);
  catalogWithoutFits.types = catalogWithoutFits.types.filter((type) => !type.fit);
  assert.ok(validateFitCoverage({ root: ROOT, catalog: catalogWithoutFits }).some((error) => error.includes('no matching fit rule')));
});

test('validation rejects incomplete collation output', () => {
  const brokenReport = clone(collationReport);
  brokenReport.summary.textEntries += 1;
  assert.ok(validateCollation(candidates, brokenReport, corpus).some((error) => error.includes('textEntries')));

  const brokenCandidates = clone(candidates);
  brokenCandidates.entries[0].kind = 'text';
  brokenCandidates.entries[0].sourceRefs = [];
  assert.ok(validateCollation(brokenCandidates, collationReport, corpus).some((error) => error.includes('sourceRefs')));
});

function copyDirectory(source, destination) {
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      copyDirectory(from, to);
    } else if (entry.isSymbolicLink()) {
      fs.symlinkSync(fs.readlinkSync(from), to);
    } else {
      fs.copyFileSync(from, to);
    }
  }
}

function createDatasetFixture(t) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'gvg-asset-dataset-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  copyDirectory(path.join(ROOT, 'data'), path.join(temp, 'data'));
  copyDirectory(
    path.join(ROOT, 'docs/garden-plan/v0.5/园_定稿包'),
    path.join(temp, 'docs/garden-plan/v0.5/园_定稿包'),
  );
  return temp;
}

test('validateDataset rejects a catalog with invalid evidence in a repository copy', (t) => {
  const temp = createDatasetFixture(t);
  const catalogPath = path.join(temp, ASSET_DATA_PATHS.catalog);
  const broken = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const type = broken.types.find((item) => item.basis.kind === 'text');
  type.basis.sourceRefs[0] = {
    sourceId: 'source-wikisource-hongloumeng',
    chapterId: 'chapter-120',
    paragraphStart: 1,
    quote: 'NOT IN CORPUS',
  };
  fs.writeFileSync(catalogPath, `${JSON.stringify(broken, null, 2)}\n`, 'utf8');
  const errors = validateDataset(temp);
  assert.ok(errors.some((error) => error.includes('quote was not found')));
});

test('validateDataset rejects an extra placement file for an unknown scene such as Y12', (t) => {
  const temp = createDatasetFixture(t);
  const extra = clone(validPlacementFile('Y2'));
  extra.sceneId = 'Y12';
  extra.placements = [
    {
      ...extra.placements[0],
      id: 'placement-y12-furniture-001',
      position: { x: 99999, y: 99999, z: 0 },
      basis: { kind: 'fill', reference: 'anywhere', reason: 'invalid' },
    },
  ];
  fs.writeFileSync(
    path.join(temp, ASSET_DATA_PATHS.placementsDirectory, 'Y12.json'),
    `${JSON.stringify(extra, null, 2)}\n`,
    'utf8',
  );
  const errors = validateDataset(temp);
  assert.ok(errors.some((error) => error.includes('not a scene in the v0.5 master plan')));
  assert.ok(errors.some((error) => error.includes('Y12.json')));
});

test('validateDataset rejects dangling fill references in placements', (t) => {
  const temp = createDatasetFixture(t);
  const placementPath = path.join(temp, ASSET_DATA_PATHS.placementsDirectory, 'Y2.json');
  const broken = JSON.parse(fs.readFileSync(placementPath, 'utf8'));
  broken.placements[0].basis.reference = 'docs/does/not/exist.json#/foo/0';
  fs.writeFileSync(placementPath, `${JSON.stringify(broken, null, 2)}\n`, 'utf8');
  const errors = validateDataset(temp);
  assert.ok(errors.some((error) => error.includes('does not exist')));
});

test('validateDataset accepts an optional garden placement file and rejects duplicate IDs across files', (t) => {
  const temp = createDatasetFixture(t);
  const gardenPath = path.join(temp, ASSET_DATA_PATHS.placementsDirectory, 'garden.json');
  const gardenFile = validGardenFile();
  fs.writeFileSync(gardenPath, `${JSON.stringify(gardenFile, null, 2)}\n`, 'utf8');
  assert.deepEqual(validateDataset(temp), []);

  const sceneFile = JSON.parse(fs.readFileSync(path.join(temp, ASSET_DATA_PATHS.placementsDirectory, 'Y2.json'), 'utf8'));
  gardenFile.placements[0].id = sceneFile.placements[0].id;
  fs.writeFileSync(gardenPath, `${JSON.stringify(gardenFile, null, 2)}\n`, 'utf8');
  const errors = validateDataset(temp);
  assert.ok(errors.some((error) => error.includes('duplicates')));
});

test('validation reports missing inputs cleanly', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'gvg-asset-missing-'));
  try {
    const errors = validateDataset(temp);
    assert.ok(errors.length > 0);
    assert.ok(errors[0].includes('failed to load repository inputs'));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('checked-in asset data files are present for every milestone path', () => {
  for (const relativePath of [
    SCHEMA_PATHS.catalog,
    SCHEMA_PATHS.placement,
    ASSET_DATA_PATHS.catalog,
    ASSET_DATA_PATHS.registry,
    ASSET_DATA_PATHS.candidates,
    ASSET_DATA_PATHS.collationReport,
    ASSET_DATA_PATHS.placementCoverage,
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, relativePath)), relativePath);
  }
});
