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
  readJson,
  sceneBounds,
  validateCatalog,
  validateCollation,
  validateDataset,
  validateEvidence,
  validateFitCoverage,
  validatePlacementFile,
  validateRegistry,
  validateSchema,
} from '../asset-data.mjs';
import { buildCatalog } from '../build-asset-catalog.mjs';
import { extractCollation } from '../extract-asset-evidence.mjs';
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
    assert.deepEqual(schema.$defs.Evidence.oneOf.length, 3);
    assert.deepEqual(schema.$defs.Status.enum, ['proposed', 'blockout', 'in_review', 'production', 'retired']);
  }
  assert.deepEqual(schemas.placement.required, ['schemaVersion', 'sceneId', 'frame', 'placements']);
  assert.deepEqual(schemas.placement.$defs.Placement.required, [
    'id', 'assetId', 'locationId', 'position', 'rotationY', 'basis', 'status',
  ]);
  assert.deepEqual(schemas.catalog.$defs.AssetType.properties.code.$ref, '#/$defs/BusinessCode');
});

test('checked-in asset data passes schema, cross-reference, evidence, coordinate, and fit validation', () => {
  assert.deepEqual(validateDataset(ROOT), []);
  assert.deepEqual(validateCatalog(catalog, { schemas, registry }), []);
  assert.deepEqual(validateRegistry(registry, { catalog }), []);
  assert.deepEqual(validateFitCoverage({ root: ROOT, catalog }), []);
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
    ['Y1', '翠竹', 'chapter-040', 4],
    ['Y2', '西府海棠', 'chapter-017', 26],
    ['Y3', '異草', 'chapter-017', 18],
    ['Y4', '杏花', 'chapter-017', 11],
    ['Y8', '紅梅', 'chapter-050', 93],
    ['Y10', '桂花', 'chapter-038', 1],
  ];
  for (const [courtyard, name, chapterId, paragraph] of expected) {
    const entry = candidates.entries.find((item) => item.courtyard === courtyard && item.name === name);
    assert.ok(entry, `${courtyard} ${name}`);
    const ref = entry.sourceRefs.find((item) => item.chapterId === chapterId && item.paragraphStart === paragraph);
    assert.ok(ref, `${courtyard} ${name} resolves to ${chapterId}:${paragraph}`);
    const chapter = corpus.chapters.get(chapterId);
    assert.ok(chapter.paragraphs[paragraph - 1].includes(ref.quote), `${courtyard} ${name} quote is in the paragraph`);
  }
  const coral = candidates.entries.filter((entry) => entry.sourceRefs.length > 1);
  assert.ok(coral.length > 0);
  assert.equal(collationReport.summary.entries, candidates.entries.length);
  assert.equal(collationReport.summary.textEntries, candidates.entries.filter((entry) => entry.kind === 'text').length);
  assert.equal(collationReport.summary.inferredEntries, candidates.entries.filter((entry) => entry.kind === 'inferred').length);
  assert.ok(collationReport.doubtful.length > 0);
  assert.equal(
    collationReport.doubtful.every((entry) => entry.reason.length > 0 && entry.sample.length > 0),
    true,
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

test('validation rejects a placement file without frame', () => {
  const file = clone(validPlacementFile('Y2'));
  delete file.frame;
  const errors = validatePlacementFile(file, { fileName: 'Y2.json', catalog, bounds: bounds.get('Y2'), corpus, schemas });
  assert.ok(errors.some((error) => error.includes('frame')));
});

test('validation rejects fill evidence without reference or reason and text evidence with missing quote', () => {
  const missingFill = clone(validPlacementFile('Y2'));
  missingFill.placements[0].basis = { kind: 'fill' };
  const fillErrors = validatePlacementFile(missingFill, {
    fileName: 'Y2.json', catalog, bounds: bounds.get('Y2'), corpus, schemas,
  });
  assert.ok(fillErrors.length > 0);
  assert.ok(validateEvidence({ kind: 'fill' }, corpus).some((error) => error.includes('reference')));
  assert.ok(validateEvidence({ kind: 'fill', reference: 'doc' }, corpus).some((error) => error.includes('reason')));

  const badQuote = {
    kind: 'text',
    sourceRefs: [
      { sourceId: 'source-wikisource-hongloumeng', chapterId: 'chapter-017', paragraphStart: 7, quote: 'not in the corpus' },
    ],
  };
  assert.ok(validateEvidence(badQuote, corpus).some((error) => error.includes('quote was not found')));

  const outOfRange = {
    kind: 'text',
    sourceRefs: [
      { sourceId: 'source-wikisource-hongloumeng', chapterId: 'chapter-017', paragraphStart: 999, quote: '翠竹' },
    ],
  };
  assert.ok(validateEvidence(outOfRange, corpus).some((error) => error.includes('outside chapter')));

  const badKind = validateSchema(schemas.placement, {
    ...clone(validPlacementFile('Y2')),
    placements: [
      {
        ...clone(validPlacementFile('Y2').placements[0]),
        basis: { kind: 'text', reference: 'doc', reason: 'reason' },
      },
    ],
  });
  assert.ok(badKind.length > 0);
});

test('validation rejects registry corruption and incomplete opening fit rules', () => {
  const brokenRegistry = clone(registry);
  brokenRegistry.entries[0].code = '窗1-01-01a';
  assert.ok(validateRegistry(brokenRegistry, { catalog }).some((error) => error.includes('business code grammar')));

  const duplicateRegistry = clone(registry);
  duplicateRegistry.entries.push(clone(duplicateRegistry.entries[0]));
  assert.ok(validateRegistry(duplicateRegistry, { catalog }).some((error) => error.includes('duplicates')));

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
