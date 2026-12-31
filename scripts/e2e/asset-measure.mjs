#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { startStaticServer } from './static-server.mjs';
import { describeHost, launchInstalledBrowser } from './browser.mjs';
import { Diagnostics, jsonSafe, printUsage, round, writeReport } from './checks.mjs';
import {
  courtyardLod0ExportSetChecks,
  distanceToBounds,
  evaluateMeasurementGates,
  evaluateReferenceMachine,
  frameBudgetChecks,
  frameRateWithinFloor,
  parseMeasureManifest,
  provenanceComplete,
  residencyForDistance,
  resolveLodFile,
  terrainSharedTextureCheck,
  unitBudgetChecks,
} from '../../src/measure/rules.js';

const ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const DIST = path.join(ROOT, 'dist');
const ARTIFACTS = path.join(ROOT, 'test-results');
const REPORT_FILE = 'asset-measure-report.json';
const FIXTURE_DIR = path.join(ARTIFACTS, 'measure-fixture');
const DEFAULT_MANIFEST = '/measurement/manifest.json';
const VIEWPORT = { width: 1920, height: 1080 };
const DEFAULT_SAMPLE_MS = 1200;
const REFERENCE_MACHINE = {
  cpu: 'Intel Core i5-12490F',
  gpu: 'NVIDIA GeForce RTX 3060',
  viewport: '1920x1080',
  webgl: 'hardware',
};
const MISSING_DEPENDENCIES = [
  {
    issue: '#97',
    dependency: 'Shared base terrain and water artifacts under blender/base/ with runtime glb exports and a measurement manifest',
  },
  {
    issue: '#99',
    dependency: 'Y2 pilot courtyard glb exports (LOD files) under public/models/ or a staged measurement directory',
  },
  {
    issue: '#101',
    dependency: 'Derived runtime terrain cells, courtyard chunk partitions, and their manifest',
  },
];

function parseOptions(argv) {
  let channel = process.env.GVG_E2E_BROWSER ?? 'edge';
  let manifestUrl = null;
  let fixture = false;
  let sampleMs = DEFAULT_SAMPLE_MS;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--browser' && argv[index + 1]) {
      channel = argv[index + 1];
      index += 1;
    } else if (arg.startsWith('--browser=')) {
      channel = arg.slice('--browser='.length);
    } else if (arg === '--manifest' && argv[index + 1]) {
      manifestUrl = argv[index + 1];
      index += 1;
    } else if (arg.startsWith('--manifest=')) {
      manifestUrl = arg.slice('--manifest='.length);
    } else if (arg === '--fixture') {
      fixture = true;
    } else if (arg === '--sample-ms' && argv[index + 1]) {
      sampleMs = Number(argv[index + 1]);
      index += 1;
    } else if (arg.startsWith('--sample-ms=')) {
      sampleMs = Number(arg.slice('--sample-ms='.length));
    } else if (arg === '--help' || arg === '-h') {
      return { help: true };
    }
  }
  if (channel !== 'edge' && channel !== 'chrome') {
    throw new Error('Unsupported browser "' + channel + '". Use --browser=edge or --browser=chrome.');
  }
  if (!(sampleMs > 0)) sampleMs = DEFAULT_SAMPLE_MS;
  return { channel, manifestUrl, fixture, sampleMs, help: false };
}

function printHelp() {
  printUsage('scripts/e2e/asset-measure.mjs');
  process.stdout.write(
    '  --manifest=<url-path>  Manifest URL path served from dist (default /measurement/manifest.json).\n' +
      '  --fixture              Generate ephemeral glb fixtures under test-results/ and self-test the scene (never baseline evidence).\n' +
      '  --sample-ms=<ms>       Frame sampling window per view (default 1200).\n' +
      '  Artifact-mode PASS requires hardware WebGL, reference-machine match, budgets, frame-rate floor, and manifest provenance.\n' +
      '  Without --fixture, missing #97, #99, and #101 artifacts are reported as missing dependencies.\n',
  );
}

