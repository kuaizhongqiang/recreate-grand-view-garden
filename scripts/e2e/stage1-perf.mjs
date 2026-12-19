#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { startStaticServer } from './static-server.mjs';
import { launchInstalledBrowser } from './browser.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const DIST = path.join(ROOT, 'dist');
const ARTIFACTS = path.join(ROOT, 'test-results');
const VIEWPORT = { width: 1920, height: 1080 };
const DEFAULT_STARTUP_SAMPLES = 3;
const STARTUP_SETTLE_MS = 500;
const W_HOLD_MS = 4000;
const MEMORY_CYCLES = 20;
const MEMORY_SAMPLE_CYCLES = [1, 5, 10, 15, 20];
const MAIN_SCENE = 'scene-blockout-main';
const XIAOXIANG_SCENE = 'scene-blockout-xiaoxiang';
const MAIN_SPAWN_ANCHOR = 'anchor-main-spawn';
const XIAOXIANG_ENTRY_ANCHOR = 'anchor-blockout-xiaoxiang-entry';
const MAIN_XIAOXIANG_RETURN_ANCHOR = 'anchor-blockout-main-xiaoxiang-return';
const CHANNELS = new Set(['edge', 'chrome']);
const MEMORY_RENDER_FRAMES_PER_ARRIVAL = 2;

const assertions = [];
const phaseFailures = [];

function round(value, digits = 2) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return value;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function waitAnimationFrames(page, count = 2) {
  return page.evaluate((frameCount) => new Promise((resolve) => {
    let remaining = frameCount;
    const tick = () => {
      remaining -= 1;
      if (remaining <= 0) resolve(true);
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), count);
}

function errorText(error) {
  return error instanceof Error ? error.message : String(error);
}

function serializeError(error) {
  if (error instanceof Error) return { name: error.name, message: error.message, stack: error.stack ?? null };
  return { name: 'Error', message: String(error), stack: null };
}

function parseArgs(argv) {
  let channel = 'edge';
  let startupSamples = DEFAULT_STARTUP_SAMPLES;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      process.stdout.write('Usage: node scripts/e2e/stage1-perf.mjs [--browser=edge|chrome] [--samples=3]\n');
      process.exit(0);
    }
    if (arg === '--browser') {
      channel = argv[index + 1] ?? '';
      index += 1;
    } else if (arg.startsWith('--browser=')) {
      channel = arg.slice('--browser='.length);
    } else if (arg === '--samples') {
      startupSamples = Number(argv[index + 1]);
      index += 1;
    } else if (arg.startsWith('--samples=')) {
      startupSamples = Number(arg.slice('--samples='.length));
    } else {
      throw new Error('Unknown argument: ' + arg);
    }
  }
  if (!CHANNELS.has(channel)) throw new Error('--browser must be edge or chrome, got: ' + channel);
  if (!Number.isInteger(startupSamples) || startupSamples < 1 || startupSamples > 10) {
    throw new Error('--samples must be an integer from 1 through 10');
  }
  return { channel, startupSamples };
}

function recordAssertion(id, passed, detail) {
  const entry = { id, passed: Boolean(passed), detail: String(detail) };
  assertions.push(entry);
  if (!entry.passed) process.stdout.write('  ASSERT FAIL ' + id + ' :: ' + entry.detail + '\n');
  return entry.passed;
}

function addPhaseFailure(label, error) {
  const entry = { label, ...serializeError(error) };
  phaseFailures.push(entry);
  process.stderr.write('\nPHASE FAILED [' + label + ']: ' + errorText(error) + '\n');
}

function summarizeNumbers(values) {
  const finite = values.filter((value) => typeof value === 'number' && Number.isFinite(value));
  if (finite.length === 0) return { count: 0, min: null, median: null, max: null };
  const sorted = [...finite].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return {
    count: finite.length,
    min: round(sorted[0], 2),
    median: round(median, 2),
    max: round(sorted[sorted.length - 1], 2),
  };
}

function trendOf(values) {
  const numeric = values.filter((value) => typeof value === 'number' && Number.isFinite(value));
  if (numeric.length === 0) return null;
  let monotonicNonDecreasing = true;
  let monotonicNonIncreasing = true;
  for (let index = 1; index < numeric.length; index += 1) {
    if (numeric[index] < numeric[index - 1]) monotonicNonDecreasing = false;
    if (numeric[index] > numeric[index - 1]) monotonicNonIncreasing = false;
  }
  const first = numeric[0];
  const last = numeric[numeric.length - 1];
  return {
    first,
    last,
    delta: last - first,
    deltaPct: first !== 0 ? round(((last - first) / Math.abs(first)) * 100, 2) : null,
    min: Math.min(...numeric),
    max: Math.max(...numeric),
    monotonicNonDecreasing,
    monotonicNonIncreasing,
    direction: last === first ? 'flat' : last > first ? 'increasing' : 'decreasing',
  };
}

function isHardwareBackend(backend) {
  if (!backend || typeof backend.renderer !== 'string' || backend.renderer.trim() === '') return false;
  return !/swiftshader|llvmpipe|basic render|software/i.test(backend.renderer);
}

function createDiagnostics() {
  return { consoleErrors: [], pageErrors: [], failedRequests: [], badResponses: [] };
}

function attachDiagnostics(page, diagnostics, scope) {
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    diagnostics.consoleErrors.push({ scope, text: message.text(), url: message.location()?.url ?? null });
  });
  page.on('pageerror', (error) => {
    diagnostics.pageErrors.push({
      scope,
      message: error.message,
      stack: error.stack ? String(error.stack).split('\n').slice(0, 5).join('\n') : null,
    });
  });
  page.on('requestfailed', (request) => {
    diagnostics.failedRequests.push({ scope, url: request.url(), resourceType: request.resourceType(), failure: request.failure()?.errorText ?? null });
  });
  page.on('response', (response) => {
    if (response.status() < 400) return;
    diagnostics.badResponses.push({ scope, url: response.url(), status: response.status() });
  });
}

async function openFreshStage1(browser, diagnostics, scope) {
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();
  attachDiagnostics(page, diagnostics, scope);
  return { context, page };
}

async function waitForStart(page) {
  await page.waitForFunction(() => window.__gvgStage1?.getState?.().phase === 'start', null, { timeout: 20000, polling: 10 });
  await page.locator('[data-ui-root][data-screen="start"]').waitFor({ state: 'visible', timeout: 5000 });
  await page.locator('[data-action="start-roam"]').waitFor({ state: 'visible', timeout: 5000 });
}

async function clickRoamUntilMain(page) {
  await page.locator('[data-action="start-roam"]').click();
  await page.waitForFunction(() => {
    const state = window.__gvgStage1?.getState?.();
    return state?.phase === 'roaming' && state.sceneId === 'scene-blockout-main';
  }, null, { timeout: 20000, polling: 10 });
  await page.locator('[data-ui-root][data-screen="roaming"]').waitFor({ state: 'visible', timeout: 5000 });
}

