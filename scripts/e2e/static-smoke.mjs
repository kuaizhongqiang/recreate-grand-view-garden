#!/usr/bin/env node
import assert from 'node:assert/strict';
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
const VIEWPORT = { width: 1440, height: 900 };
const CHANNELS = new Set(['edge', 'chrome']);
const ALLOWED_STATIC_EXTENSIONS = new Set(['.js', '.css', '.json', '.svg', '.webp', '.png', '.ico']);
// A hardware browser can finish loading the tiny local content package in well
// under one frame. Delay only the very first world.json response (as the
// existing E2E does) so the transient loading screen can be inspected live.
const CONTENT_DELAY_MS = 300;
const steps = [];

function parseArgs(argv) {
  let channel = 'edge';
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      process.stdout.write('Usage: node scripts/e2e/static-smoke.mjs [--browser=edge|chrome]\n');
      process.exit(0);
    }
    if (arg === '--browser') {
      channel = argv[index + 1] ?? '';
      index += 1;
    } else if (arg.startsWith('--browser=')) {
      channel = arg.slice('--browser='.length);
    } else {
      throw new Error('Unknown argument: ' + arg);
    }
  }
  if (!CHANNELS.has(channel)) throw new Error('--browser must be edge or chrome, got: ' + channel);
  return { channel };
}

function round(value) {
  return Math.round(value * 100) / 100;
}

function errorText(error) {
  if (error instanceof Error) return error.message;
  return String(error);
}

function serializeError(error) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack ?? null };
  }
  return { name: 'Error', message: String(error), stack: null };
}

async function runStep(scope, name, body) {
  const started = performance.now();
  try {
    const value = await body();
    const step = { scope, name, status: 'passed', duration_ms: round(performance.now() - started) };
    steps.push(step);
    process.stdout.write('  ok   ' + scope + ' :: ' + name + ' (' + step.duration_ms + ' ms)\n');
    return value;
  } catch (error) {
    const step = { scope, name, status: 'failed', duration_ms: round(performance.now() - started), error: errorText(error) };
    steps.push(step);
    process.stdout.write('  FAIL ' + scope + ' :: ' + name + '\n       ' + errorText(error) + '\n');
    throw error;
  }
}

function walkFiles(dir) {
  const files = [];
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkFiles(full));
    else if (entry.isFile()) files.push({ path: full, bytes: fs.statSync(full).size });
  }
  return files;
}

function toPosix(value) {
  return value.split(path.sep).join('/');
}