function createTriangleGlb(scale = 1, meshName = 'scatter-fixture-mesh') {
  const positions = new Float32Array([
    0, 0, 0,
    scale, 0, 0,
    0, scale, 0,
  ]);
  const indices = new Uint16Array([0, 1, 2]);
  const positionBytes = Buffer.from(positions.buffer);
  const indexBytes = Buffer.from(indices.buffer);
  const binLength = 44;
  const bin = Buffer.alloc(binLength);
  positionBytes.copy(bin, 0);
  indexBytes.copy(bin, 36);
  const gltf = {
    asset: { version: '2.0', generator: 'gvg-asset-measure-fixture' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: meshName }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.72, 0.62, 0.42, 1], metallicFactor: 0, roughnessFactor: 1 } }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [scale, scale, 0] },
      { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36, target: 34962 },
      { buffer: 0, byteOffset: 36, byteLength: 6, target: 34963 },
    ],
    buffers: [{ byteLength: binLength }],
  };
  let jsonBytes = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPadding = (4 - (jsonBytes.length % 4)) % 4;
  if (jsonPadding > 0) jsonBytes = Buffer.concat([jsonBytes, Buffer.alloc(jsonPadding, 0x20)]);
  const totalLength = 12 + 8 + jsonBytes.length + 8 + bin.length;
  const buffer = Buffer.alloc(totalLength);
  buffer.writeUInt32LE(0x46546c67, 0);
  buffer.writeUInt32LE(2, 4);
  buffer.writeUInt32LE(totalLength, 8);
  buffer.writeUInt32LE(jsonBytes.length, 12);
  buffer.writeUInt32LE(0x4e4f534a, 16);
  jsonBytes.copy(buffer, 20);
  const binChunkStart = 20 + jsonBytes.length;
  buffer.writeUInt32LE(bin.length, binChunkStart);
  buffer.writeUInt32LE(0x004e4942, binChunkStart + 4);
  bin.copy(buffer, binChunkStart + 8);
  return buffer;
}