async function readStateAndMetrics(page) {
  return page.evaluate(() => ({
    state: window.__gvgStage1.getState(),
    metrics: window.__gvgStage1.getMetrics(),
    now: performance.now(),
  }));
}

async function measureStartupSample({ browser, baseUrl, diagnostics, index, warm }) {
  const scope = warm ? 'warmup' : 'startup-' + index;
  const { context, page } = await openFreshStage1(browser, diagnostics, scope);
  try {
    const gotoStarted = performance.now();
    const response = await page.goto(baseUrl + '?e2e=1', { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (!response || response.status() !== 200) {
      throw new Error(scope + ': entry navigation returned HTTP ' + (response ? response.status() : 'no response'));
    }
    await waitForStart(page);
    const wallGotoToStartMs = performance.now() - gotoStarted;
    const atStart = await readStateAndMetrics(page);

    const clickStarted = performance.now();
    await page.locator('[data-action="start-roam"]').click();
    await page.waitForFunction(() => {
      const state = window.__gvgStage1?.getState?.();
      return state?.phase === 'roaming' && state.sceneId === 'scene-blockout-main';
    }, null, { timeout: 20000, polling: 10 });
    await page.locator('[data-ui-root][data-screen="roaming"]').waitFor({ state: 'visible', timeout: 5000 });
    const wallClickToRoamMs = performance.now() - clickStarted;
    const afterRoam = await readStateAndMetrics(page);

    if (!(atStart.state.firstOperableMs > 0)) {
      throw new Error(scope + ': state.firstOperableMs was not recorded at Start');
    }
    if (!(afterRoam.state.firstRoamMs > 0)) {
      throw new Error(scope + ': state.firstRoamMs was not recorded after entering main');
    }
    if (afterRoam.state.firstRoamMs < atStart.state.firstOperableMs) {
      throw new Error(scope + ': firstRoamMs is earlier than firstOperableMs');
    }
    return {
      index: warm ? 0 : index,
      warm,
      freshContext: true,
      firstOperableMs: round(atStart.state.firstOperableMs, 2),
      firstRoamMs: round(afterRoam.state.firstRoamMs, 2),
      wallGotoToStartMs: round(wallGotoToStartMs, 2),
      wallClickToRoamMs: round(wallClickToRoamMs, 2),
      wallTotalMs: round(wallGotoToStartMs + wallClickToRoamMs, 2),
      firstRoamMinusFirstOperableMs: round(afterRoam.state.firstRoamMs - atStart.state.firstOperableMs, 2),
      pageNowAtStartMs: round(atStart.now, 2),
      pageNowAtRoamMs: round(afterRoam.now, 2),
      timingConsistent:
        atStart.metrics.firstOperableMs === atStart.state.firstOperableMs &&
        afterRoam.metrics.firstRoamMs === afterRoam.state.firstRoamMs &&
        afterRoam.metrics.firstOperableMs === atStart.state.firstOperableMs,
      viewport: afterRoam.metrics.viewport,
      userAgent: afterRoam.metrics.userAgent,
      rendererBackend: afterRoam.metrics.rendererBackend,
      domNodesAtStart: atStart.metrics.domNodes,
      domNodesAfterRoam: afterRoam.metrics.domNodes,
      rendererMemoryAfterRoam: afterRoam.metrics.rendererMemory,
      builtAfterRoam: afterRoam.metrics.built,
    };
  } finally {
    await context.close().catch(() => undefined);
  }
}

function summarizeStartupSamples(samples) {
  const summary = {};
  for (const field of ['firstOperableMs', 'firstRoamMs', 'wallGotoToStartMs', 'wallClickToRoamMs', 'wallTotalMs']) {
    summary[field] = summarizeNumbers(samples.map((sample) => sample[field]));
  }
  summary.firstRoamMinusFirstOperableMs = summarizeNumbers(samples.map((sample) => sample.firstRoamMs - sample.firstOperableMs));
  return summary;
}

function recordStartupAssertions(report, requestedSamples) {
  const all = [report.warmupSample, ...report.startupSamples].filter(Boolean);
  recordAssertion('startup.warmupCompleted', Boolean(report.warmupSample), 'one fresh warm-up context completed the loading -> Start -> roam flow');
  recordAssertion('startup.samplesCollected', report.startupSamples.length === requestedSamples,
    'collected ' + report.startupSamples.length + '/' + requestedSamples + ' fresh-context startup samples');
  recordAssertion('startup.timingsPositive', all.length > 0 && all.every((sample) =>
    ['firstOperableMs', 'firstRoamMs', 'wallGotoToStartMs', 'wallClickToRoamMs', 'wallTotalMs'].every((field) =>
      typeof sample[field] === 'number' && Number.isFinite(sample[field]) && sample[field] > 0)),
    'all page and wall timings are finite positive numbers');
  recordAssertion('startup.firstRoamAfterFirstOperable', all.length > 0 && all.every((sample) => sample.firstRoamMs >= sample.firstOperableMs),
    'every firstRoamMs >= firstOperableMs');
  recordAssertion('startup.stateAndMetricsTimingsConsistent', all.length > 0 && all.every((sample) => sample.timingConsistent === true),
    'getState().firstOperableMs/firstRoamMs match getMetrics() and remain stable across the first roam');
  recordAssertion('startup.viewportMatches1920x1080', all.length > 0 && all.every((sample) =>
    sample.viewport?.width === VIEWPORT.width && sample.viewport?.height === VIEWPORT.height && sample.viewport?.devicePixelRatio === 1),
    JSON.stringify(all.map((sample) => sample.viewport)));
  recordAssertion('startup.hardwareRendererBackend', all.length > 0 && all.every((sample) => isHardwareBackend(sample.rendererBackend)),
    JSON.stringify(all.map((sample) => sample.rendererBackend?.renderer ?? null)));
}

function computeFps(beforeFrames, afterFrames, holdMs) {
  const avgMs = afterFrames.avgMs;
  const p95Ms = afterFrames.p95Ms;
  const maxMs = afterFrames.maxMs;
  const avgFps = avgMs > 0 ? 1000 / avgMs : null;
  const p95Fps = p95Ms > 0 ? 1000 / p95Ms : null;
  const worstFrameFps = maxMs > 0 ? 1000 / maxMs : null;
  const deltaFrames = afterFrames.count - beforeFrames.count;
  const deltaOver33 = afterFrames.over33 - beforeFrames.over33;
  const roundedFrames = (frames) => ({
    count: frames.count,
    lastMs: round(frames.lastMs, 4),
    avgMs: round(frames.avgMs, 4),
    p95Ms: round(frames.p95Ms, 4),
    maxMs: round(frames.maxMs, 4),
    over33: frames.over33,
  });
  return {
    avgFps: round(avgFps, 3),
    p95Fps: round(p95Fps, 3),
    worstFrameFps: round(worstFrameFps, 3),
    avgMs: round(avgMs, 4),
    p95Ms: round(p95Ms, 4),
    maxMs: round(maxMs, 4),
    lastMs: round(afterFrames.lastMs, 4),
    holdMs: round(holdMs, 2),
    framesBefore: roundedFrames(beforeFrames),
    framesAfter: roundedFrames(afterFrames),
    deltaFrames,
    deltaOver33,
    over33PctOfDelta: deltaFrames > 0 ? round((deltaOver33 / deltaFrames) * 100, 2) : null,
    over33PctOfWindow: afterFrames.count > 0 ? round((afterFrames.over33 / afterFrames.count) * 100, 2) : null,
    targets: {
      avg60Fps: {
        criterion: 'avgMs <= 16.67 (60 FPS target within two-decimal millisecond measurement precision; exact boundary is 16.6667 ms)',
        metric: 'avgFps',
        value: round(avgFps, 3),
        avgMs: round(avgMs, 4),
        passed: avgMs > 0 && avgMs <= 16.67,
        exactBoundaryPassed: avgMs > 0 && avgMs <= 1000 / 60 + 1e-9,
      },
      p95AtLeast30Fps: {
        criterion: 'p95Ms <= 33.33 (p95Fps >= 30; 95 percent of sampled frames within the 30 FPS frame budget; exact boundary 33.3333 ms)',
        metric: 'p95Ms',
        value: round(p95Ms, 4),
        passed: p95Ms > 0 && p95Ms <= 33.33,
        exactBoundaryPassed: p95Ms > 0 && p95Ms <= 1000 / 30 + 1e-9,
      },
      worstFrameAtLeast30Fps: {
        criterion: 'maxMs <= 33.33 (1000 / maxMs >= 30; no sampled frame slower than the 30 FPS budget; exact boundary 33.3333 ms)',
        metric: 'worstFrameFps',
        value: round(worstFrameFps, 3),
        maxMs: round(maxMs, 4),
        passed: maxMs > 0 && maxMs <= 33.33,
        exactBoundaryPassed: maxMs > 0 && maxMs <= 1000 / 30 + 1e-9,
      },
      avgHardFloor30Fps: {
        criterion: 'avgFps >= 30 (avgMs <= 33.33); the only FPS-related hard assertion in this baseline script',
        metric: 'avgFps',
        value: round(avgFps, 3),
        passed: avgMs > 0 && avgMs <= 33.33,
      },
    },
    definitions: {
      avgFps: '1000 / metrics.frames.avgMs taken from the post-hold getMetrics snapshot',
      p95Fps: '1000 / metrics.frames.p95Ms',
      worstFrameFps: '1000 / metrics.frames.maxMs',
      over33PctOfDelta: 'delta of cumulative frames.over33 across the hold divided by delta of cumulative frames.count; a frame is over33 when slower than 33 ms',
      sampleWindow: 'avgMs/p95Ms/maxMs come from the app rolling raw frame-sample window in getMetrics(); the post-hold snapshot also contains the 500 ms settle before W was pressed. count and over33 are cumulative session counters.',
      targetsPolicy: 'The 60 FPS target, the p95 <= 33.33 ms target and the worst-frame >= 30 FPS target are reported as outcomes, not hard assertions. Only avgFps >= 30 is a hard assertion. A target passes at the displayed two-decimal millisecond precision (avgMs <= 16.67, p95Ms <= 33.33, maxMs <= 33.33); exactBoundaryPassed records the same test at the unrounded 1000/60 and 1000/30 boundaries.',
    },
  };
}

async function measureFrames({ browser, baseUrl, diagnostics }) {
  const { context, page } = await openFreshStage1(browser, diagnostics, 'frame-measurement');
  try {
    const response = await page.goto(baseUrl + '?e2e=1', { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (!response || response.status() !== 200) throw new Error('frame-measurement: entry navigation returned HTTP ' + (response ? response.status() : 'no response'));
    await waitForStart(page);
    await clickRoamUntilMain(page);
    await sleep(STARTUP_SETTLE_MS);
    const before = await page.evaluate(() => ({ state: window.__gvgStage1.getState(), metrics: window.__gvgStage1.getMetrics() }));
    if (before.state.phase !== 'roaming' || before.state.sceneId !== MAIN_SCENE) {
      throw new Error('frame-measurement: expected roaming main before the W hold, got ' + before.state.phase + '/' + before.state.sceneId);
    }

    const holdStarted = performance.now();
    let holdError = null;
    await page.keyboard.down('w');
    try {
      await sleep(W_HOLD_MS);
    } catch (error) {
      holdError = error;
    } finally {
      await page.keyboard.up('w').catch(() => undefined);
    }
    const holdEnded = performance.now();
    if (holdError) throw holdError;
    const holdMs = holdEnded - holdStarted;
    await sleep(40);
    const after = await page.evaluate(() => ({ state: window.__gvgStage1.getState(), metrics: window.__gvgStage1.getMetrics() }));
    const fps = computeFps(before.metrics.frames, after.metrics.frames, holdMs);

    return {
      viewport: after.metrics.viewport,
      userAgent: after.metrics.userAgent,
      rendererBackend: after.metrics.rendererBackend,
      rendererMemoryBefore: before.metrics.rendererMemory,
      rendererMemoryAfter: after.metrics.rendererMemory,
      rendererRenderAfter: after.metrics.rendererRender,
      builtAfter: after.metrics.built,
      settleMs: STARTUP_SETTLE_MS,
      holdMs: round(holdMs, 2),
      playerBefore: before.state.player,
      playerAfter: after.state.player,
      sceneBefore: before.state.sceneId,
      sceneAfter: after.state.sceneId,
      phaseAfter: after.state.phase,
      framesBefore: fps.framesBefore,
      framesAfter: fps.framesAfter,
      deltaFrames: fps.deltaFrames,
      deltaOver33: fps.deltaOver33,
      fps,
    };
  } finally {
    await context.close().catch(() => undefined);
  }
}

function recordFrameAssertions(frame) {
  if (!frame) return;
  recordAssertion('frame.playerMovedForwardWithW', frame.playerAfter.z < frame.playerBefore.z - 1,
    'z ' + frame.playerBefore.z + ' -> ' + frame.playerAfter.z + ' (expected forward movement toward -Z)');
  recordAssertion('frame.stayedInMainScene', frame.sceneAfter === MAIN_SCENE && frame.phaseAfter === 'roaming',
    'phase=' + frame.phaseAfter + ' sceneId=' + frame.sceneAfter + ' z=' + frame.playerAfter.z);
  recordAssertion('frame.holdDurationNear4000ms', frame.holdMs >= W_HOLD_MS - 200 && frame.holdMs <= W_HOLD_MS + 2000,
    'holdMs=' + frame.holdMs + ' (target ' + W_HOLD_MS + ' ms, accepted ' + (W_HOLD_MS - 200) + '..' + (W_HOLD_MS + 2000) + ')');
  recordAssertion('frame.positiveDeltaAndDurations', frame.deltaFrames > 0 && frame.fps.avgMs > 0 && frame.fps.p95Ms > 0 && frame.fps.maxMs > 0,
    'deltaFrames=' + frame.deltaFrames + ' avgMs=' + frame.fps.avgMs + ' p95Ms=' + frame.fps.p95Ms + ' maxMs=' + frame.fps.maxMs);
  recordAssertion('frame.viewportMatches1920x1080', frame.viewport?.width === VIEWPORT.width && frame.viewport?.height === VIEWPORT.height && frame.viewport?.devicePixelRatio === 1,
    JSON.stringify(frame.viewport));
  recordAssertion('frame.hardwareRendererBackend', isHardwareBackend(frame.rendererBackend), JSON.stringify(frame.rendererBackend));
  recordAssertion('fps.avgHardFloor30Fps', frame.fps.targets.avgHardFloor30Fps.passed === true,
    'avgFps=' + frame.fps.avgFps + ' avgMs=' + frame.fps.avgMs + '; hard floor criterion: avgFps >= 30. Target outcomes are in report.fps.targets (not asserted: avg>=60, p95<=33.33ms, every frame<=33.33ms).');
}

async function measureSceneSwitch({ browser, baseUrl, diagnostics }) {
  const { context, page } = await openFreshStage1(browser, diagnostics, 'scene-switch');
  try {
    const response = await page.goto(baseUrl + '?e2e=1', { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (!response || response.status() !== 200) throw new Error('scene-switch: entry navigation returned HTTP ' + (response ? response.status() : 'no response'));
    await waitForStart(page);
    await clickRoamUntilMain(page);
    await sleep(150);

    const switchViaRoadList = async (label) => {
      const started = performance.now();
      await page.locator('[data-road-id="roadlist-xiaoxiang"]').click();
      await page.waitForFunction((wanted) => {
        const state = window.__gvgStage1?.getState?.();
        return state?.phase === 'roaming' && state.sceneId === wanted;
      }, XIAOXIANG_SCENE, { timeout: 20000, polling: 10 });
      await page.locator('[data-ui-root][data-screen="roaming"]').waitFor({ state: 'visible', timeout: 5000 });
      const wallClickToRoamMs = performance.now() - started;
      const state = await page.evaluate(() => window.__gvgStage1.getState());
      return {
        label,
        via: 'road-list-xiaoxiang',
        from: MAIN_SCENE,
        to: XIAOXIANG_SCENE,
        wallClickToRoamMs: round(wallClickToRoamMs, 2),
        reached: state.phase === 'roaming' && state.sceneId === XIAOXIANG_SCENE,
        stateSceneId: state.sceneId,
        statePhase: state.phase,
        player: state.player,
      };
    };

    const samples = [];
    samples.push(await switchViaRoadList('first-after-entering-main'));

    const returnStarted = performance.now();
    const returned = await page.evaluate(([sceneId, anchorId]) => window.__gvgStage1.travel(sceneId, anchorId), [MAIN_SCENE, MAIN_XIAOXIANG_RETURN_ANCHOR]);
    const returnWallMs = performance.now() - returnStarted;
    const returnState = await page.evaluate(() => window.__gvgStage1.getState());
    const returnTravel = {
      via: 'debug.travel',
      from: XIAOXIANG_SCENE,
      to: MAIN_SCENE,
      anchorId: MAIN_XIAOXIANG_RETURN_ANCHOR,
      wallMs: round(returnWallMs, 2),
      returned: returned === true,
      reached: returned === true && returnState.phase === 'roaming' && returnState.sceneId === MAIN_SCENE,
      stateSceneId: returnState.sceneId,
      statePhase: returnState.phase,
      player: returnState.player,
    };
    if (!returnTravel.reached) {
      throw new Error('scene-switch: debug.travel back to main did not reach roaming main (returned=' + String(returned) + ', scene=' + returnState.sceneId + ', phase=' + returnState.phase + ')');
    }
    await sleep(100);
    samples.push(await switchViaRoadList('after-warm-return'));

    return {
      samples,
      returnTravel,
      definitions: {
        wallClickToRoamMs: 'Node performance.now() from immediately before the Playwright click on [data-road-id="roadlist-xiaoxiang"] until getState reports phase roaming with sceneId scene-blockout-xiaoxiang and the roaming screen is visible. Includes pointer dispatch/actionability wait and 10 ms polling.',
        returnTravel: 'debug.travel(scene-blockout-main, anchor-blockout-main-xiaoxiang-return) wall time; used only to return to main for the warm second road-list click.',
      },
    };
  } finally {
    await context.close().catch(() => undefined);
  }
}

function recordSceneSwitchAssertions(sceneSwitch) {
  if (!sceneSwitch) return;
  recordAssertion('sceneSwitch.firstRoadListSwitchReachedXiaoxiang', sceneSwitch.samples[0]?.reached === true,
    JSON.stringify({ label: sceneSwitch.samples[0]?.label, reached: sceneSwitch.samples[0]?.reached, stateSceneId: sceneSwitch.samples[0]?.stateSceneId }));
  recordAssertion('sceneSwitch.warmRoadListSwitchReachedXiaoxiang', sceneSwitch.samples[1]?.reached === true,
    JSON.stringify({ label: sceneSwitch.samples[1]?.label, reached: sceneSwitch.samples[1]?.reached, stateSceneId: sceneSwitch.samples[1]?.stateSceneId }));
  recordAssertion('sceneSwitch.returnTravelReachedMain', sceneSwitch.returnTravel?.reached === true,
    'debug.travel return reached=' + sceneSwitch.returnTravel?.reached + ' stateSceneId=' + sceneSwitch.returnTravel?.stateSceneId);
  recordAssertion('sceneSwitch.latenciesPositive', sceneSwitch.samples.every((sample) => typeof sample.wallClickToRoamMs === 'number' && sample.wallClickToRoamMs > 0) &&
    sceneSwitch.returnTravel && sceneSwitch.returnTravel.wallMs > 0,
    'road-list switch wall times=' + JSON.stringify(sceneSwitch.samples.map((sample) => sample.wallClickToRoamMs)) + ', return wall=' + sceneSwitch.returnTravel?.wallMs);
}

async function collectGcSample(page, cdp) {
  await cdp.send('HeapProfiler.collectGarbage');
  const [heap, dom] = await Promise.all([
    cdp.send('Runtime.getHeapUsage'),
    cdp.send('Memory.getDOMCounters'),
  ]);
  const app = await page.evaluate(() => ({
    state: window.__gvgStage1.getState(),
    metrics: window.__gvgStage1.getMetrics(),
  }));
  return { heap, dom, app };
}

async function measureMemory({ browser, baseUrl, diagnostics }) {
  const { context, page } = await openFreshStage1(browser, diagnostics, 'memory');
  const cdp = await context.newCDPSession(page);
  try {
    await cdp.send('HeapProfiler.enable');
    const response = await page.goto(baseUrl + '?e2e=1', { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (!response || response.status() !== 200) throw new Error('memory: entry navigation returned HTTP ' + (response ? response.status() : 'no response'));
    await waitForStart(page);
    await clickRoamUntilMain(page);
    await sleep(250);

    const violations = [];
    const telemetry = [];
    const samples = [];

    const verify = (cycle, source, app) => {
      const state = app.state;
      const metrics = app.metrics;
      const touch = state.touch ?? {};
      const memory = metrics.rendererMemory ?? {};
      const built = metrics.built ?? null;
      const entry = {
        cycle,
        source,
        sceneId: state.sceneId,
        phase: state.phase,
        geometries: memory.geometries ?? null,
        textures: memory.textures ?? null,
        builtSceneId: built?.sceneId ?? null,
        builtIsDisposed: built?.isDisposed ?? null,
        builtGeometries: built?.stats?.geometries ?? null,
        builtStats: built?.stats ?? null,
        buildCount: touch.buildCount ?? null,
        disposeCount: touch.disposeCount ?? null,
        domNodes: metrics.domNodes ?? null,
      };
      const expect = (invariant, actual, expected) => {
        if (actual !== expected) violations.push({ cycle, source, invariant, actual, expected });
      };
      expect('phase', state.phase, 'roaming');
      expect('sceneId', state.sceneId, MAIN_SCENE);
      expect('builtSceneId', entry.builtSceneId, MAIN_SCENE);
      expect('builtIsDisposed', entry.builtIsDisposed, false);
      expect('rendererMemory.geometries', entry.geometries, 17);
      expect('rendererMemory.textures', entry.textures, 0);
      expect('builtGeometries', entry.builtGeometries, 17);
      expect('disposeCount = buildCount - 1', entry.disposeCount, entry.buildCount - 1);
      expect('buildCount at main', entry.buildCount, 1 + 2 * cycle);
      expect('disposeCount at main', entry.disposeCount, 2 * cycle);
      return entry;
    };

    const flattenSample = (cycle, source, raw) => {
      const entry = verify(cycle, source, raw.app);
      return {
        cycle,
        source,
        ...entry,
        rendererRender: raw.app.metrics.rendererRender ?? null,
        rendererMemory: raw.app.metrics.rendererMemory ?? null,
        built: raw.app.metrics.built ?? null,
        touch: raw.app.metrics.touch ?? null,
        heapUsedBytes: raw.heap.usedSize,
        heapTotalBytes: raw.heap.totalSize,
        embedderHeapUsedBytes: raw.heap.embedderHeapUsedSize ?? null,
        backingStorageBytes: raw.heap.backingStorageSize ?? null,
        cdpDocuments: raw.dom.documents,
        cdpNodes: raw.dom.nodes,
        jsEventListeners: raw.dom.jsEventListeners,
        domNodes: raw.app.metrics.domNodes,
      };
    };

    samples.push(flattenSample(0, 'baseline-before-cycles', await collectGcSample(page, cdp)));

    let cyclesCompleted = 0;
    for (let cycle = 1; cycle <= MEMORY_CYCLES; cycle += 1) {
      const entryStarted = performance.now();
      const entered = await page.evaluate(([sceneId, anchorId]) => window.__gvgStage1.travel(sceneId, anchorId), [XIAOXIANG_SCENE, XIAOXIANG_ENTRY_ANCHOR]);
      const entryWallMs = performance.now() - entryStarted;
      if (entered !== true) throw new Error('memory: debug.travel main -> xiaoxiang returned ' + String(entered) + ' at cycle ' + cycle);
      // renderer.info.memory.geometries is WebGL-upload state: a newly attached
      // scene only counts once the animation loop has rendered it, and disposing
      // the previous scene drops its bindings first. Let the xiaoxiang view render
      // before leaving so its visible geometries are really allocated then disposed.
      await waitAnimationFrames(page, MEMORY_RENDER_FRAMES_PER_ARRIVAL);

      const returnStarted = performance.now();
      const returned = await page.evaluate(([sceneId, anchorId]) => window.__gvgStage1.travel(sceneId, anchorId), [MAIN_SCENE, MAIN_SPAWN_ANCHOR]);
      const returnWallMs = performance.now() - returnStarted;
      if (returned !== true) throw new Error('memory: debug.travel xiaoxiang -> main returned ' + String(returned) + ' at cycle ' + cycle);
      // Return to the main spawn anchor and wait for rendered frames so every
      // sample measures the same full main view as the 17-geometry baseline.
      await waitAnimationFrames(page, MEMORY_RENDER_FRAMES_PER_ARRIVAL);

      const app = await page.evaluate(() => ({
        state: window.__gvgStage1.getState(),
        metrics: window.__gvgStage1.getMetrics(),
      }));
      const entry = verify(cycle, 'cycle-' + cycle + '-telemetry', app);
      telemetry.push({
        cycle,
        entryWallMs: round(entryWallMs, 2),
        returnWallMs: round(returnWallMs, 2),
        sceneId: entry.sceneId,
        phase: entry.phase,
        geometries: entry.geometries,
        textures: entry.textures,
        buildCount: entry.buildCount,
        disposeCount: entry.disposeCount,
        builtSceneId: entry.builtSceneId,
        builtIsDisposed: entry.builtIsDisposed,
        builtGeometries: entry.builtGeometries,
        domNodes: entry.domNodes,
      });
      cyclesCompleted = cycle;

      if (MEMORY_SAMPLE_CYCLES.includes(cycle)) {
        samples.push(flattenSample(cycle, 'cycle-' + cycle + '-gc-sample', await collectGcSample(page, cdp)));
      }
    }

    const heapUsed = samples.map((sample) => sample.heapUsedBytes);
    const heapTotal = samples.map((sample) => sample.heapTotalBytes);
    const jsEventListeners = samples.map((sample) => sample.jsEventListeners);
    const cdpNodes = samples.map((sample) => sample.cdpNodes);
    const domNodes = samples.map((sample) => sample.domNodes);
    const cdpDocuments = samples.map((sample) => sample.cdpDocuments);
    const geometries = samples.map((sample) => sample.geometries);
    const textures = samples.map((sample) => sample.textures);
    const buildCounts = samples.map((sample) => sample.buildCount);
    const disposeCounts = samples.map((sample) => sample.disposeCount);

    const summary = {
      cyclesRequested: MEMORY_CYCLES,
      cyclesCompleted,
      sampleCycles: samples.map((sample) => sample.cycle),
      cyclePath: MAIN_SCENE + ' -> ' + XIAOXIANG_SCENE + ' (' + XIAOXIANG_ENTRY_ANCHOR + ') -> ' + MAIN_SCENE + ' (' + MAIN_SPAWN_ANCHOR + ')',
      returnAnchor: MAIN_SPAWN_ANCHOR,
      renderFramesWaitedPerArrival: MEMORY_RENDER_FRAMES_PER_ARRIVAL,
      method: 'Each cycle awaits debug.travel to the Xiaoxiang entry anchor, waits for ' + MEMORY_RENDER_FRAMES_PER_ARRIVAL + ' requestAnimationFrame ticks so the subscene is rendered, awaits debug.travel back to the main spawn anchor (' + MAIN_SPAWN_ANCHOR + '), then waits for ' + MEMORY_RENDER_FRAMES_PER_ARRIVAL + ' requestAnimationFrame ticks before reading getState/getMetrics. renderer.info.memory.geometries is WebGL-upload state, so sampling immediately after await travel would read bindings disposed from the old scene before the new one is rendered. Returning to the main spawn view keeps the rendered scene identical to the 17-geometry baseline. built.stats is the immediate owned-resource count.',
      geometries: {
        values: geometries,
        distinct: [...new Set(geometries)],
        constant17: geometries.length > 0 && geometries.every((value) => value === 17),
      },
      textures: {
        values: textures,
        distinct: [...new Set(textures)],
        allZero: textures.length > 0 && textures.every((value) => value === 0),
      },
      buildCount: {
        values: buildCounts,
        expected: samples.map((sample) => 1 + 2 * sample.cycle),
        matches: samples.every((sample) => sample.buildCount === 1 + 2 * sample.cycle),
      },
      disposeCount: {
        values: disposeCounts,
        expected: samples.map((sample) => 2 * sample.cycle),
        matches: samples.every((sample) => sample.disposeCount === 2 * sample.cycle),
        equalsBuildCountMinusOne: samples.every((sample) => sample.disposeCount === sample.buildCount - 1),
      },
      builtIsDisposedAtMain: samples.map((sample) => sample.builtIsDisposed),
      heapUsedBytes: trendOf(heapUsed),
      heapTotalBytes: trendOf(heapTotal),
      embedderHeapUsedBytes: trendOf(samples.map((sample) => sample.embedderHeapUsedBytes)),
      backingStorageBytes: trendOf(samples.map((sample) => sample.backingStorageBytes)),
      domNodes: trendOf(domNodes),
      cdpNodes: trendOf(cdpNodes),
      jsEventListeners: trendOf(jsEventListeners),
      cdpDocuments: trendOf(cdpDocuments),
      violationCount: violations.length,
      notes: 'heapUsedBytes is Runtime.getHeapUsage after HeapProfiler.collectGarbage at each sample (cycle 0 baseline plus cycles 1,5,10,15,20), after the rendered-frame waits described in method. GC noise is expected; trends are reported, not asserted, except geometry/texture/dispose invariants.',
    };

    return { samples, telemetry, violations, cyclesCompleted, summary };
  } finally {
    await cdp.detach().catch(() => undefined);
    await context.close().catch(() => undefined);
  }
}

function recordMemoryAssertions(memory) {
  if (!memory) return;
  const { samples, telemetry, violations, cyclesCompleted, summary } = memory;
  const sampledCycles = samples.map((sample) => sample.cycle);
  const expectedCycles = [0, ...MEMORY_SAMPLE_CYCLES];
  recordAssertion('memory.cyclesCompleted', cyclesCompleted === MEMORY_CYCLES, 'completed ' + cyclesCompleted + '/' + MEMORY_CYCLES + ' travel round trips');
  recordAssertion('memory.sampledCycles', JSON.stringify(sampledCycles) === JSON.stringify(expectedCycles),
    'GC samples at cycles ' + JSON.stringify(sampledCycles) + ' (expected ' + JSON.stringify(expectedCycles) + ')');
  recordAssertion('memory.geometriesConstant17', samples.length > 0 && samples.every((sample) => sample.geometries === 17) && telemetry.every((entry) => entry.geometries === 17),
    'rendererMemory.geometries samples=' + JSON.stringify(summary.geometries.values));
  recordAssertion('memory.texturesAlwaysZero', samples.length > 0 && samples.every((sample) => sample.textures === 0) && telemetry.every((entry) => entry.textures === 0),
    'rendererMemory.textures samples=' + JSON.stringify(summary.textures.values));
  recordAssertion('memory.disposeCountEqualsBuildCountMinusOne', samples.length > 0 && samples.every((sample) => sample.disposeCount === sample.buildCount - 1) && telemetry.every((entry) => entry.disposeCount === entry.buildCount - 1),
    'samples build=' + JSON.stringify(summary.buildCount.values) + ' dispose=' + JSON.stringify(summary.disposeCount.values));
  recordAssertion('memory.buildAndDisposeCountsExpected', samples.every((sample) => sample.buildCount === 1 + 2 * sample.cycle && sample.disposeCount === 2 * sample.cycle),
    'samples build=' + JSON.stringify(summary.buildCount.values) + ' dispose=' + JSON.stringify(summary.disposeCount.values) + ' (expected build=1+2*cycle, dispose=2*cycle)');
  recordAssertion('memory.builtSceneIsMainAndNotDisposed', samples.length > 0 && samples.every((sample) => sample.sceneId === MAIN_SCENE && sample.builtSceneId === MAIN_SCENE && sample.builtIsDisposed === false && sample.phase === 'roaming'),
    'sample scenes=' + JSON.stringify(samples.map((sample) => sample.sceneId)) + ' isDisposed=' + JSON.stringify(summary.builtIsDisposedAtMain));
  recordAssertion('memory.perCycleInvariantsNoViolations', violations.length === 0,
    violations.length === 0 ? 'all 20 completed cycles and 6 GC samples kept main/17 geometries/0 textures/dispose=build-1' : JSON.stringify(violations.slice(0, 10)));
}

function printStartupSummary(summary) {
  for (const field of ['firstOperableMs', 'firstRoamMs', 'wallGotoToStartMs', 'wallClickToRoamMs', 'wallTotalMs', 'firstRoamMinusFirstOperableMs']) {
    const entry = summary[field];
    process.stdout.write('  ' + field + ': min=' + entry.min + ' median=' + entry.median + ' max=' + entry.max + ' ms\n');
  }
}

async function main() {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const { channel, startupSamples: requestedStartupSamples } = parseArgs(process.argv.slice(2));
  if (process.env.GVG_E2E_SOFTWARE === '1') {
    process.stderr.write('stage1-perf refuses to run with GVG_E2E_SOFTWARE=1: this baseline requires the hardware WebGL backend. Unset GVG_E2E_SOFTWARE and retry.\n');
    process.exitCode = 1;
    return;
  }
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    process.stderr.write('dist/index.html is missing. Build the static app before running stage1-perf.\n');
    process.exitCode = 1;
    return;
  }
  const reportPath = path.join(ARTIFACTS, 'stage1-perf-' + channel + '.json');
  const diagnostics = createDiagnostics();
  const report = {
    generatedAt: new Date().toISOString(),
    channel,
    viewport: VIEWPORT,
    hardwareOnly: true,
    softwareEnvFlag: process.env.GVG_E2E_SOFTWARE ?? null,
    host: {
      platform: process.platform,
      release: os.release(),
      arch: os.arch(),
      node: process.version,
      cpuModel: os.cpus()[0]?.model ?? null,
      cpuCount: os.cpus().length,
      totalMemoryBytes: os.totalmem(),
      totalMemoryGiB: round(os.totalmem() / 1024 ** 3, 2),
      freeMemoryBytesAtStart: os.freemem(),
    },
    browser: {
      channel,
      version: null,
      executablePath: null,
      headless: true,
      userAgent: null,
      rendererBackend: null,
    },
    config: {
      startupSamplesRequested: requestedStartupSamples,
      freshContextPerStartupSample: true,
      warmupContexts: 1,
      frameSettleMs: STARTUP_SETTLE_MS,
      wHoldMs: W_HOLD_MS,
      memoryCycles: MEMORY_CYCLES,
      memorySampleCycles: [0, ...MEMORY_SAMPLE_CYCLES],
      memoryEntryAnchor: XIAOXIANG_ENTRY_ANCHOR,
      memoryReturnAnchor: MAIN_SPAWN_ANCHOR,
      memoryRenderFramesWaitedPerArrival: MEMORY_RENDER_FRAMES_PER_ARRIVAL,
      entryQuery: '?e2e=1',
      entryUrl: null,
    },
    warmupSample: null,
    startupSamples: [],
    startupSummary: null,
    frameMeasurement: null,
    fps: null,
    sceneSwitch: null,
    memorySamples: [],
    memoryTelemetry: [],
    memorySummary: null,
    diagnostics,
    assertions,
    phaseFailures,
    passed: false,
    failure: null,
  };

  let browser = null;
  let server = null;
  try {
    server = await startStaticServer(DIST);
    report.config.entryUrl = server.url + '?e2e=1';
    process.stdout.write('Stage 1 performance baseline: channel=' + channel + ' viewport=' + VIEWPORT.width + 'x' + VIEWPORT.height + ' hardwareOnly=true\n');
    process.stdout.write('Host: ' + report.host.cpuModel + ' | ' + report.host.cpuCount + ' CPUs | ' + report.host.totalMemoryGiB + ' GiB | node ' + report.host.node + '\n');

    const launched = await launchInstalledBrowser(channel, { software: false });
    browser = launched.browser;
    report.browser.version = launched.version;
    report.browser.executablePath = launched.executablePath;
    process.stdout.write('Browser: ' + channel + ' ' + launched.version + ' -> ' + launched.executablePath + '\n');

    process.stdout.write('\n[warm-up] one fresh context, not included in the startup summary\n');
    report.warmupSample = await measureStartupSample({ browser, baseUrl: server.url, diagnostics, index: 0, warm: true });
    report.browser.userAgent = report.warmupSample.userAgent;
    report.browser.rendererBackend = report.warmupSample.rendererBackend;
    process.stdout.write('  warm-up: firstOperable=' + report.warmupSample.firstOperableMs + ' ms firstRoam=' + report.warmupSample.firstRoamMs +
      ' ms wallGotoStart=' + report.warmupSample.wallGotoToStartMs + ' ms wallClickRoam=' + report.warmupSample.wallClickToRoamMs + ' ms | renderer=' +
      JSON.stringify(report.warmupSample.rendererBackend) + '\n');

    process.stdout.write('\n[startup] ' + requestedStartupSamples + ' fresh contexts (new context, no shared cache)\n');
    for (let index = 1; index <= requestedStartupSamples; index += 1) {
      const sample = await measureStartupSample({ browser, baseUrl: server.url, diagnostics, index, warm: false });
      report.startupSamples.push(sample);
      process.stdout.write('  #' + index + ': firstOperable=' + sample.firstOperableMs + ' firstRoam=' + sample.firstRoamMs +
        ' wallGotoStart=' + sample.wallGotoToStartMs + ' wallClickRoam=' + sample.wallClickToRoamMs + ' wallTotal=' + sample.wallTotalMs + ' ms\n');
    }
    report.startupSummary = summarizeStartupSamples(report.startupSamples);
    recordStartupAssertions(report, requestedStartupSamples);
    process.stdout.write('Startup summary (ms):\n');
    printStartupSummary(report.startupSummary);

    report.frameMeasurement = await measureFrames({ browser, baseUrl: server.url, diagnostics });
    report.fps = report.frameMeasurement.fps;
    recordFrameAssertions(report.frameMeasurement);
    process.stdout.write('\n[main-scene frames] settle=' + report.frameMeasurement.settleMs + ' ms, W held=' + report.frameMeasurement.holdMs + ' ms, player z ' +
      report.frameMeasurement.playerBefore.z + ' -> ' + report.frameMeasurement.playerAfter.z + ', scene=' + report.frameMeasurement.sceneAfter + '\n');
    process.stdout.write('  frames: count ' + report.fps.framesBefore.count + ' -> ' + report.fps.framesAfter.count + ' (delta ' + report.fps.deltaFrames +
      '), avgMs=' + report.fps.avgMs + ', p95Ms=' + report.fps.p95Ms + ', maxMs=' + report.fps.maxMs + ', lastMs=' + report.fps.lastMs +
      ', over33=' + report.fps.framesBefore.over33 + ' -> ' + report.fps.framesAfter.over33 + ' (delta ' + report.fps.deltaOver33 + ', ' + report.fps.over33PctOfDelta + '% of delta frames)\n');
    process.stdout.write('  FPS: avg=' + report.fps.avgFps + ', p95=' + report.fps.p95Fps + ', worstFrame=' + report.fps.worstFrameFps + '\n');
    process.stdout.write('  target outcomes: avg>=60(avgMs<=16.67) ' + report.fps.targets.avg60Fps.passed + ' (exact boundary ' + report.fps.targets.avg60Fps.exactBoundaryPassed + ') | p95<=33.33ms(30FPS) ' +
      report.fps.targets.p95AtLeast30Fps.passed + ' | everyFrame<=33.33ms(30FPS) ' + report.fps.targets.worstFrameAtLeast30Fps.passed +
      ' | avgHardFloor>=30 ' + report.fps.targets.avgHardFloor30Fps.passed + '\n');
    process.stdout.write('  renderer: ' + JSON.stringify(report.frameMeasurement.rendererBackend) + ' | rendererMemory=' + JSON.stringify(report.frameMeasurement.rendererMemoryAfter) +
      ' | built=' + JSON.stringify(report.frameMeasurement.builtAfter) + '\n');

    report.sceneSwitch = await measureSceneSwitch({ browser, baseUrl: server.url, diagnostics });
    recordSceneSwitchAssertions(report.sceneSwitch);
    process.stdout.write('\n[scene switch via road list -> Xiaoxiang]\n');
    for (const sample of report.sceneSwitch.samples) {
      process.stdout.write('  ' + sample.label + ': wall click -> roaming=' + sample.wallClickToRoamMs + ' ms, reached=' + sample.reached + ', scene=' + sample.stateSceneId + '\n');
    }
    process.stdout.write('  debug.travel return (Xiaoxiang -> main): wall=' + report.sceneSwitch.returnTravel.wallMs + ' ms, reached=' + report.sceneSwitch.returnTravel.reached + '\n');

    const memory = await measureMemory({ browser, baseUrl: server.url, diagnostics });
    report.memorySamples = memory.samples;
    report.memoryTelemetry = memory.telemetry;
    report.memorySummary = memory.summary;
    recordMemoryAssertions(memory);
    process.stdout.write('\n[memory] ' + memory.cyclesCompleted + ' main->xiaoxiang->main travel cycles; GC samples at cycles ' + JSON.stringify(memory.summary.sampleCycles) + '\n');
    for (const sample of memory.samples) {
      process.stdout.write('  cycle ' + String(sample.cycle).padStart(2) + ': geometries=' + sample.geometries + ' textures=' + sample.textures +
        ' build=' + sample.buildCount + ' dispose=' + sample.disposeCount + ' isDisposed=' + sample.builtIsDisposed +
        ' heapUsed=' + sample.heapUsedBytes + 'B heapTotal=' + sample.heapTotalBytes + 'B domNodes=' + sample.domNodes +
        ' cdpNodes=' + sample.cdpNodes + ' jsEventListeners=' + sample.jsEventListeners + '\n');
    }
    process.stdout.write('  trends: heapUsed ' + JSON.stringify(memory.summary.heapUsedBytes) + '\n');
    process.stdout.write('  trends: jsEventListeners ' + JSON.stringify(memory.summary.jsEventListeners) + '\n');
    process.stdout.write('  trends: domNodes ' + JSON.stringify(memory.summary.domNodes) + ' | cdpNodes ' + JSON.stringify(memory.summary.cdpNodes) + '\n');
  } catch (error) {
    addPhaseFailure('harness', error);
  } finally {
    if (browser) await browser.close().catch(() => undefined);
    if (server) await server.close().catch(() => undefined);
  }

  recordAssertion('diagnostics.noConsoleErrors', diagnostics.consoleErrors.length === 0,
    diagnostics.consoleErrors.length === 0 ? '0 console errors' : JSON.stringify(diagnostics.consoleErrors.slice(0, 5)));
  recordAssertion('diagnostics.noPageErrors', diagnostics.pageErrors.length === 0,
    diagnostics.pageErrors.length === 0 ? '0 uncaught page errors' : JSON.stringify(diagnostics.pageErrors.slice(0, 5)));
  recordAssertion('diagnostics.noFailedRequests', diagnostics.failedRequests.length === 0,
    diagnostics.failedRequests.length === 0 ? '0 failed requests' : JSON.stringify(diagnostics.failedRequests.slice(0, 5)));
  recordAssertion('diagnostics.noErrorResponses', diagnostics.badResponses.length === 0,
    diagnostics.badResponses.length === 0 ? '0 responses with status >= 400' : JSON.stringify(diagnostics.badResponses.slice(0, 5)));

  report.assertions = assertions;
  report.phaseFailures = phaseFailures;
  report.failure = phaseFailures[0] ?? null;
  const failedAssertions = assertions.filter((entry) => entry.passed === false);
  report.passed = phaseFailures.length === 0 && assertions.length > 0 && failedAssertions.length === 0;
  report.summary = {
    passed: report.passed,
    assertionCount: assertions.length,
    failedAssertions: failedAssertions.map((entry) => entry.id),
    phaseFailures: phaseFailures.map((entry) => entry.label + ': ' + entry.message),
    startup: report.startupSummary,
    fps: report.fps
      ? {
          avgFps: report.fps.avgFps,
          p95Fps: report.fps.p95Fps,
          worstFrameFps: report.fps.worstFrameFps,
          avgMs: report.fps.avgMs,
          p95Ms: report.fps.p95Ms,
          maxMs: report.fps.maxMs,
          deltaFrames: report.fps.deltaFrames,
          deltaOver33: report.fps.deltaOver33,
          targets: report.fps.targets,
        }
      : null,
    sceneSwitch: report.sceneSwitch
      ? {
          roadListWallMs: report.sceneSwitch.samples.map((sample) => sample.wallClickToRoamMs),
          debugReturnWallMs: report.sceneSwitch.returnTravel.wallMs,
      }
      : null,
    memory: report.memorySummary
      ? {
          geometries: report.memorySummary.geometries,
          textures: report.memorySummary.textures,
          buildCount: report.memorySummary.buildCount,
          disposeCount: report.memorySummary.disposeCount,
          heapUsedBytes: report.memorySummary.heapUsedBytes,
          heapTotalBytes: report.memorySummary.heapTotalBytes,
          domNodes: report.memorySummary.domNodes,
          cdpNodes: report.memorySummary.cdpNodes,
          jsEventListeners: report.memorySummary.jsEventListeners,
          cdpDocuments: report.memorySummary.cdpDocuments,
          violationCount: report.memorySummary.violationCount,
      }
      : null,
  };

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  process.stdout.write('\nAssertions: ' + (assertions.length - failedAssertions.length) + '/' + assertions.length + ' passed\n');
  if (failedAssertions.length > 0) {
    process.stdout.write('Failed assertions: ' + failedAssertions.map((entry) => entry.id).join(', ') + '\n');
  }
  if (phaseFailures.length > 0) {
    process.stderr.write('Phase failures: ' + phaseFailures.map((entry) => entry.label + ': ' + entry.message).join(' | ') + '\n');
  }
  process.stdout.write('Result: ' + (report.passed ? 'PASS' : 'FAIL') + ' | ' + channel + ' ' + (report.browser.version ?? 'unknown') + ' | report ' + reportPath + '\n');
  if (!report.passed) process.exitCode = 1;
}

main().catch((error) => {
  process.stderr.write('Performance harness error: ' + (error.stack ?? error) + '\n');
  process.exitCode = 1;
});