function inspectBuild() {
  const indexPath = path.join(DIST, 'index.html');
  assert.ok(fs.existsSync(indexPath), 'dist/index.html is missing. Run npm run build before this smoke.');
  const html = fs.readFileSync(indexPath, 'utf8');
  const references = [];
  for (const tagMatch of html.matchAll(/<(script|link|img)\b[^>]*>/gi)) {
    const tagName = tagMatch[1].toLowerCase();
    for (const attrMatch of tagMatch[0].matchAll(/\b(src|href)\s*=\s*(['"])([^'"]+)\2/gi)) {
      references.push({ tag: tagName, attribute: attrMatch[1].toLowerCase(), value: attrMatch[3] });
    }
  }
  assert.ok(references.some((item) => item.tag === 'script' && item.attribute === 'src'), 'index.html should reference a module script');
  assert.ok(references.some((item) => item.tag === 'link' && item.attribute === 'href'), 'index.html should reference linked assets');
  const checkedReferences = references.map((reference) => {
    const value = reference.value;
    assert.ok(!/^[a-z][a-z0-9+.-]*:/i.test(value), 'index.html reference must not be an absolute URL: ' + value);
    assert.ok(!value.startsWith('//'), 'index.html reference must not be protocol-relative: ' + value);
    assert.ok(!value.startsWith('/'), 'index.html reference must not be root-absolute: ' + value);
    const clean = value.split(/[?#]/)[0];
    assert.ok(clean.length > 0, 'index.html reference is empty: ' + value);
    const resolved = path.resolve(DIST, clean);
    assert.ok(resolved === DIST || resolved.startsWith(DIST + path.sep), 'index.html reference escapes dist: ' + value);
    assert.ok(fs.existsSync(resolved) && fs.statSync(resolved).isFile(), 'index.html reference is missing from dist: ' + value);
    return {
      ...reference,
      resolvedRelative: toPosix(path.relative(DIST, resolved)),
      exists: true,
      bytes: fs.statSync(resolved).size,
    };
  });
  const rootAbsolute = [...html.matchAll(/\b(?:src|href)\s*=\s*(['"])(\/[^'"]*)\1/gi)].map((match) => match[2]);
  assert.deepEqual(rootAbsolute, [], 'index.html must not contain root-absolute src/href values');

  const contentRelative = 'content/dev-sandbox/world.json';
  const contentPath = path.join(DIST, contentRelative);
  assert.ok(fs.existsSync(contentPath), 'dist/' + contentRelative + ' is missing');
  const contentRaw = fs.readFileSync(contentPath, 'utf8');
  let content;
  try {
    content = JSON.parse(contentRaw);
  } catch (error) {
    assert.fail('dist/' + contentRelative + ' is not valid JSON: ' + errorText(error));
  }
  assert.equal(content.contentVersion, '0.1.0', 'content manifest contentVersion');
  assert.equal(typeof content.worldId, 'string', 'content manifest worldId');
  assert.ok(Array.isArray(content.scenes) && content.scenes.length > 0, 'content manifest scenes should be a non-empty array');

  const allFiles = walkFiles(DIST);
  const assetFiles = allFiles
    .filter((file) => toPosix(path.relative(DIST, file.path)).startsWith('assets/'))
    .map((file) => ({ file: toPosix(path.relative(DIST, file.path)), bytes: file.bytes }))
    .sort((left, right) => left.file.localeCompare(right.file));
  const largestFiles = allFiles
    .map((file) => ({ file: toPosix(path.relative(DIST, file.path)), bytes: file.bytes }))
    .sort((left, right) => right.bytes - left.bytes)
    .slice(0, 6);

  return {
    indexHtml: {
      path: 'dist/index.html',
      bytes: fs.statSync(indexPath).size,
      references: checkedReferences,
      allReferencesRelativeAndValid: true,
    },
    content: {
      path: contentRelative,
      exists: true,
      bytes: fs.statSync(contentPath).size,
      validJson: true,
      worldId: content.worldId,
      contentVersion: content.contentVersion,
      sceneCount: content.scenes.length,
      sceneIds: content.scenes.map((scene) => scene.id),
    },
    assets: {
      count: assetFiles.length,
      totalBytes: assetFiles.reduce((sum, file) => sum + file.bytes, 0),
      files: assetFiles,
    },
    distTotals: {
      fileCount: allFiles.length,
      totalBytes: allFiles.reduce((sum, file) => sum + file.bytes, 0),
      largestFiles,
    },
  };
}

function stableBrowserPathCandidates(channel) {
  const localAppData = process.env.LOCALAPPDATA;
  const raw = channel === 'chrome'
    ? [
        localAppData ? path.join(localAppData, 'Google/Chrome/Application/chrome.exe') : null,
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
      ]
    : [
        localAppData ? path.join(localAppData, 'Microsoft/Edge/Application/msedge.exe') : null,
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
        'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
      ];
  return raw.filter(Boolean).map((candidate) => ({ path: candidate, exists: fs.existsSync(candidate) }));
}

function createCollector() {
  return {
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    badResponses: [],
    requests: [],
    responses: [],
  };
}

function attachCollector(page, collector) {
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const location = message.location();
    collector.consoleErrors.push({
      text: message.text(),
      url: location.url ?? null,
      line: location.lineNumber ?? null,
    });
  });
  page.on('pageerror', (error) => {
    collector.pageErrors.push({ message: error.message, stack: error.stack ? String(error.stack).split('\n').slice(0, 6).join('\n') : null });
  });
  page.on('requestfailed', (request) => {
    collector.failedRequests.push({
      url: request.url(),
      method: request.method(),
      resourceType: request.resourceType(),
      failure: request.failure()?.errorText ?? null,
    });
  });
  page.on('request', (request) => {
    collector.requests.push({ url: request.url(), method: request.method(), resourceType: request.resourceType() });
  });
  page.on('response', (response) => {
    const entry = {
      url: response.url(),
      status: response.status(),
      contentType: response.headers()['content-type'] ?? null,
    };
    collector.responses.push(entry);
    if (response.status() >= 400) collector.badResponses.push(entry);
  });
}

function summarizeNetwork(collector, baseUrl) {
  const expectedOrigin = new URL(baseUrl).origin;
  const basePath = new URL(baseUrl).pathname;
  const responseByUrl = new Map();
  for (const response of collector.responses) responseByUrl.set(response.url, response);
  const requests = collector.requests.map((request) => ({
    ...request,
    status: responseByUrl.get(request.url)?.status ?? null,
    contentType: responseByUrl.get(request.url)?.contentType ?? null,
  }));
  const origins = [...new Set(requests.map((request) => {
    try { return new URL(request.url).origin; } catch { return 'invalid:' + request.url; }
  }))];
  const outsideBase = requests.filter((request) => {
    try {
      const url = new URL(request.url);
      return url.origin !== expectedOrigin || !url.pathname.startsWith(basePath);
    } catch {
      return true;
    }
  });
  const nonStatic = requests.filter((request) => {
    try {
      const url = new URL(request.url);
      if (url.origin !== expectedOrigin) return true;
      if (url.pathname === basePath) return false;
      return !ALLOWED_STATIC_EXTENSIONS.has(path.extname(url.pathname).toLowerCase());
    } catch {
      return true;
    }
  });
  return {
    expectedOrigin,
    basePath,
    origins,
    requestCount: requests.length,
    requests,
    outsideBase,
    nonStatic,
    consoleErrors: collector.consoleErrors,
    pageErrors: collector.pageErrors,
    failedRequests: collector.failedRequests,
    badResponses: collector.badResponses,
  };
}

function assertNetworkClean(summary, label) {
  assert.deepEqual(summary.pageErrors, [], label + ': uncaught page errors');
  assert.deepEqual(summary.consoleErrors, [], label + ': console errors');
  assert.deepEqual(summary.failedRequests, [], label + ': failed requests');
  assert.deepEqual(summary.badResponses, [], label + ': responses with status >= 400');
  assert.deepEqual(summary.origins, [summary.expectedOrigin], label + ': request origins should be exactly the served origin');
  assert.deepEqual(summary.outsideBase, [], label + ': every request should stay beneath the configured base path');
  assert.deepEqual(summary.nonStatic, [], label + ': only same-origin static assets/content are expected');
  assert.ok(summary.requests.some((request) => request.resourceType === 'document'), label + ': a document request should be observed');
}

async function installPhaseTrace(page) {
  await page.addInitScript(() => {
    const trace = [];
    const state = { stopped: false };
    Object.defineProperty(window, '__gvgSmokeTrace', { value: trace, configurable: true });
    Object.defineProperty(window, '__gvgSmokeTraceStop', {
      value: () => { state.stopped = true; },
      configurable: true,
    });
    const sample = () => {
      let phase = null;
      try { phase = window.__gvgStage1?.getState?.().phase ?? null; } catch { phase = null; }
      const uiRoot = document.querySelector('[data-ui-root]');
      const screen = uiRoot?.getAttribute('data-screen') ?? null;
      const previous = trace[trace.length - 1];
      if (!previous || previous.phase !== phase || previous.screen !== screen) {
        const entry = { at: Math.round(performance.now() * 10) / 10, phase, screen, visible: false, text: '' };
        if (uiRoot) {
          const rect = uiRoot.getBoundingClientRect();
          const style = getComputedStyle(uiRoot);
          entry.visible = rect.width > 0 && rect.height > 0 && style.display !== 'none' &&
            style.visibility !== 'hidden' && Number(style.opacity) > 0;
          entry.rect = { width: Math.round(rect.width), height: Math.round(rect.height) };
          entry.text = uiRoot.innerText.replace(/\s+/g, ' ').trim().slice(0, 160);
        }
        trace.push(entry);
      }
    };
    const tick = () => {
      if (state.stopped) return;
      sample();
      window.setTimeout(tick, 5);
    };
    window.setTimeout(tick, 0);
  });
}

async function readTrace(page, stop = true) {
  return page.evaluate((shouldStop) => {
    if (shouldStop) window.__gvgSmokeTraceStop?.();
    return (window.__gvgSmokeTrace ?? []).slice();
  }, stop);
}

// Runs inside the page through waitForFunction. It returns a snapshot only
// while the loading root is genuinely laid out and visible; once the app has
// moved on it reports a miss so the caller can fall back to the init-script
// phase trace instead of failing on a transient state that was simply faster
// than a CDP round-trip.
function probeLoadingState() {
  const state = window.__gvgStage1?.getState?.();
  if (!state) return false;
  if (state.phase === 'start' || state.phase === 'roaming' || state.phase === 'error') {
    return { missed: true, phase: state.phase };
  }
  if (state.phase !== 'loading') return false;
  const root = document.querySelector('[data-ui-root]');
  if (!root || root.getAttribute('data-screen') !== 'loading') return false;
  const rect = root.getBoundingClientRect();
  const style = getComputedStyle(root);
  const visible = rect.width > 0 && rect.height > 0 && style.display !== 'none' &&
    style.visibility !== 'hidden' && Number(style.opacity) > 0;
  if (!visible) return false;
  return {
    missed: false,
    phase: 'loading',
    screen: 'loading',
    visible: true,
    rect: { width: Math.round(rect.width), height: Math.round(rect.height) },
    text: root.innerText.replace(/\s+/g, ' ').trim().slice(0, 240),
  };
}

async function runStage1Case({ browser, baseName, baseUrl }) {
  const scope = baseName + '/stage1';
  const collector = createCollector();
  const context = await browser.newContext({ viewport: VIEWPORT });
  const result = { baseName, baseUrl, passed: false };
  let page = null;
  try {
    page = await context.newPage();
    attachCollector(page, collector);
    await installPhaseTrace(page);
    let delayedFirstContent = false;
    await page.route('**/content/dev-sandbox/world.json', async (route) => {
      if (!delayedFirstContent) {
        delayedFirstContent = true;
        await new Promise((resolve) => setTimeout(resolve, CONTENT_DELAY_MS));
      }
      await route.continue();
    });

    await runStep(scope, 'GET base ?e2e=1 returns the built document', async () => {
      const response = await page.goto(baseUrl + '?e2e=1', { waitUntil: 'domcontentloaded', timeout: 30000 });
      assert.ok(response, 'navigation returned no response');
      assert.equal(response.status(), 200, 'document HTTP status');
    });

    const liveLoadingPromise = page.waitForFunction(probeLoadingState, null, { timeout: 4000, polling: 5 })
      .then((handle) => handle.jsonValue())
      .then((value) => (value && value.missed === false ? value : null))
      .catch(() => null);

    await runStep(scope, 'Start shows roam/RPG/animation entries and test label', async () => {
      await page.waitForFunction(() => window.__gvgStage1?.getState().phase === 'start', null, { timeout: 20000, polling: 20 });
      const start = page.locator('[data-ui-root][data-screen="start"]');
      await start.waitFor({ state: 'visible', timeout: 5000 });
      const state = await page.evaluate(() => window.__gvgStage1.getState());
      result.stateAtStart = state;
      assert.equal(state.phase, 'start');
      const startText = await start.innerText();
      assert.ok(startText.includes('功能验证环境 · 非正式内容'), 'Start should carry the test-only label');
      assert.equal(state.testLabel, '功能验证环境 · 非正式内容');
      const roam = page.locator('[data-action="start-roam"]');
      const rpg = page.locator('[data-action="start-rpg"]');
      const animation = page.locator('[data-action="start-animation"]');
      assert.equal(await roam.count(), 1, 'one start-roam entry');
      assert.equal(await rpg.count(), 1, 'one RPG entry');
      assert.equal(await animation.count(), 1, 'one animation entry');
      assert.ok((await roam.innerText()).includes('漫游'), 'roam entry label');
      assert.ok((await rpg.innerText()).includes('RPG'), 'RPG entry label');
      assert.ok((await animation.innerText()).includes('动画'), 'animation entry label');
      assert.equal(await roam.isVisible(), true);
      assert.equal(await rpg.isVisible(), true);
      assert.equal(await animation.isVisible(), true);
      assert.equal(await roam.isEnabled(), true);
      assert.equal(await page.locator('[data-ui-root][data-screen="loading"]').count(), 0, 'loading screen should be gone at Start');
      result.startText = startText.replace(/\s+/g, ' ').trim().slice(0, 500);
    });

    await runStep(scope, 'loading was observed and visible before Start (first content response delayed ' + CONTENT_DELAY_MS + ' ms)', async () => {
      const live = await liveLoadingPromise;
      const traceBeforeStart = [];
      for (const entry of await readTrace(page, false)) {
        if (entry.phase === 'start') break;
        traceBeforeStart.push(entry);
      }
      const traced = traceBeforeStart.find((entry) => entry.phase === 'loading' && entry.screen === 'loading');
      const observation = live ?? (traced ? { ...traced, missed: false } : null);
      assert.ok(observation, 'loading state should be observed before Start');
      assert.equal(observation.visible, true, 'loading root should be laid out and visible');
      assert.match(observation.text ?? '', /正在/, 'loading screen should say it is preparing or loading');
      result.loadingObservation = { ...observation, source: live ? 'live-poll' : 'phase-trace' };
    });

    await runStep(scope, 'click Start roam shows loading and then reaches main roaming', async () => {
      await page.locator('[data-action="start-roam"]').click();
      const liveRoamLoadingPromise = page.waitForFunction(probeLoadingState, null, { timeout: 3000, polling: 5 })
        .then((handle) => handle.jsonValue())
        .then((value) => (value && value.missed === false ? value : null))
        .catch(() => null);
      await page.waitForFunction(() => {
        const state = window.__gvgStage1?.getState();
        return state?.phase === 'roaming' && state.sceneId === 'scene-blockout-main';
      }, null, { timeout: 20000, polling: 20 });
      await page.locator('[data-ui-root][data-screen="roaming"]').waitFor({ state: 'visible', timeout: 5000 });
      const state = await page.evaluate(() => window.__gvgStage1.getState());
      result.stateAfterRoam = state;
      const trace = await readTrace(page, true);
      result.phaseTrace = trace;
      const startIndex = trace.findIndex((entry) => entry.phase === 'start');
      const tracedLoading = trace.slice(startIndex + 1).find((entry) => entry.phase === 'loading' && entry.screen === 'loading');
      const liveRoamLoading = await liveRoamLoadingPromise;
      const roamLoading = liveRoamLoading ?? (tracedLoading ? { ...tracedLoading, missed: false } : null);
      assert.ok(roamLoading, 'loading state should be observed after clicking roam');
      assert.equal(roamLoading.visible, true, 'loading root during scene entry should be visible');
      assert.match(roamLoading.text ?? '', /正在/, 'scene-entry loading should show status text');
      result.enterRoamLoadingObservation = { ...roamLoading, source: liveRoamLoading ? 'live-poll' : 'phase-trace' };
      assert.equal(state.phase, 'roaming');
      assert.equal(state.sceneId, 'scene-blockout-main');
      assert.equal(state.sceneKind, 'main');
      assert.equal(state.context, 'world');
      assert.equal(state.contentVersion, '0.1.0');
      assert.equal(state.error, null);
      assert.deepEqual(state.modal, []);
    });

    await runStep(scope, 'main HUD keeps test label and exposes three road-list entries', async () => {
      const text = await page.locator('body').innerText();
      assert.ok(text.includes('功能验证环境 · 非正式内容'), 'roaming HUD should keep the test-only label');
      assert.equal(await page.locator('[data-action="travel"]').count(), 3, 'three road-list travel actions');
      assert.equal(await page.locator('[data-road-id]').count(), 3, 'three road-list entries');
      assert.deepEqual(
        await page.locator('[data-road-id] .stage1-roadlist__label').allInnerTexts(),
        ['怡红院', '潇湘馆', '贾母屋子'],
      );
    });

    await runStep(scope, 'phase trace shows loading before Start and loading before roaming', async () => {
      const trace = result.phaseTrace;
      const firstStart = trace.findIndex((entry) => entry.phase === 'start');
      assert.ok(firstStart > 0, 'Start should appear in the phase trace');
      assert.ok(
        trace.slice(0, firstStart).some((entry) => entry.phase === 'loading' && entry.screen === 'loading' && entry.visible === true),
        'loading screen should be observed before Start',
      );
      const afterStart = trace.slice(firstStart + 1);
      const loadingIndex = afterStart.findIndex((entry) => entry.phase === 'loading' && entry.screen === 'loading' && entry.visible === true);
      const roamingIndex = afterStart.findIndex((entry) => entry.phase === 'roaming' && entry.screen === 'roaming');
      assert.ok(loadingIndex >= 0, 'loading should be observed after clicking roam');
      assert.ok(roamingIndex > loadingIndex, 'roaming should follow that loading entry');
    });

    await runStep(scope, 'all requests are same-origin static assets/content and return clean', async () => {
      await page.waitForTimeout(120);
      const network = summarizeNetwork(collector, baseUrl);
      result.network = network;
      assertNetworkClean(network, scope);
    });
    result.passed = true;
  } catch (error) {
    result.passed = false;
    result.error = serializeError(error);
    result.network = summarizeNetwork(collector, baseUrl);
    if (page) {
      try {
        await page.screenshot({ path: path.join(ARTIFACTS, 'stage1-static-smoke-' + result.baseName + '-failure.png'), fullPage: true });
      } catch {
        // Failure capture is best effort.
      }
    }
  } finally {
    await context.close().catch(() => undefined);
  }
  return result;
}

async function runShaderPreviewCase({ browser, baseName, baseUrl }) {
  const scope = baseName + '/shader-preview';
  const collector = createCollector();
  const context = await browser.newContext({ viewport: VIEWPORT });
  const result = { baseName, baseUrl, passed: false };
  let page = null;
  try {
    page = await context.newPage();
    attachCollector(page, collector);

    await runStep(scope, 'GET base ?preview=shader shows the shader preview shell', async () => {
      const response = await page.goto(baseUrl + '?preview=shader', { waitUntil: 'domcontentloaded', timeout: 30000 });
      assert.ok(response, 'navigation returned no response');
      assert.equal(response.status(), 200, 'document HTTP status');
      await page.locator('[data-component="shaderPreview"]').waitFor({ state: 'visible', timeout: 12000 });
    });

    await runStep(scope, 'shader preview mounts a WebGL canvas with positive size', async () => {
      await page.locator('#app canvas').first().waitFor({ state: 'attached', timeout: 12000 });
      await page.waitForFunction(() => {
        const canvas = document.querySelector('#app canvas');
        if (!canvas) return false;
        const rect = canvas.getBoundingClientRect();
        const error = document.querySelector('[data-sp-error]');
        return canvas.width > 0 && canvas.height > 0 && rect.width > 0 && rect.height > 0 && (!error || error.hidden);
      }, null, { timeout: 12000, polling: 50 });
      const canvas = await page.evaluate(() => {
        const element = document.querySelector('#app canvas');
        const rect = element.getBoundingClientRect();
        const gl = element.getContext('webgl2') ?? element.getContext('webgl');
        return {
          width: element.width,
          height: element.height,
          cssWidth: Math.round(rect.width),
          cssHeight: Math.round(rect.height),
          webgl: Boolean(gl),
          errorHidden: document.querySelector('[data-sp-error]')?.hidden ?? true,
        };
      });
      result.canvas = canvas;
      assert.equal(canvas.webgl, true, 'shader preview canvas should own a WebGL context');
      assert.equal(canvas.errorHidden, true, 'shader preview WebGL error notice should stay hidden');
    });

    await runStep(scope, 'shader preview shows expected controls and a live render loop', async () => {
      const text = await page.locator('[data-component="shaderPreview"]').innerText();
      for (const expected of ['Shader 预览', '渲染参数', '镜头视角', '自动环绕', '重置', '返回界面原型']) {
        assert.ok(text.includes(expected), 'shader preview should include the control text: ' + expected);
      }
      assert.equal(await page.locator('[data-sp-control]').count(), 6, 'six range controls');
      assert.equal(await page.locator('[data-sp-camera]').count(), 4, 'four camera presets');
      assert.equal(await page.locator('[data-sp-mood]').count(), 3, 'three mood presets');
      await page.waitForFunction(() => {
        const value = document.querySelector('[data-sp-stat="fps"]')?.textContent?.trim() ?? '';
        return value !== '' && value !== '--' && Number.isFinite(Number(value)) && Number(value) > 0;
      }, null, { timeout: 10000, polling: 100 });
      result.stats = await page.evaluate(() => ({
        fps: document.querySelector('[data-sp-stat="fps"]')?.textContent?.trim() ?? null,
        calls: document.querySelector('[data-sp-stat="calls"]')?.textContent?.trim() ?? null,
        triangles: document.querySelector('[data-sp-stat="triangles"]')?.textContent?.trim() ?? null,
      }));
      assert.ok(Number(result.stats.fps) > 0, 'fps stat should be a positive number');
      assert.ok(Number(result.stats.calls) > 0, 'draw call stat should be positive');
      assert.ok(result.stats.triangles && result.stats.triangles !== '--', 'triangle stat should be populated');
    });

    await runStep(scope, 'shader preview requests stay same-origin beneath the base path with no errors', async () => {
      await page.waitForTimeout(150);
      const network = summarizeNetwork(collector, baseUrl);
      result.network = network;
      assertNetworkClean(network, scope);
    });
    result.passed = true;
  } catch (error) {
    result.passed = false;
    result.error = serializeError(error);
    result.network = summarizeNetwork(collector, baseUrl);
    if (page) {
      try {
        await page.screenshot({ path: path.join(ARTIFACTS, 'stage1-static-smoke-' + result.baseName + '-shader-failure.png'), fullPage: true });
      } catch {
        // Failure capture is best effort.
      }
    }
  } finally {
    await context.close().catch(() => undefined);
  }
  return result;
}

async function runMockupPreviewCase({ browser, baseName, baseUrl }) {
  const scope = baseName + '/mockup-preview';
  const collector = createCollector();
  const context = await browser.newContext({ viewport: VIEWPORT });
  const result = { baseName, baseUrl, passed: false };
  let page = null;
  try {
    page = await context.newPage();
    attachCollector(page, collector);

    await runStep(scope, 'GET base ?preview=mockup#/start shows the start component', async () => {
      const response = await page.goto(baseUrl + '?preview=mockup#/start', { waitUntil: 'domcontentloaded', timeout: 30000 });
      assert.ok(response, 'navigation returned no response');
      assert.equal(response.status(), 200, 'document HTTP status');
      const start = page.locator('[data-component="start"]');
      await start.waitFor({ state: 'visible', timeout: 12000 });
      const text = await start.innerText();
      assert.ok(text.includes('大观园'), 'mockup start should show its title');
      assert.ok(text.includes('启卷入园'), 'mockup start should show the primary link copy');
      assert.equal(await page.evaluate(() => window.location.hash), '#/start');
      result.text = text.replace(/\s+/g, ' ').trim().slice(0, 300);
    });

    await runStep(scope, 'mockup preview images load from the configured base path', async () => {
      await page.waitForLoadState('load', { timeout: 15000 });
      await page.waitForFunction(() => Array.from(document.images).every((image) => image.complete), null, { timeout: 8000, polling: 50 });
      const images = await page.evaluate(() => Array.from(document.images).map((image) => ({
        src: image.getAttribute('src'),
        complete: image.complete,
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
      })));
      result.images = images;
      assert.ok(images.length > 0, 'the mockup start screen should include its illustration');
      for (const image of images) {
        assert.equal(image.complete, true, 'image should finish loading: ' + image.src);
        assert.ok(image.naturalWidth > 0 && image.naturalHeight > 0, 'image should decode with a positive natural size: ' + image.src);
      }
    });

    await runStep(scope, 'mockup preview requests stay same-origin beneath the base path with no errors', async () => {
      await page.waitForTimeout(120);
      const network = summarizeNetwork(collector, baseUrl);
      result.network = network;
      assertNetworkClean(network, scope);
    });
    result.passed = true;
  } catch (error) {
    result.passed = false;
    result.error = serializeError(error);
    result.network = summarizeNetwork(collector, baseUrl);
    if (page) {
      try {
        await page.screenshot({ path: path.join(ARTIFACTS, 'stage1-static-smoke-' + result.baseName + '-mockup-failure.png'), fullPage: true });
      } catch {
        // Failure capture is best effort.
      }
    }
  } finally {
    await context.close().catch(() => undefined);
  }
  return result;
}

async function main() {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const { channel } = parseArgs(process.argv.slice(2));
  const reportPath = path.join(ARTIFACTS, 'stage1-static-smoke-' + channel + '.json');
  const report = {
    generatedAt: new Date().toISOString(),
    channel,
    viewport: VIEWPORT,
    contentDelayForLoadingObservationMs: CONTENT_DELAY_MS,
    host: {
      platform: process.platform,
      release: os.release(),
      arch: os.arch(),
      node: process.version,
      cpuModel: os.cpus()[0]?.model ?? null,
      cpuCount: os.cpus().length,
      totalMemoryBytes: os.totalmem(),
    },
    browser: {
      channel,
      version: null,
      executablePath: null,
      stablePathCandidates: {
        edge: stableBrowserPathCandidates('edge'),
        chrome: stableBrowserPathCandidates('chrome'),
      },
    },
    build: null,
    bases: [],
    steps,
    passed: false,
    failure: null,
  };

  let browser = null;
  const servers = [];
  try {
    process.stdout.write('Stage 1 static build smoke: browser=' + channel + ', viewport=' + VIEWPORT.width + 'x' + VIEWPORT.height + '\n');
    process.stdout.write('Stable Chrome candidates: ' + report.browser.stablePathCandidates.chrome
      .map((candidate) => candidate.path + (candidate.exists ? ' [exists]' : ' [absent]')).join(' | ') + '\n');
    report.build = await runStep('build', 'dist/index.html references are relative + valid and content JSON exists', inspectBuild);

    servers.push(await startStaticServer(DIST));
    servers.push(await startStaticServer(DIST, { prefix: '/garden' }));
    const baseUrls = [
      { name: 'root', url: servers[0].url },
      { name: 'subpath', url: servers[1].url },
    ];
    const launched = await launchInstalledBrowser(channel);
    browser = launched.browser;
    report.browser.version = launched.version;
    report.browser.executablePath = launched.executablePath;
    process.stdout.write('Browser: ' + channel + ' ' + launched.version + ' -> ' + launched.executablePath + '\n');

    for (const base of baseUrls) {
      process.stdout.write('\n[' + base.name + '] ' + base.url + '\n');
      const entry = { name: base.name, baseUrl: base.url, stage1: null, shaderPreview: null, mockupPreview: null };
      entry.stage1 = await runStage1Case({ browser, baseName: base.name, baseUrl: base.url });
      entry.shaderPreview = await runShaderPreviewCase({ browser, baseName: base.name, baseUrl: base.url });
      entry.mockupPreview = await runMockupPreviewCase({ browser, baseName: base.name, baseUrl: base.url });
      report.bases.push(entry);
    }
  } catch (error) {
    report.failure = serializeError(error);
    process.stderr.write('\nFAILED ' + channel + ': ' + errorText(error) + '\n');
  } finally {
    if (browser) await browser.close().catch(() => undefined);
    for (const server of servers) await server.close().catch(() => undefined);
  }

  const caseResults = report.bases.flatMap((base) => [base.stage1, base.shaderPreview, base.mockupPreview]).filter(Boolean);
  const flatChecks = [
    report.build?.indexHtml?.allReferencesRelativeAndValid === true,
    report.build?.content?.validJson === true,
    ...caseResults.map((caseResult) => caseResult.passed === true),
  ];
  const failedSteps = steps.filter((step) => step.status !== 'passed').length;
  report.passed = report.failure === null && flatChecks.length > 0 && flatChecks.every(Boolean);
  report.summary = {
    passed: report.passed,
    totalSteps: steps.length,
    passedSteps: steps.filter((step) => step.status === 'passed').length,
    failedSteps,
    cases: caseResults.map((caseResult) => ({
      base: caseResult.baseName,
      scope: caseResult.error ? caseResult.error.message.split(':')[0] : null,
      passed: caseResult.passed,
    })),
    basesVerified: report.bases.map((base) => base.name),
  };
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  if (report.build) {
    process.stdout.write('\nBuild: ' + report.build.indexHtml.references.length + ' index references valid; content ' +
      report.build.content.contentVersion + ' (' + report.build.content.sceneCount + ' scenes, ' + report.build.content.bytes + ' bytes); ' +
      report.build.assets.count + ' asset files, ' + report.build.assets.totalBytes + ' bytes; ' +
      report.build.distTotals.fileCount + ' dist files, ' + report.build.distTotals.totalBytes + ' bytes\n');
  }
  process.stdout.write('Result: ' + (report.passed ? 'PASS' : 'FAIL') + ' | bases: ' +
    report.bases.map((base) => base.name + '=' + [base.stage1?.passed, base.shaderPreview?.passed, base.mockupPreview?.passed].join('/')).join(', ') +
    ' | steps ' + report.summary.passedSteps + '/' + report.summary.totalSteps + '\n');
  process.stdout.write('Report: ' + reportPath + '\n');
  if (!report.passed) {
    if (report.failure) process.stderr.write('Fatal: ' + report.failure.message + '\n');
    for (const step of steps.filter((entry) => entry.status !== 'passed')) {
      process.stderr.write('Failed step [' + step.scope + '] ' + step.name + ': ' + step.error + '\n');
    }
    process.exitCode = 1;
  }
}

main().catch((error) => {
  process.stderr.write('Static smoke harness error: ' + (error.stack ?? error) + '\n');
  process.exitCode = 1;
});