function writeFixture() {
  fs.rmSync(FIXTURE_DIR, { recursive: true, force: true });
  fs.mkdirSync(FIXTURE_DIR, { recursive: true });
  fs.writeFileSync(path.join(FIXTURE_DIR, 'structure.glb'), createTriangleGlb(4, 'structure-fixture-mesh'));
  fs.writeFileSync(path.join(FIXTURE_DIR, 'scatter.glb'), createTriangleGlb(4, 'scatter-fixture-mesh'));
  const manifest = {
    schemaVersion: 1,
    baseVersion: 'fixture',
    sourceRevision: 'fixture',
    units: [
      {
        id: 'terrain-cell-fixture',
        kind: 'terrain',
        bounds: { minX: -50, minZ: -50, maxX: 50, maxZ: 50 },
        lodFiles: { lod0: './structure.glb', lod1: './structure.glb', lod2: './structure.glb', lod3: './structure.glb' },
        instances: { count: 0, scatterDrawCalls: 0, scatterTriangles: 0 },
      },
      {
        id: 'courtyard-fixture',
        kind: 'courtyard',
        bounds: { minX: -10, minZ: -10, maxX: 10, maxZ: 10 },
        lodFiles: { lod0: './scatter.glb', lod1: './scatter.glb', lod2: './scatter.glb', lod3: './scatter.glb' },
        instances: { count: 1, scatterDrawCalls: 1, scatterTriangles: 1 },
      },
    ],
    views: [
      { id: 'near', position: [0, 4, 50], target: [0, 0, 0] },
      { id: 'far', position: [0, 4, 250], target: [0, 0, 0] },
      { id: 'hold-band-loaded', position: [0, 4, 340], target: [0, 0, 0] },
      { id: 'unload', position: [0, 4, 400], target: [0, 0, 0] },
      { id: 'hold-band-unloaded', position: [0, 4, 340], target: [0, 0, 0] },
    ],
  };
  fs.writeFileSync(path.join(FIXTURE_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

function isHardwareRenderer(renderer) {
  return typeof renderer === 'string' && renderer.length > 0 && !/swiftshader|llvmpipe|basic render|software/i.test(renderer);
}

function recordAssertion(list, id, passed, detail) {
  list.push({ id, passed: Boolean(passed), detail });
}

function expectedStreamingByView(manifest) {
  const state = new Map(manifest.units.map((unit) => [unit.id, { loaded: false }]));
  const byView = new Map();
  for (const view of manifest.views) {
    const entries = [];
    for (const unit of manifest.units) {
      const distance = distanceToBounds(unit.bounds, view.position[0], view.position[2]);
      const current = state.get(unit.id);
      const next = residencyForDistance(unit, distance, current.loaded);
      const resolved = next.loaded && next.lod ? resolveLodFile(unit, next.lod) : null;
      state.set(unit.id, { loaded: next.loaded });
      entries.push({
        id: unit.id,
        kind: unit.kind,
        distance: round(distance, 3),
        resident: next.loaded,
        requestedLod: next.lod,
        loadedLod: resolved ? resolved.lod : null,
        loadedFile: resolved ? resolved.file : null,
      });
    }
    byView.set(view.id, entries);
  }
  return byView;
}

function missingArtifactsReport(manifestUrl) {
  return {
    schemaVersion: 1,
    generatedBy: 'scripts/e2e/asset-measure.mjs',
    mode: 'artifacts',
    passed: false,
    measurementOk: false,
    baselineEvidence: false,
    status: 'missing-artifacts',
    manifestUrl,
    expectedManifestPath: manifestUrl,
    referenceMachine: REFERENCE_MACHINE,
    missingDependencies: MISSING_DEPENDENCIES,
    notes: [
      'No measurement manifest was found under dist. Generate the prerequisite artifacts, then pass --manifest=<url-path>.',
      'Run with --fixture to self-test the measurement scene using ephemeral fixtures under test-results/ (synthetic, not baseline evidence).',
    ],
  };
}

async function runMeasurement({ browser, channel, manifest, manifestUrl, mode, sampleMs, server }) {
  const assertions = [];
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const diagnostics = new Diagnostics(page);
  const url = new URL(server.url);
  url.searchParams.set('preview', 'measure');
  url.searchParams.set('manifest', manifestUrl);
  const report = {
    schemaVersion: 1,
    generatedBy: 'scripts/e2e/asset-measure.mjs',
    mode,
    startedAt: new Date().toISOString(),
    url: url.href,
    manifestUrl,
    viewport: VIEWPORT,
    browser: { channel, version: browser.version() },
    host: describeHost(),
    cpuModel: os.cpus()[0]?.model ?? null,
    referenceMachine: REFERENCE_MACHINE,
    manifest: {
      baseVersion: manifest.baseVersion,
      sourceRevision: manifest.sourceRevision,
      unitCount: manifest.units.length,
      views: manifest.views.map((view) => view.id),
      instances: manifest.units.map((unit) => ({ id: unit.id, instances: unit.instances ?? null })),
    },
    views: [],
    assertions,
    measurementOk: false,
    budgetOk: false,
    baselineEvidence: false,
  };
  try {
    await page.goto(url.href, { waitUntil: 'load' });
    await page.waitForFunction(
      () => window.__gvgMeasure && ['ready', 'error', 'no-manifest'].includes(window.__gvgMeasure.getState().status),
      undefined,
      { timeout: 30000 },
    );
    const initialState = await page.evaluate(() => window.__gvgMeasure.getState());
    report.initialState = jsonSafe(initialState);
    if (initialState.status !== 'ready') {
      throw new Error('Measurement scene did not become ready: ' + initialState.message);
    }
    const expectedByView = expectedStreamingByView(manifest);
    for (const view of manifest.views) {
      const measured = await page.evaluate(
        async ({ viewId, windowMs }) => {
          await window.__gvgMeasure.setView(viewId);
          const fps = await window.__gvgMeasure.sampleFrames(windowMs);
          const state = window.__gvgMeasure.getState();
          return { state, fps };
        },
        { viewId: view.id, windowMs: sampleMs },
      );
      const expectedUnits = expectedByView.get(view.id) ?? [];
      report.views.push({ id: view.id, fps: jsonSafe(measured.fps), state: jsonSafe(measured.state), expectedUnits });
    }
    const firstState = report.views[0]?.state ?? initialState;
    const gpuRenderer = firstState.renderer?.renderer ?? '';
    const gpuVendor = firstState.renderer?.vendor ?? '';
    report.webgl = {
      vendor: gpuVendor,
      renderer: gpuRenderer,
      version: firstState.renderer?.webglVersion ?? null,
      hardware: isHardwareRenderer(gpuRenderer),
    };
    report.referenceMachineMatched = evaluateReferenceMachine(report.cpuModel, gpuRenderer);
    report.provenance = {
      baseVersion: manifest.baseVersion,
      sourceRevision: manifest.sourceRevision,
      complete: provenanceComplete(manifest),
    };
    const resourceEntries = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((entry) => entry.name.includes('.glb'))
        .map((entry) => ({
          name: entry.name,
          decodedBodySize: entry.decodedBodySize ?? 0,
          transferSize: entry.transferSize ?? 0,
        })),
    );
    report.glbResources = jsonSafe(resourceEntries);
    const maxModelBytes = resourceEntries.reduce((max, entry) => Math.max(max, entry.decodedBodySize), 0);
    const resourceBytes = new Map(resourceEntries.map((entry) => [entry.name, entry.decodedBodySize]));
    const manifestAbsoluteUrl = new URL(manifestUrl, url).href;
    report.courtyardLod0ExportSets = courtyardLod0ExportSetChecks(manifest.units, (file) => {
      const absolute = new URL(file, manifestAbsoluteUrl).href;
      return resourceBytes.get(absolute);
    });
    const exportSetBytes = report.courtyardLod0ExportSets
      .map((entry) => entry.bytes)
      .filter((value) => value !== null);
    report.maxCourtyardLod0ExportSetBytes = exportSetBytes.length > 0 ? Math.max(...exportSetBytes) : null;
    report.budgetChecks = report.views.map((view) => ({
      view: view.id,
      ...frameBudgetChecks(view.state.metrics),
      ...terrainSharedTextureCheck(view.state.units),
      frameRateWithinFloor: frameRateWithinFloor(view.fps),
      unitBudgets: view.state.units
        .filter((unit) => unit.loaded)
        .map((unit) => ({
          id: unit.id,
          kind: unit.kind,
          lod: unit.loadedLod,
          checks: unitBudgetChecks(unit.kind, unit.loadedLod, unit),
        })),
    }));
    report.instanceReport = report.views.map((view) => ({
      view: view.id,
      instanceCount: view.state.metrics.instanceCount,
      scatterDrawCalls: view.state.metrics.scatterDrawCalls,
      scatterTriangles: view.state.metrics.scatterTriangles,
      declaredInstanceCount: view.state.metrics.declaredInstanceCount,
      declaredScatterDrawCalls: view.state.metrics.declaredScatterDrawCalls,
      declaredScatterTriangles: view.state.metrics.declaredScatterTriangles,
      units: view.state.units.map((unit) => ({
        id: unit.id,
        kind: unit.kind,
        loaded: unit.loaded,
        loadedLod: unit.loadedLod,
        instanceCount: unit.instanceCount,
        scatterDrawCalls: unit.scatterDrawCalls,
        scatterTriangles: unit.scatterTriangles,
        declaredInstances: unit.declaredInstances,
      })),
    }));
    report.maxModelBytes = maxModelBytes;
    report.modelSizeWithinCap = maxModelBytes <= 8 * 1024 * 1024;

    recordAssertion(assertions, 'scene.ready', initialState.status === 'ready', initialState.message);
    recordAssertion(assertions, 'scene.hardwareWebGL', report.webgl.hardware, gpuRenderer);
    recordAssertion(assertions, 'views.measured', report.views.length === manifest.views.length,
      report.views.length + '/' + manifest.views.length + ' views measured');
    for (const view of report.views) {
      const expected = view.expectedUnits;
      const actualUnits = new Map(view.state.units.map((unit) => [unit.id, unit]));
      let streamingOk = true;
      for (const expectedUnit of expected) {
        const actual = actualUnits.get(expectedUnit.id);
        if (
          !actual ||
          actual.resident !== expectedUnit.resident ||
          actual.loaded !== expectedUnit.resident ||
          actual.requestedLod !== expectedUnit.requestedLod ||
          actual.loadedLod !== expectedUnit.loadedLod
        ) {
          streamingOk = false;
        }
      }
      recordAssertion(assertions, 'view.' + view.id + '.streaming', streamingOk,
        'expected ' + JSON.stringify(expected) + ' actual ' + JSON.stringify(
          view.state.units.map((unit) => ({
            id: unit.id,
            resident: unit.resident,
            loaded: unit.loaded,
            requestedLod: unit.requestedLod,
            loadedLod: unit.loadedLod,
          })),
        ));
      recordAssertion(assertions, 'view.' + view.id + '.metrics', Number.isFinite(view.state.metrics.triangles) &&
        Number.isFinite(view.state.metrics.drawCalls) && Number.isFinite(view.state.metrics.estimatedTextureMiB),
        'triangles=' + view.state.metrics.triangles + ' drawCalls=' + view.state.metrics.drawCalls +
          ' textures=' + view.state.metrics.texturesInMemory + ' estimatedMiB=' + view.state.metrics.estimatedTextureMiB);
      recordAssertion(assertions, 'view.' + view.id + '.frameSample', view.fps.frames > 0 && view.fps.avgFps > 0,
        JSON.stringify(view.fps));
    }
    const allTransitions = report.views.flatMap((view) => view.state.transitions);
    const uniqueTransitions = [];
    const seen = new Set();
    for (const entry of allTransitions) {
      const key = entry.sequence + ':' + entry.unitId + ':' + entry.from + ':' + entry.to;
      if (seen.has(key)) continue;
      seen.add(key);
      uniqueTransitions.push(entry);
    }
    report.transitions = uniqueTransitions;
    recordAssertion(assertions, 'lod.transitionsObserved', uniqueTransitions.length > 0,
      uniqueTransitions.length + ' transitions');
    recordAssertion(assertions, 'model.sizeWithinCap', report.modelSizeWithinCap, 'maxModelBytes=' + maxModelBytes);
    const diag = diagnostics.summary();
    report.diagnostics = {
      consoleErrors: diag.consoleErrors,
      pageErrors: diag.pageErrors,
      failedRequests: diag.failedRequests,
    };
    recordAssertion(assertions, 'diagnostics.clean', diag.consoleErrors.length === 0 && diag.pageErrors.length === 0 &&
      diag.failedRequests.length === 0, JSON.stringify(report.diagnostics));
    recordAssertion(assertions, 'referenceMachine.matched', report.referenceMachineMatched,
      'cpu=' + (report.cpuModel ?? 'unknown') + ' gpu=' + gpuRenderer);
    recordAssertion(assertions, 'manifest.provenance', report.provenance.complete,
      JSON.stringify(report.provenance));
    for (const check of report.budgetChecks) {
      recordAssertion(assertions, 'view.' + check.view + '.budget.triangles', check.trianglesWithinFrameCap,
        'frame triangles within ' + 1000000);
      recordAssertion(assertions, 'view.' + check.view + '.budget.drawCalls', check.drawCallsWithinFrameCap,
        'frame draw calls within ' + 250);
      recordAssertion(assertions, 'view.' + check.view + '.budget.textureMemory', check.textureMemoryWithinFrameCap,
        'frame estimated texture memory within ' + 384 + ' MiB');
      recordAssertion(assertions, 'view.' + check.view + '.budget.terrainSharedTextureMemory',
        check.terrainSharedTextureWithinCap,
        'loaded terrain texture memory ' + check.terrainSharedTextureMiB + ' MiB within ' + 64 + ' MiB');
      recordAssertion(assertions, 'view.' + check.view + '.frameRateFloor', check.frameRateWithinFloor,
        'requires avgFps >= 30 and p95Ms <= 33.33');
      for (const unit of check.unitBudgets) {
        const passed = unit.checks.length > 0 && unit.checks.every((item) => item.within);
        recordAssertion(assertions, 'view.' + check.view + '.unit.' + unit.id + '.budget', passed,
          JSON.stringify(unit.checks));
      }
    }
    for (const entry of report.courtyardLod0ExportSets) {
      recordAssertion(assertions, 'courtyard.' + entry.unitId + '.budget.lod0ExportSet', entry.within,
        'file=' + entry.file + ' bytes=' + entry.bytes + ' limit=' + entry.limitBytes);
    }
    for (const entry of report.instanceReport) {
      const recorded = ['instanceCount', 'scatterDrawCalls', 'scatterTriangles'].every(
        (key) => Number.isFinite(entry[key]) && entry[key] >= 0,
      );
      recordAssertion(assertions, 'view.' + entry.view + '.instancesRecorded', recorded, JSON.stringify(entry));
      for (const unit of entry.units) {
        if (!unit.loaded || !unit.declaredInstances) continue;
        const matches =
          unit.instanceCount === unit.declaredInstances.count &&
          unit.scatterDrawCalls === unit.declaredInstances.scatterDrawCalls &&
          unit.scatterTriangles === unit.declaredInstances.scatterTriangles;
        recordAssertion(
          assertions,
          'view.' + entry.view + '.unit.' + unit.id + '.instancesMatch',
          matches,
          'observed=' + JSON.stringify({
            instanceCount: unit.instanceCount,
            scatterDrawCalls: unit.scatterDrawCalls,
            scatterTriangles: unit.scatterTriangles,
          }) + ' declared=' + JSON.stringify(unit.declaredInstances),
        );
      }
    }
  } catch (error) {
    report.error = error instanceof Error ? { name: error.name, message: error.message, stack: error.stack ?? null } : { message: String(error) };
    recordAssertion(assertions, 'harness', false, report.error.message);
  } finally {
    await context.close().catch(() => undefined);
  }
  const gates = evaluateMeasurementGates({ assertions, mode, viewCount: report.views.length });
  report.measurementOk = gates.measurementOk;
  report.budgetOk = gates.budgetOk;
  report.passed = gates.passed;
  report.baselineEvidence = gates.baselineEvidence;
  return report;
}

async function main() {
  const options = parseOptions(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    process.stderr.write('dist/index.html is missing. Run npm run build before the measurement harness.\n');
    process.exitCode = 1;
    return;
  }
  let manifest;
  let manifestUrl;
  let mode = 'artifacts';
  let mounts = [];
  if (options.fixture) {
    mode = 'fixture';
    manifest = writeFixture();
    manifestUrl = '/measurement-fixture/manifest.json';
    mounts = [{ prefix: '/measurement-fixture/', dir: FIXTURE_DIR }];
  } else {
    manifestUrl = options.manifestUrl ?? DEFAULT_MANIFEST;
    if (!manifestUrl.startsWith('/')) manifestUrl = '/' + manifestUrl;
    const relative = manifestUrl.replace(/^\/+/g, '');
    const manifestPath = path.resolve(DIST, relative);
    if (manifestPath !== DIST && !manifestPath.startsWith(DIST + path.sep)) {
      throw new Error('Manifest path must stay inside dist.');
    }
    if (!fs.existsSync(manifestPath)) {
      const report = missingArtifactsReport(manifestUrl);
      const reportPath = writeReport(REPORT_FILE, report);
      process.stderr.write(
        'Missing measurement artifacts: ' + manifestUrl + ' was not found under dist/.\n' +
          'Required dependencies: #97 shared base artifacts, #99 Y2 pilot glb exports, #101 runtime chunks and manifest.\n' +
          'Run with --fixture to self-test the measurement scene without production artifacts.\n' +
          'Report: ' + reportPath + '\n',
      );
      process.exitCode = 1;
      return;
    }
    manifest = parseMeasureManifest(JSON.parse(fs.readFileSync(manifestPath, 'utf8')));
  }
  let browserInfo;
  let server;
  try {
    browserInfo = await launchInstalledBrowser(options.channel);
    server = await startStaticServer(DIST, { mounts });
    const report = await runMeasurement({
      browser: browserInfo.browser,
      channel: browserInfo.channel,
      manifest,
      manifestUrl,
      mode,
      sampleMs: options.sampleMs,
      server,
    });
    report.finishedAt = new Date().toISOString();
    const reportPath = writeReport(REPORT_FILE, report);
    process.stdout.write(
      'Measurement ' + (report.passed ? 'PASS' : 'FAIL') + ' | ' + mode + ' | ' + browserInfo.channel +
        ' ' + browserInfo.version + ' | ' + report.views.length + ' views | baselineEvidence=' +
        report.baselineEvidence + ' | measurementOk=' + report.measurementOk + ' | budgetOk=' + report.budgetOk +
        ' | report ' + reportPath + '\n',
    );
    for (const view of report.views) {
      process.stdout.write(
        '  ' + view.id + ': triangles=' + view.state.metrics.triangles + ' calls=' + view.state.metrics.drawCalls +
          ' textures=' + view.state.metrics.texturesInMemory + ' instances=' + view.state.metrics.instanceCount +
          ' scatterCalls=' + view.state.metrics.scatterDrawCalls + ' scatterTriangles=' +
          view.state.metrics.scatterTriangles + ' avgFps=' + view.fps.avgFps + ' p95Ms=' + view.fps.p95Ms + '\n',
      );
    }
    if (!report.passed) {
      for (const assertion of report.assertions.filter((entry) => entry.passed === false)) {
        process.stderr.write('Failed assertion ' + assertion.id + ': ' + assertion.detail + '\n');
      }
      process.exitCode = 1;
    }
  } finally {
    if (browserInfo?.browser) await browserInfo.browser.close().catch(() => undefined);
    if (server) await server.close().catch(() => undefined);
  }
}

main().catch((error) => {
  process.stderr.write('Measurement harness error: ' + (error.stack ?? error) + '\n');
  process.exitCode = 1;
});
