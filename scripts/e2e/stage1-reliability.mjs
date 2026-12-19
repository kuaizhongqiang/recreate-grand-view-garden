import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { startStaticServer } from './static-server.mjs';
import { launchInstalledBrowser, describeHost } from './browser.mjs';
import {
  ARTIFACTS,
  DIST,
  Diagnostics,
  assertDistBuilt,
  delay,
  parseCli,
  printFailureDetails,
  printUsage,
  round,
  runScenario,
  suiteSummary,
  writeReport,
} from './checks.mjs';

const SCRIPT = 'stage1-reliability.mjs';
const cli = parseCli(process.argv.slice(2));
if (cli.help) {
  printUsage(SCRIPT);
  process.exit(0);
}
const CHANNEL = cli.channel;
const VIEWPORT = { width: 1280, height: 720 };
const PREFIX = '/garden/';
const MAIN = 'scene-blockout-main';
const XIAOXIANG = 'scene-blockout-xiaoxiang';
const YIHONG = 'scene-blockout-yihong';
const JIAMU = 'scene-blockout-jiamu';
const ANCHORS = {
  mainSpawn: 'anchor-main-spawn',
  xiaoxiangEntry: 'anchor-blockout-xiaoxiang-entry',
  mainXiaoxiangReturn: 'anchor-blockout-main-xiaoxiang-return',
  mainYihongReturn: 'anchor-blockout-main-yihong-return',
};
const WORLD_PATH = 'content/dev-sandbox/world.json';
const E2E_QUERY = '?e2e=1';
const GEOMETRY_COUNT_MAIN = 17;
const ROUND_TRIPS = 20;
const SAMPLE_EVERY = 5;
const EXIT_REENTER_LOOPS = 3;

const getState = (page) => page.evaluate(() => window.__gvgStage1.getState());
const getMetrics = (page) => page.evaluate(() => window.__gvgStage1.getMetrics());

async function waitPhase(page, phase, timeout = 15000) {
  await page.waitForFunction(
    (wanted) => window.__gvgStage1 && window.__gvgStage1.getState().phase === wanted,
    phase,
    { timeout, polling: 25 },
  );
}

async function waitRoam(page, sceneId, timeout = 15000) {
  await page.waitForFunction(
    (wanted) => {
      const state = window.__gvgStage1?.getState();
      return state && state.phase === 'roaming' && state.sceneId === wanted;
    },
    sceneId,
    { timeout, polling: 25 },
  );
}

async function openPage(browser, options = {}) {
  const context = await browser.newContext({ viewport: VIEWPORT });
  if (options.init) await context.addInitScript(options.init, options.initArg);
  const page = await context.newPage();
  const diag = new Diagnostics(page, {
    allowConsoleError: options.allowConsoleError,
    allowRequestFailed: options.allowRequestFailed,
  });
  return { context, page, diag };
}

async function openStart(page, url, { viaKeyboard = false } = {}) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await waitPhase(page, 'start');
  if (viaKeyboard) {
    await page.keyboard.press('Enter');
  } else {
    await page.locator('[data-action="start-roam"]').click();
  }
}

async function travel(page, sceneId, anchorId) {
  const result = await page.evaluate(
    (args) => window.__gvgStage1.travel(args.sceneId, args.anchorId),
    { sceneId, anchorId },
  );
  return result;
}

/** Wait for rendered animation frames so renderer.info reflects the new scene upload. */
async function waitFrames(page, count = 2) {
  await page.evaluate((frames) => new Promise((resolve) => {
    let left = frames;
    const tick = () => {
      left -= 1;
      if (left <= 0) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), count);
}

function worldPathMatches(entry) {
  if (!entry.url) return false;
  return entry.url.endsWith('/' + WORLD_PATH) || entry.url.endsWith(WORLD_PATH);
}

const allowWorldAbortConsole = (entry) =>
  worldPathMatches(entry) && /Failed to load resource|net::ERR|ERR_FAILED/i.test(entry.text);
const allowWorldAbortRequest = (entry) => worldPathMatches(entry);

function roundTripMetrics(sample) {
  return {
    label: sample.label,
    cycle: sample.cycle,
    touch: sample.touch,
    geometries: sample.geometries,
    textures: sample.textures,
    builtStats: sample.builtStats,
    builtSceneId: sample.builtSceneId,
    domNodes: sample.domNodes,
    cdpDomNodes: sample.cdpDomNodes,
    documents: sample.documents,
    listeners: sample.listeners,
    heapUsed: sample.heapUsed,
    heapTotal: sample.heapTotal,
  };
}

async function main() {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  assertDistBuilt();
  const server = await startStaticServer(DIST, { prefix: PREFIX });
  const launched = await launchInstalledBrowser(CHANNEL);
  const suite = {
    name: 'stage1-reliability',
    channel: CHANNEL,
    browserVersion: launched.version,
    executablePath: launched.executablePath,
    node: process.version,
    host: describeHost(),
    viewport: VIEWPORT,
    prefix: PREFIX,
    serverUrl: server.url,
    startedAt: new Date().toISOString(),
    scenarios: [],
    limitations: [],
  };
  const base = server.url + E2E_QUERY;
  const browser = launched.browser;
  let hardFailure = null;
  try {
    // ------------------------------------------------------------------
    // 0. Deployment subpath smoke: every later scenario uses /garden/.
    // ------------------------------------------------------------------
    await runScenario(suite, 'deployment-subpath', async ({ step, state: run }) => {
      const { context, page, diag } = await openPage(browser);
      run.page = page;
      run.track(context);
      {
        await step('static build loads beneath the configured /garden/ subpath', async () => {
          await page.goto(base, { waitUntil: 'domcontentloaded' });
          await waitPhase(page, 'start');
          const state = await getState(page);
          assert.equal(state.phase, 'start');
          assert.equal(state.error, null);
          const contentRequests = diag.requests.filter((request) => worldPathMatches(request));
          assert.equal(contentRequests.length, 1, 'expected exactly one world.json request');
          const contentUrl = new URL(contentRequests[0].url);
          assert.equal(contentUrl.pathname, PREFIX + WORLD_PATH, 'content must load beneath the deployment prefix');
          assert.equal(contentUrl.origin, new URL(server.url).origin);
          assert.ok(diag.requests.every((request) => new URL(request.url).pathname.startsWith(PREFIX)), 'every request stays under /garden/');
          return { contentUrl: contentRequests[0].url, requestCount: diag.requests.length };
        });
        await step('subpath build enters the main scene and renders 17 geometries', async () => {
          await page.locator('[data-action="start-roam"]').click();
          await waitRoam(page, MAIN);
          await waitFrames(page, 2);
          const state = await getState(page);
          const metrics = await getMetrics(page);
          assert.equal(state.sceneId, MAIN);
          assert.equal(metrics.rendererMemory.geometries, GEOMETRY_COUNT_MAIN);
          assert.equal(metrics.rendererMemory.textures, 0);
          diag.assertClean('subpath');
          return { sceneId: state.sceneId, touch: state.touch, rendererMemory: metrics.rendererMemory, contentVersion: state.contentVersion };
        });
      }
    }, { failureBase: 'stage1-reliability-' + CHANNEL + '-subpath' });

    // ------------------------------------------------------------------
    // 1. Missing content: readable alert, retry, return-start recovery.
    // ------------------------------------------------------------------
    await runScenario(suite, 'missing-content-recovery', async ({ step, state: run }) => {
      const pattern = '**/' + WORLD_PATH;
      const first = await openPage(browser, { allowConsoleError: allowWorldAbortConsole, allowRequestFailed: allowWorldAbortRequest });
      run.page = first.page;
      run.track(first.context);
      {
        await first.page.route(pattern, (route) => route.abort('failed'));
        await step('aborted world.json shows a readable role=alert error with focused retry and visible return-start', async () => {
          await first.page.goto(base, { waitUntil: 'domcontentloaded' });
          await waitPhase(first.page, 'error', 12000);
          const alert = first.page.locator('[role="alert"]');
          await alert.waitFor({ state: 'visible', timeout: 3000 });
          const text = (await alert.innerText()).trim();
          assert.ok(text.length > 20, 'error text must be readable');
          const state = await getState(first.page);
          assert.equal(state.phase, 'error');
          assert.match(state.error.message, /world\.json/);
          assert.match(text, /无法启动|失败|无法继续/);
          assert.match(text, /重试/);
          assert.match(text, /返回 Start/);
          assert.match(text, /内容资源|内容包|world\.json/);
          assert.equal(await first.page.locator('[data-action="retry-load"]').isVisible(), true);
          assert.equal(await first.page.locator('[data-action="return-start"]').isVisible(), true);
          assert.equal(await first.page.locator('[data-action="retry-load"]').isEnabled(), true);
          const focus = await first.page.evaluate(() => {
            const active = document.activeElement;
            return { action: active?.getAttribute('data-action') ?? null, outline: active ? getComputedStyle(active).outlineStyle + ' ' + getComputedStyle(active).outlineWidth : null };
          });
          assert.equal(focus.action, 'retry-load', 'retry must receive initial error focus');
          assert.match(focus.outline, /^(solid|dashed|dotted) [1-9]/);
          assert.equal(first.diag.pageErrors.length, 0, 'missing content must not raise unhandled page errors');
          assert.equal(first.diag.consoleErrors.length, 0, 'unexpected console errors: ' + JSON.stringify(first.diag.consoleErrors));
          assert.ok(first.diag.expectedConsoleErrors.length >= 1, 'expected the injected network failure to be classified');
          return { alertText: text.slice(0, 260), focus, expectedConsoleErrors: first.diag.expectedConsoleErrors, stateError: state.error };
        });
        await step('unroute + retry returns to Start and a second Start -> roam reaches main', async () => {
          await first.page.unroute(pattern);
          await first.page.locator('[data-action="retry-load"]').click();
          await waitPhase(first.page, 'start');
          await first.page.locator('[data-ui-root][data-screen="start"]').waitFor({ state: 'visible' });
          const started = await getState(first.page);
          assert.equal(started.phase, 'start');
          assert.equal(started.error, null);
          assert.equal(started.settings.mouseSensitivity, 1);
          await first.page.locator('[data-action="start-roam"]').click();
          await waitRoam(first.page, MAIN);
          await waitFrames(first.page, 2);
          const state = await getState(first.page);
          const metrics = await getMetrics(first.page);
          assert.equal(state.sceneId, MAIN);
          assert.equal(state.error, null);
          assert.equal(state.touch.buildCount, 1);
          assert.equal(state.touch.disposeCount, 0);
          assert.equal(metrics.rendererMemory.geometries, GEOMETRY_COUNT_MAIN);
          first.diag.assertClean('missing-content recovery');
          return { state: { phase: state.phase, sceneId: state.sceneId, touch: state.touch }, rendererMemory: metrics.rendererMemory };
        });
      }

      const second = await openPage(browser, { allowConsoleError: allowWorldAbortConsole, allowRequestFailed: allowWorldAbortRequest });
      run.page = second.page;
      run.track(second.context);
      {
        await second.page.route(pattern, (route) => route.abort('failed'));
        await step('blocked page: return-start reaches Start with no manifest, then roam recovers after unroute', async () => {
          await second.page.goto(base, { waitUntil: 'domcontentloaded' });
          await waitPhase(second.page, 'error', 12000);
          await second.page.locator('[data-action="return-start"]').click();
          await waitPhase(second.page, 'start');
          await second.page.locator('[data-ui-root][data-screen="start"]').waitFor({ state: 'visible' });
          const blocked = await getState(second.page);
          assert.equal(blocked.phase, 'start');
          assert.equal(blocked.sceneId, null);
          assert.equal(blocked.worldId, null, 'manifest must still be absent before retry');
          assert.equal(blocked.settings, null, 'settings store is created only after a successful manifest load');
          assert.equal(await second.page.locator('[data-action="start-roam"]').isEnabled(), true);
          assert.equal(await second.page.locator('[data-action="start-roam"]').evaluate((node) => node === document.activeElement), true, 'return-start focuses the roam entry');
          await second.page.unroute(pattern);
          await second.page.locator('[data-action="start-roam"]').click();
          await second.page.locator('[data-ui-root][data-screen="loading"]').waitFor({ state: 'visible', timeout: 5000 });
          await waitRoam(second.page, MAIN);
          const recovered = await getState(second.page);
          assert.equal(recovered.sceneId, MAIN);
          assert.equal(recovered.worldId, 'world-dev-sandbox');
          assert.equal(recovered.settings.mouseSensitivity, 1);
          assert.deepEqual(recovered.touch, { buildCount: 1, disposeCount: 0 });
          second.diag.assertClean('blocked-page recovery');
          return { blocked: { phase: blocked.phase, sceneId: blocked.sceneId, worldId: blocked.worldId, settings: blocked.settings }, recovered: { sceneId: recovered.sceneId, worldId: recovered.worldId, touch: recovered.touch } };
        });
      }
    }, { failureBase: 'stage1-reliability-' + CHANNEL + '-missing-content' });

    // ------------------------------------------------------------------
    // 2. Travel failure: injected build failure, error screen, retry.
    // ------------------------------------------------------------------
    await runScenario(suite, 'travel-failure-recovery', async ({ step, state: run }) => {
      const { context, page, diag } = await openPage(browser);
      run.page = page;
      run.track(context);
      {
        await openStart(page, base);
        await waitRoam(page, MAIN);
        const before = await getState(page);
        await step('injected travel failure shows loading then error, unmounts the old scene and focuses retry', async () => {
          assert.deepEqual(before.touch, { buildCount: 1, disposeCount: 0 });
          await page.evaluate(() => window.__gvgStage1.failNextTravel());
          await page.locator('[data-road-id="roadlist-yihong"]').click();
          await page.waitForFunction(() => window.__gvgStage1.getState().phase === 'loading', null, { timeout: 3000, polling: 20 });
          assert.equal(await page.locator('[data-ui-root][data-screen="loading"]').isVisible(), true, 'travel shows the loading screen');
          await waitPhase(page, 'error', 12000);
          await page.locator('[role="alert"]').waitFor({ state: 'visible', timeout: 3000 });
          const state = await getState(page);
          const metrics = await getMetrics(page);
          const text = (await page.locator('[role="alert"]').innerText()).trim();
          assert.equal(state.phase, 'error');
          assert.equal(state.sceneId, null, 'failed travel must not keep a half-loaded scene id');
          assert.equal(state.error.title, '无法进入目标场景');
          assert.match(state.error.message, /已注入的 travel 构建失败/);
          assert.match(state.error.message, /重试/);
          assert.equal(state.touch.buildCount, 1, 'failed build must not increment buildCount');
          assert.equal(state.touch.disposeCount, before.touch.disposeCount + 1, 'old scene must be disposed on failure');
          assert.equal(metrics.built, null, 'no built scene may remain after a failed travel');
          assert.equal(metrics.rendererMemory.geometries, 0, 'old geometry must be released');
          assert.deepEqual(state.modal, []);
          assert.equal(await page.locator('[data-road-id]').count(), 0, 'main road list is gone during the error screen');
          assert.equal(await page.locator('[data-action="retry-load"]').innerText(), '重试进入');
          const focus = await page.evaluate(() => document.activeElement?.getAttribute('data-action') ?? null);
          assert.equal(focus, 'retry-load');
          assert.match(text, /无法进入目标场景|场景切换未完成/);
          assert.match(text, /返回 Start/);
          return { error: state.error, touch: state.touch, built: metrics.built, rendererMemory: metrics.rendererMemory, focus };
        });
        await step('retry-load enters Yihong, then debug travel returns to main cleanly', async () => {
          await page.locator('[data-action="retry-load"]').click();
          await waitRoam(page, YIHONG);
          await waitFrames(page, 2);
          const arrived = await getState(page);
          const arrivedMetrics = await getMetrics(page);
          assert.equal(arrived.sceneId, YIHONG);
          assert.equal(arrived.context, 'world');
          assert.deepEqual(arrived.modal, []);
          assert.equal(arrived.touch.buildCount, 2);
          assert.equal(arrived.touch.disposeCount, 1);
          assert.equal(arrivedMetrics.built.sceneId, YIHONG);
          assert.equal(arrivedMetrics.built.isDisposed, false);
          assert.equal(arrivedMetrics.built.stats.textures, 0, 'Yihong built scene owns no textures');
          assert.ok(arrivedMetrics.built.stats.geometries > 0, 'Yihong built scene must own geometries');
          assert.ok(arrivedMetrics.rendererMemory.geometries > 0, 'the rendered Yihong scene must upload geometries');
          assert.equal(arrivedMetrics.rendererMemory.textures, 0);
          const returned = await travel(page, MAIN, ANCHORS.mainSpawn);
          assert.equal(returned, true, 'debug travel back to main should resolve true');
          await waitRoam(page, MAIN);
          await waitFrames(page, 2);
          const back = await getState(page);
          const metrics = await getMetrics(page);
          assert.equal(back.sceneId, MAIN);
          assert.deepEqual(back.player, { x: 0, z: 8.5, yaw: 0, pitch: 0 });
          assert.equal(back.touch.buildCount, 3);
          assert.equal(back.touch.disposeCount, 2);
          assert.equal(metrics.rendererMemory.geometries, GEOMETRY_COUNT_MAIN);
          assert.equal(metrics.rendererMemory.textures, 0);
          diag.assertClean('travel failure recovery');
          return { arrived: { sceneId: arrived.sceneId, touch: arrived.touch, built: arrivedMetrics.built }, back: { sceneId: back.sceneId, player: back.player, touch: back.touch }, rendererMemory: metrics.rendererMemory };
        });
      }
    }, { failureBase: 'stage1-reliability-' + CHANNEL + '-travel-failure' });

    // ------------------------------------------------------------------
    // 3. Rapid repeated travel requests and repeated road clicks.
    // ------------------------------------------------------------------
    await runScenario(suite, 'rapid-repeated-travel', async ({ step, state: run }) => {
      const { context, page, diag } = await openPage(browser);
      run.page = page;
      run.track(context);
      {
        await openStart(page, base);
        await waitRoam(page, MAIN);
        await step('three concurrent debug.travel calls resolve one true transition and build exactly once', async () => {
          const before = await getState(page);
          const results = await page.evaluate(async (args) => {
            const api = window.__gvgStage1;
            return Promise.all([
              api.travel(args.sceneId, args.anchorId),
              api.travel(args.sceneId, args.anchorId),
              api.travel(args.sceneId, args.anchorId),
            ]);
          }, { sceneId: XIAOXIANG, anchorId: ANCHORS.xiaoxiangEntry });
          assert.deepEqual(results, [true, false, false], 'only the first concurrent travel may start a transition');
          await waitRoam(page, XIAOXIANG);
          await delay(80);
          const state = await getState(page);
          const metrics = await getMetrics(page);
          assert.equal(state.phase, 'roaming');
          assert.equal(state.sceneId, XIAOXIANG);
          assert.equal(state.sceneKind, 'subscene');
          assert.equal(state.context, 'world');
          assert.deepEqual(state.modal, []);
          assert.equal(state.error, null);
          assert.equal(state.focusId, 'interaction-blockout-xiaoxiang-daiyu-talk');
          assert.deepEqual(state.player, { x: 0, z: 2.3, yaw: 0, pitch: 0 });
          assert.equal(state.touch.buildCount, before.touch.buildCount + 1, 'three concurrent travels must build once');
          assert.equal(state.touch.disposeCount, before.touch.disposeCount + 1, 'old scene disposed exactly once');
          assert.equal(metrics.built.sceneId, XIAOXIANG);
          assert.equal(metrics.built.isDisposed, false);
          assert.equal(metrics.rendererMemory.textures, 0);
          return { results, touchBefore: before.touch, touchAfter: state.touch, sceneId: state.sceneId, player: state.player, built: metrics.built, rendererMemory: metrics.rendererMemory };
        });
        await step('rapid triple click on a road button after the list is removed causes one transition only', async () => {
          const back = await travel(page, MAIN, ANCHORS.mainXiaoxiangReturn);
          assert.equal(back, true);
          await waitRoam(page, MAIN);
          const before = await getState(page);
          const clickResult = await page.evaluate(() => {
            const button = document.querySelector('[data-road-id="roadlist-xiaoxiang"]');
            if (!button) return { found: false };
            button.click();
            const afterFirst = { connected: button.isConnected, screen: document.querySelector('[data-ui-root]')?.getAttribute('data-screen') ?? null, roadButtons: document.querySelectorAll('[data-road-id]').length };
            button.click();
            button.click();
            return {
              found: true,
              afterFirst,
              afterAll: { screen: document.querySelector('[data-ui-root]')?.getAttribute('data-screen') ?? null, roadButtons: document.querySelectorAll('[data-road-id]').length, phase: window.__gvgStage1.getState().phase },
            };
          });
          assert.equal(clickResult.found, true, 'road button must exist on main');
          assert.equal(clickResult.afterFirst.connected, false, 'the road list is removed on the first click');
          assert.equal(clickResult.afterFirst.screen, 'loading');
          assert.equal(clickResult.afterFirst.roadButtons, 0);
          assert.equal(clickResult.afterAll.screen, 'loading');
          assert.equal(clickResult.afterAll.roadButtons, 0);
          await waitRoam(page, XIAOXIANG);
          await delay(80);
          const state = await getState(page);
          const metrics = await getMetrics(page);
          assert.equal(state.sceneId, XIAOXIANG);
          assert.equal(state.error, null);
          assert.equal(state.phase, 'roaming');
          assert.equal(state.context, 'world');
          assert.equal(state.touch.buildCount, before.touch.buildCount + 1, 'three rapid road clicks must build once');
          assert.equal(state.touch.disposeCount, before.touch.disposeCount + 1);
          assert.equal(metrics.built.sceneId, XIAOXIANG);
          assert.equal(metrics.built.isDisposed, false);
          diag.assertClean('rapid repeated travel');
          return { clickResult, touchBefore: before.touch, touchAfter: state.touch, sceneId: state.sceneId, error: state.error };
        });
      }
    }, { failureBase: 'stage1-reliability-' + CHANNEL + '-rapid-travel' });

    // ------------------------------------------------------------------
    // 4. Input stops on blur, hidden document and unexpected pointer unlock.
    // ------------------------------------------------------------------
    await runScenario(suite, 'input-stop-losses', async ({ step, state: run }) => {
      const { context, page, diag } = await openPage(browser, {
        init: () => {
          window.__gvgProbe = { pointerLockErrors: [] };
          document.addEventListener('pointerlockerror', () => window.__gvgProbe.pointerLockErrors.push('pointerlockerror'));
        },
      });
      run.page = page;
      run.track(context);
      {
        await openStart(page, base);
        await waitRoam(page, MAIN);
        await step('window blur while holding W stops movement and clears the held key state', async () => {
          const before = await getState(page);
          await page.keyboard.down('w');
          await page.waitForFunction((startZ) => window.__gvgStage1.getState().player.z < startZ - 0.15, before.player.z, { timeout: 5000, polling: 20 });
          const moving = await getState(page);
          assert.ok(moving.player.z < before.player.z - 0.15, 'W should move forward before blur');
          await page.evaluate(() => window.dispatchEvent(new Event('blur')));
          const atBlur = await getState(page);
          assert.equal(atBlur.context, 'world');
          await delay(260);
          const afterWait = await getState(page);
          assert.deepEqual(afterWait.player, atBlur.player, 'no drift after blur while W is still held');
          await page.keyboard.up('w');
          const afterRelease = await getState(page);
          assert.deepEqual(afterRelease.player, atBlur.player);
          await page.keyboard.down('w');
          await page.waitForFunction((z0) => window.__gvgStage1.getState().player.z < z0 - 0.1, atBlur.player.z, { timeout: 5000, polling: 20 });
          await page.keyboard.up('w');
          const regained = await getState(page);
          assert.ok(regained.player.z < atBlur.player.z - 0.1, 'a fresh W press after blur must move again');
          return { before: before.player, moving: moving.player, atBlur: atBlur.player, afterWait: afterWait.player, regained: regained.player };
        });
        await step('hidden document while holding W stops movement and clears the held key state', async () => {
          const before = await getState(page);
          await page.keyboard.down('w');
          await page.waitForFunction((startZ) => window.__gvgStage1.getState().player.z < startZ - 0.12, before.player.z, { timeout: 5000, polling: 20 });
          const moving = await getState(page);
          await page.evaluate(() => {
            Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
            Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
            document.dispatchEvent(new Event('visibilitychange'));
          });
          const atHide = await getState(page);
          await delay(260);
          const afterWait = await getState(page);
          assert.deepEqual(afterWait.player, atHide.player, 'no drift after visibilitychange to hidden while W is still held');
          await page.evaluate(() => {
            delete document.visibilityState;
            delete document.hidden;
            document.dispatchEvent(new Event('visibilitychange'));
          });
          await page.keyboard.up('w');
          const afterRelease = await getState(page);
          assert.deepEqual(afterRelease.player, atHide.player, 'key state must have been cleared by hidden visibility');
          await page.keyboard.down('w');
          await page.waitForFunction((z0) => window.__gvgStage1.getState().player.z < z0 - 0.1, atHide.player.z, { timeout: 5000, polling: 20 });
          await page.keyboard.up('w');
          const regained = await getState(page);
          return { before: before.player, moving: moving.player, atHide: atHide.player, afterWait: afterWait.player, regained: regained.player };
        });
        await step('pointer lock: canvas click locks, programmatic exit opens pause, Escape resumes world', async () => {
          const hitPoint = await page.evaluate(() => {
            const canvas = document.querySelector('#stage1-canvas');
            const rect = canvas.getBoundingClientRect();
            for (let y = 0.2; y < 0.95; y += 0.05) {
              for (let x = 0.1; x < 0.95; x += 0.05) {
                const px = rect.left + rect.width * x;
                const py = rect.top + rect.height * y;
                if (document.elementFromPoint(px, py) === canvas) return { x: Math.round(px), y: Math.round(py) };
              }
            }
            return null;
          });
          assert.ok(hitPoint, 'a canvas hit point must exist in world view');
          await page.mouse.click(hitPoint.x, hitPoint.y);
          let granted = false;
          try {
            await page.waitForFunction(() => document.pointerLockElement === document.querySelector('#stage1-canvas'), null, { timeout: 2500, polling: 30 });
            granted = true;
          } catch {
            granted = false;
          }
          const pointerLockErrors = await page.evaluate(() => window.__gvgProbe?.pointerLockErrors ?? []);
          if (!granted) {
            const inputTestPath = path.join(DIST, '..', 'scripts', 'tests', 'stage1-input.test.mjs');
            assert.ok(fs.existsSync(inputTestPath), 'unit-tested input path must exist for the headless pointer-lock limitation');
            const unitSource = fs.readFileSync(inputTestPath, 'utf8');
            assert.match(unitSource, /pointerLock|pointerlock|blur|visibilitychange/i, 'unit input test should cover the loss path');
            suite.limitations.push({ area: 'pointer-lock', detail: 'Headless ' + CHANNEL + ' did not grant pointer lock; documented as an environment limitation.', pointerLockErrors });
            return { granted: false, limitation: 'headless-pointer-lock-not-granted', pointerLockErrors, unitTest: 'scripts/tests/stage1-input.test.mjs', hitPoint };
          }
          const locked = await page.evaluate(() => ({ locked: document.pointerLockElement === document.querySelector('#stage1-canvas'), context: window.__gvgStage1.getState().context }));
          assert.equal(locked.locked, true);
          assert.equal(locked.context, 'world');
          const posBefore = (await getState(page)).player;
          await page.keyboard.down('w');
          await page.waitForFunction((z0) => window.__gvgStage1.getState().player.z < z0 - 0.1, posBefore.z, { timeout: 5000, polling: 20 });
          await page.keyboard.up('w');
          await page.evaluate(() => document.exitPointerLock());
          await page.waitForFunction(() => window.__gvgStage1.getState().modal.includes('pause'), null, { timeout: 4000, polling: 25 });
          const paused = await getState(page);
          assert.equal(paused.context, 'paused');
          assert.deepEqual(paused.modal, ['pause']);
          assert.equal(await page.locator('[data-modal="pause"]').isVisible(), true);
          const pausedPos = paused.player;
          await page.keyboard.down('w');
          await delay(220);
          await page.keyboard.up('w');
          assert.deepEqual((await getState(page)).player, pausedPos, 'movement must be ignored while paused after pointer unlock');
          await delay(300);
          await page.keyboard.press('Escape');
          await page.waitForFunction(() => window.__gvgStage1.getState().modal.length === 0, null, { timeout: 3000, polling: 25 });
          const resumed = await getState(page);
          assert.equal(resumed.context, 'world');
          assert.deepEqual(resumed.modal, []);
          await page.keyboard.down('w');
          await page.waitForFunction((z0) => window.__gvgStage1.getState().player.z < z0 - 0.1, resumed.player.z, { timeout: 5000, polling: 20 });
          await page.keyboard.up('w');
          const movedAfter = await getState(page);
          assert.ok(movedAfter.player.z < resumed.player.z - 0.1, 'movement resumes after Escape closes the pause modal');
          diag.assertClean('input loss');
          return { granted: true, hitPoint, locked, posBefore, paused: { context: paused.context, modal: paused.modal, player: paused.player }, resumed: { context: resumed.context, player: resumed.player }, movedAfter: movedAfter.player };
        });
      }
    }, { failureBase: 'stage1-reliability-' + CHANNEL + '-input-loss' });

    // ------------------------------------------------------------------
    // 5. Storage failure modes, each in a fresh browser context.
    // ------------------------------------------------------------------
    const STORAGE_KEY = 'gvg.stage1.settings';
    const storageCases = [
      {
        name: 'corrupt-json',
        init: (args) => { try { window.localStorage.setItem(args.key, args.value); } catch {} },
        value: '{not valid json at all',
        noticePattern: /损坏|恢复默认/,
        repaired: true,
      },
      {
        name: 'unknown-schema-version',
        init: (args) => { try { window.localStorage.setItem(args.key, args.value); } catch {} },
        value: JSON.stringify({ schemaVersion: 99, worldId: 'world-dev-sandbox', settings: { mouseSensitivity: 2.5 }, updatedAt: '2026-01-01T00:00:00.000Z' }),
        noticePattern: /版本不受支持|恢复默认/,
        repaired: true,
      },
      {
        name: 'storage-methods-throw',
        init: () => {
          for (const name of ['getItem', 'setItem', 'removeItem']) {
            Object.defineProperty(Storage.prototype, name, {
              configurable: true,
              value() { throw new DOMException('blocked by stage1 reliability test', 'SecurityError'); },
            });
          }
        },
        value: null,
        noticePattern: /存储不可用|默认/,
        repaired: false,
      },
    ];
    await runScenario(suite, 'storage-failure-modes', async ({ step, state: run }) => {
      for (const storageCase of storageCases) {
        const { context, page, diag } = await openPage(browser, {
          init: storageCase.init,
          initArg: { key: STORAGE_KEY, value: storageCase.value },
        });
        run.page = page;
        run.track(context);
        {
          await step(storageCase.name + ': Start remains usable with default sensitivity and a readable recovery notice', async () => {
            await page.goto(base, { waitUntil: 'domcontentloaded' });
            await waitPhase(page, 'start');
            await page.locator('[data-ui-root][data-screen="start"]').waitFor({ state: 'visible' });
            const state = await getState(page);
            assert.equal(state.phase, 'start');
            assert.equal(state.settings.mouseSensitivity, 1, 'fallback sensitivity must be 1');
            assert.ok(typeof state.settingsNotice === 'string' && state.settingsNotice.length > 8, 'a readable settings notice must be present');
            assert.match(state.settingsNotice, storageCase.noticePattern);
            const notice = page.locator('[data-ui-root] .stage1-notice').first();
            await notice.waitFor({ state: 'visible', timeout: 3000 });
            const noticeText = (await notice.innerText()).trim();
            assert.equal(noticeText, state.settingsNotice.trim(), 'visible notice must equal state notice');
            assert.equal(await page.locator('[data-action="start-roam"]').isEnabled(), true);
            if (storageCase.repaired) {
              const raw = await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY);
              assert.ok(raw, 'corrupt/unsupported data should be replaced by a repaired envelope');
              const envelope = JSON.parse(raw);
              assert.equal(envelope.schemaVersion, 1);
              assert.equal(envelope.settings.mouseSensitivity, 1);
              assert.equal(envelope.worldId, 'world-dev-sandbox');
            } else {
              const storage = await page.evaluate(() => { try { return { value: window.localStorage.getItem('gvg.stage1.settings'), error: null }; } catch (error) { return { value: null, error: String(error) }; } });
              assert.ok(storage.error || storage.value === null, 'throwing storage must not produce data');
            }
            diag.assertNoPageErrors(storageCase.name + ' load');
            return { state: { phase: state.phase, settings: state.settings, settingsNotice: state.settingsNotice }, noticeText };
          });
          await step(storageCase.name + ': pause -> settings opens with value 1 and the same readable notice', async () => {
            await page.locator('[data-action="start-roam"]').click();
            await waitRoam(page, MAIN);
            await page.locator('[data-action="open-pause"]').click();
            await page.locator('[data-modal="pause"]').waitFor({ state: 'visible' });
            await page.locator('[data-action="open-settings"]').click();
            await page.locator('[data-modal="settings"]').waitFor({ state: 'visible' });
            const slider = page.locator('[data-setting="mouseSensitivity"]');
            assert.equal(await slider.inputValue(), '1');
            const modalNotice = page.locator('[data-modal="settings"] .stage1-modal__notice');
            await modalNotice.waitFor({ state: 'visible', timeout: 3000 });
            const modalNoticeText = (await modalNotice.innerText()).trim();
            assert.match(modalNoticeText, storageCase.noticePattern);
            return { sliderValue: await slider.inputValue(), modalNoticeText };
          });
          if (storageCase.name === 'storage-methods-throw') {
            await step('throwing storage: keyboard slider adjustment still works for the session and shows an unsaved notice', async () => {
              const slider = page.locator('[data-setting="mouseSensitivity"]');
              const focusedBefore = await page.evaluate(() => document.activeElement?.getAttribute('data-setting') ?? null);
              assert.equal(focusedBefore, 'mouseSensitivity', 'slider should be autofocused in settings');
              await page.keyboard.press('ArrowRight');
              await page.waitForFunction(() => window.__gvgStage1.getState().settings.mouseSensitivity > 1.01, null, { timeout: 3000, polling: 25 });
              const adjusted = await getState(page);
              assert.equal(adjusted.settings.mouseSensitivity, 1.05);
              assert.equal(adjusted.phase, 'roaming');
              assert.ok(adjusted.settingsNotice && /无法写入|暂时/.test(adjusted.settingsNotice), 'unsaved notice must be shown, got: ' + adjusted.settingsNotice);
              assert.ok((await page.locator('#stage1-sensitivity-value').innerText()).includes('1.05'));
              const noticeText = (await page.locator('[data-modal="settings"] .stage1-modal__notice').innerText()).trim();
              assert.equal(noticeText, adjusted.settingsNotice.trim());
              await page.locator('[data-action="reset-sensitivity"]').click();
              await page.waitForFunction(() => window.__gvgStage1.getState().settings.mouseSensitivity === 1, null, { timeout: 3000, polling: 25 });
              const reset = await getState(page);
              assert.match(reset.settingsNotice ?? '', /恢复默认鼠标灵敏度/);
              await page.keyboard.press('Escape');
              await page.locator('[data-modal="settings"]').waitFor({ state: 'detached' });
              await page.waitForFunction(() => document.activeElement?.getAttribute('data-action') === 'open-settings', null, { timeout: 3000, polling: 20 });
              await waitFrames(page, 2);
              await page.keyboard.press('Escape');
              await page.locator('[data-modal="pause"]').waitFor({ state: 'detached' });
              const back = await getState(page);
              assert.equal(back.context, 'world');
              const posBefore = back.player;
              await page.keyboard.down('w');
              await page.waitForFunction((z0) => window.__gvgStage1.getState().player.z < z0 - 0.1, posBefore.z, { timeout: 5000, polling: 20 });
              await page.keyboard.up('w');
              diag.assertClean('storage-methods-throw interaction');
              return { adjustedSensitivity: adjusted.settings.mouseSensitivity, adjustedNotice: adjusted.settingsNotice, resetNotice: reset.settingsNotice, resetSensitivity: reset.settings.mouseSensitivity, movementAfter: (await getState(page)).player };
            });
          }
        }
      }
    }, { failureBase: 'stage1-reliability-' + CHANNEL + '-storage' });

    // ------------------------------------------------------------------
    // 6. WebGL unavailable: separate browser with WebGL disabled.
    // ------------------------------------------------------------------
    await runScenario(suite, 'webgl-unavailable', async ({ step, state: run }) => {
      const attempts = [];
      let working = null;
      const argSets = [
        ['--disable-webgl', '--disable-webgl2'],
        ['--disable-gpu', '--use-gl=disabled'],
      ];
      for (const args of argSets) {
        const launchedForScenario = await launchInstalledBrowser(CHANNEL, { args });
        try {
          const context = await launchedForScenario.browser.newContext({ viewport: VIEWPORT });
          const page = await context.newPage();
          run.page = page;
          const diag = new Diagnostics(page, {
            allowConsoleError: (entry) => /webgl/i.test(entry.text),
          });
          const attempt = { args, reachedError: false, reachedStart: false, pageErrors: [], consoleErrors: [] };
          try {
            await page.goto(server.url, { waitUntil: 'domcontentloaded' });
            await page.waitForFunction(() => window.__gvgStage1 && ['error', 'start', 'loading'].includes(window.__gvgStage1.getState().phase), null, { timeout: 12000, polling: 50 });
            try { await waitPhase(page, 'error', 8000); attempt.reachedError = true; } catch { attempt.reachedStart = (await getState(page)).phase === 'start'; }
            if (attempt.reachedError) {
              working = { args, page, context, diag, launchedForScenario };
              break;
            }
            attempt.pageErrors = diag.pageErrors.slice();
            attempt.consoleErrors = diag.consoleErrors.slice();
            attempts.push(attempt);
            await context.close();
          } catch (error) {
            attempt.error = String(error?.message ?? error);
            attempts.push(attempt);
            await context.close().catch(() => undefined);
          }
        } finally {
          if (!working || working.launchedForScenario !== launchedForScenario) await launchedForScenario.browser.close().catch(() => undefined);
        }
      }
      if (!working) {
        suite.limitations.push({ area: 'webgl-unavailable', detail: 'Neither WebGL-disabling argument set disabled WebGL on ' + CHANNEL, attempts });
        assert.fail('Could not disable WebGL in ' + CHANNEL + ' with the attempted arguments: ' + JSON.stringify(attempts));
      }
      const { args, page, context, diag, launchedForScenario } = working;
      run.onCleanup(async () => {
        await context.close().catch(() => undefined);
        await launchedForScenario.browser.close().catch(() => undefined);
      });
      {
        await step('default app with WebGL disabled shows a readable role=alert error mentioning WebGL/renderer and a retry button', async () => {
          const state = await getState(page);
          assert.equal(state.phase, 'error');
          const alert = page.locator('[role="alert"]');
          await alert.waitFor({ state: 'visible', timeout: 3000 });
          const text = (await alert.innerText()).trim();
          assert.ok(text.length > 20, 'error screen must not be blank');
          assert.match(text, /WebGL|渲染器/);
          assert.match(text, /无法启动/);
          assert.match(text, /重试/);
          assert.equal(await page.locator('[data-action="retry-load"]').isVisible(), true);
          assert.equal(await page.locator('[data-action="retry-load"]').isEnabled(), true);
          const active = await page.evaluate(() => document.activeElement?.getAttribute('data-action') ?? null);
          assert.equal(active, 'retry-load');
          const capability = await page.evaluate(() => { const canvas = document.createElement('canvas'); return { webgl: Boolean(canvas.getContext('webgl')), webgl2: Boolean(canvas.getContext('webgl2')) }; });
          assert.equal(capability.webgl, false, 'webgl should be unavailable under injected flags');
          assert.equal(capability.webgl2, false, 'webgl2 should be unavailable under injected flags');
          const metrics = await getMetrics(page);
          assert.equal(metrics.rendererBackend, null);
          assert.equal(metrics.built, null);
          assert.equal(state.error.title, '无法启动功能验证环境');
          assert.equal(diag.pageErrors.length, 0, 'WebGL failure must not raise unhandled page errors: ' + JSON.stringify(diag.pageErrors));
          assert.equal(diag.consoleErrors.length, 0, 'unexpected console errors: ' + JSON.stringify(diag.consoleErrors));
          assert.ok(diag.expectedConsoleErrors.length >= 1, 'three.js context creation errors are expected diagnostics');
          return { args, alertText: text, capability, focus: active, expectedConsoleErrors: diag.expectedConsoleErrors, stateError: state.error, metrics: { rendererBackend: metrics.rendererBackend, built: metrics.built } };
        });
        await step('retry with WebGL still disabled reports the readable error again without crashing', async () => {
          const beforeErrors = diag.pageErrors.length;
          await page.locator('[data-action="retry-load"]').click();
          await delay(350);
          await page.waitForFunction(() => window.__gvgStage1.getState().phase === 'error', null, { timeout: 5000, polling: 25 });
          await page.locator('[role="alert"]').waitFor({ state: 'visible', timeout: 3000 });
          const state = await getState(page);
          assert.equal(state.phase, 'error');
          assert.equal(state.error.title, '无法启动功能验证环境');
          assert.equal(diag.pageErrors.length, beforeErrors, 'retry must not add page errors');
          const text = (await page.locator('[role="alert"]').innerText()).trim();
          assert.match(text, /WebGL|渲染器/);
          return { phase: state.phase, errorTitle: state.error.title, pageErrors: diag.pageErrors, alertText: text.slice(0, 200) };
        });
      }
      suite.webglArgs = args;
      suite.webglAttempts = attempts;
    }, { failureBase: 'stage1-reliability-' + CHANNEL + '-webgl' });

    // ------------------------------------------------------------------
    // 7. Memory / listener / resource trend over 20 round trips and 3 UI
    //    exit/reenter loops, plus same-origin static-only network audit.
    // ------------------------------------------------------------------
    await runScenario(suite, 'memory-listener-resource-trend', async ({ step, state: run }) => {
      const { context, page, diag } = await openPage(browser);
      run.page = page;
      const cdp = await context.newCDPSession(page);
      await cdp.send('Runtime.enable');
      await cdp.send('HeapProfiler.enable');
      run.track(context);
      const sample = async (label, cycle = null) => {
        const metrics = await getMetrics(page);
        const state = await getState(page);
        await cdp.send('HeapProfiler.collectGarbage');
        await delay(35);
        const heap = await cdp.send('Runtime.getHeapUsage');
        const dom = await cdp.send('Memory.getDOMCounters');
        return {
          label,
          cycle,
          sceneId: state.sceneId,
          phase: state.phase,
          touch: state.touch,
          geometries: metrics.rendererMemory?.geometries ?? null,
          textures: metrics.rendererMemory?.textures ?? null,
          builtStats: metrics.built?.stats ?? null,
          builtSceneId: metrics.built?.sceneId ?? null,
          builtDisposed: metrics.built?.isDisposed ?? null,
          domNodes: metrics.domNodes,
          cdpDomNodes: dom.nodes,
          documents: dom.documents,
          listeners: dom.jsEventListeners,
          heapUsed: heap.usedSize,
          heapTotal: heap.totalSize,
        };
      };
      {
        await openStart(page, base);
        await waitRoam(page, MAIN);
        await delay(250);
        let baseline = null;
        const samples = [];
        const tripLog = [];
        await step('warm-up round trip, then 20 awaited round trips with 5-cycle resource samples', async () => {
          assert.equal(await travel(page, XIAOXIANG, ANCHORS.xiaoxiangEntry), true, 'warm-up travel in');
          assert.equal(await travel(page, MAIN, ANCHORS.mainSpawn), true, 'warm-up travel back');
          await waitRoam(page, MAIN);
          await waitFrames(page, 2);
          await delay(80);
          baseline = await sample('baseline', 0);
          samples.push(baseline);
          assert.equal(baseline.geometries, GEOMETRY_COUNT_MAIN);
          assert.equal(baseline.textures, 0);
          assert.equal(baseline.builtSceneId, MAIN);
          assert.equal(baseline.touch.buildCount - baseline.touch.disposeCount, 1);
          for (let cycle = 1; cycle <= ROUND_TRIPS; cycle += 1) {
            const into = await travel(page, XIAOXIANG, ANCHORS.xiaoxiangEntry);
            assert.equal(into, true, 'cycle ' + cycle + ' travel in must resolve true');
            const back = await travel(page, MAIN, ANCHORS.mainSpawn);
            assert.equal(back, true, 'cycle ' + cycle + ' travel back must resolve true');
            if (cycle % SAMPLE_EVERY === 0) {
              await waitRoam(page, MAIN);
              await waitFrames(page, 2);
              await delay(60);
              samples.push(await sample('cycle-' + cycle, cycle));
            }
          }
          const last = samples[samples.length - 1];
          assert.equal(last.sceneId, MAIN);
          assert.equal(last.phase, 'roaming');
          assert.equal(last.touch.buildCount, baseline.touch.buildCount + ROUND_TRIPS * 2, 'one build per travel');
          assert.equal(last.touch.disposeCount, baseline.touch.disposeCount + ROUND_TRIPS * 2, 'one dispose per travel');
          assert.equal(last.touch.buildCount - last.touch.disposeCount, 1, 'only the active main scene stays built');
          for (const entry of samples) {
            assert.equal(entry.sceneId, MAIN, entry.label + ' sampled on main');
            assert.equal(entry.phase, 'roaming');
            assert.equal(entry.geometries, GEOMETRY_COUNT_MAIN, entry.label + ' geometry count must stay at 17');
            assert.equal(entry.textures, 0, entry.label + ' texture count must stay at 0');
            assert.deepEqual(entry.builtStats, baseline.builtStats, entry.label + ' built.stats must be constant');
            assert.equal(entry.builtSceneId, MAIN);
            assert.equal(entry.builtDisposed, false);
            assert.equal(entry.touch.buildCount - entry.touch.disposeCount, 1);
          }
          return { baseline: roundTripMetrics(baseline), samples: samples.map(roundTripMetrics), tripLog };
        });
        await step('listener/DOM/heap trends stay within small tolerances and are not monotonic leaks', async () => {
          const first = samples[0];
          const last = samples[samples.length - 1];
          const listenerValues = samples.map((entry) => entry.listeners);
          const domValues = samples.map((entry) => entry.domNodes);
          const cdpDomValues = samples.map((entry) => entry.cdpDomNodes);
          const heapValues = samples.map((entry) => entry.heapUsed);
          const strictlyIncreasing = (values) => values.every((value, index) => index === 0 || value > values[index - 1]);
          const listenerDelta = last.listeners - first.listeners;
          const domDelta = last.domNodes - first.domNodes;
          const cdpDomDelta = last.cdpDomNodes - first.cdpDomNodes;
          const heapDelta = last.heapUsed - first.heapUsed;
          const listenerTolerance = 2;
          const domTolerance = 5;
          const heapTolerance = 4 * 1024 * 1024;
          const trend = {
            listeners: { baseline: first.listeners, last: last.listeners, min: Math.min(...listenerValues), max: Math.max(...listenerValues), delta: listenerDelta, values: listenerValues, strictlyIncreasing: strictlyIncreasing(listenerValues), tolerance: listenerTolerance },
            domNodes: { baseline: first.domNodes, last: last.domNodes, min: Math.min(...domValues), max: Math.max(...domValues), delta: domDelta, values: domValues, strictlyIncreasing: strictlyIncreasing(domValues), tolerance: domTolerance },
            cdpDomNodes: { baseline: first.cdpDomNodes, last: last.cdpDomNodes, min: Math.min(...cdpDomValues), max: Math.max(...cdpDomValues), delta: cdpDomDelta, values: cdpDomValues, strictlyIncreasing: strictlyIncreasing(cdpDomValues) },
            documents: { values: samples.map((entry) => entry.documents) },
            heapUsedBytes: { baseline: first.heapUsed, last: last.heapUsed, min: Math.min(...heapValues), max: Math.max(...heapValues), delta: heapDelta, values: heapValues, strictlyIncreasing: strictlyIncreasing(heapValues), tolerance: heapTolerance },
            heapUsedMiB: { baseline: round(first.heapUsed / 1048576, 2), last: round(last.heapUsed / 1048576, 2), delta: round(heapDelta / 1048576, 2), min: round(Math.min(...heapValues) / 1048576, 2), max: round(Math.max(...heapValues) / 1048576, 2) },
            geometryValues: samples.map((entry) => entry.geometries),
            textureValues: samples.map((entry) => entry.textures),
            builtStats: first.builtStats,
          };
          assert.ok(Math.max(...listenerValues) - first.listeners <= listenerTolerance, 'listener count grew beyond tolerance: ' + JSON.stringify(trend.listeners));
          assert.ok(Math.max(...domValues) - first.domNodes <= domTolerance, 'DOM node count grew beyond tolerance: ' + JSON.stringify(trend.domNodes));
          assert.ok(Math.max(...cdpDomValues) - first.cdpDomNodes <= domTolerance, 'CDP DOM node count grew beyond tolerance: ' + JSON.stringify(trend.cdpDomNodes));
          assert.ok(last.heapUsed <= first.heapUsed + heapTolerance, 'post-GC heap grew beyond tolerance: ' + JSON.stringify(trend.heapUsedBytes));
          return trend;
        });
        const exitLoops = [];
        await step('3 paused -> end-journey -> start-roam loops return to clean Start and rebuild exactly one main scene', async () => {
          for (let loop = 1; loop <= EXIT_REENTER_LOOPS; loop += 1) {
            await page.locator('[data-action="open-pause"]').click();
            await page.locator('[data-modal="pause"]').waitFor({ state: 'visible', timeout: 3000 });
            await page.locator('[data-action="end-journey"]').click();
            await waitPhase(page, 'start');
            await page.locator('[data-ui-root][data-screen="start"]').waitFor({ state: 'visible', timeout: 3000 });
            const exitedState = await getState(page);
            const exitedMetrics = await getMetrics(page);
            assert.equal(exitedState.phase, 'start', 'loop ' + loop + ' should reach Start');
            assert.equal(exitedState.sceneId, null);
            assert.deepEqual(exitedState.modal, []);
            assert.equal(exitedState.context, 'loading');
            assert.equal(exitedState.touch.buildCount, exitedState.touch.disposeCount, 'loop ' + loop + ' all built scenes must be disposed at Start');
            assert.equal(exitedMetrics.built, null, 'loop ' + loop + ' built scene must be null at Start');
            assert.equal(exitedMetrics.rendererMemory.geometries, 0, 'loop ' + loop + ' released geometries should be zero at Start');
            assert.equal(await page.locator('[data-modal]').count(), 0);
            assert.equal(await page.locator('[data-hud-wrapper]').count(), 0);
            const exitedDom = { nodes: exitedMetrics.domNodes, focus: await page.evaluate(() => document.activeElement?.getAttribute('data-action') ?? null) };
            await delay(140);
            const idleState = await getState(page);
            assert.deepEqual(idleState.touch, exitedState.touch, 'no background rebuild may occur at Start while idle');
            await page.locator('[data-action="start-roam"]').click();
            await waitRoam(page, MAIN);
            await waitFrames(page, 2);
            const reentered = await getState(page);
            const reenteredMetrics = await getMetrics(page);
            assert.equal(reentered.sceneId, MAIN);
            assert.deepEqual(reentered.player, reentered.spawnPose, 're-entry must start at the main spawn anchor');
            assert.deepEqual(reentered.modal, []);
            assert.equal(reentered.context, 'world');
            assert.equal(reentered.touch.buildCount, reentered.touch.disposeCount + 1, 'loop ' + loop + ' exactly one active built scene after re-entry');
            assert.equal(reentered.touch.buildCount, exitedState.touch.buildCount + 1);
            assert.equal(reenteredMetrics.built.sceneId, MAIN);
            assert.equal(reenteredMetrics.built.isDisposed, false);
            assert.equal(reenteredMetrics.rendererMemory.geometries, GEOMETRY_COUNT_MAIN);
            assert.equal(reenteredMetrics.rendererMemory.textures, 0);
            assert.equal(await page.locator('[data-modal]').count(), 0);
            exitLoops.push({ loop, exited: { touch: exitedState.touch, domNodes: exitedDom.nodes, focus: exitedDom.focus, rendererMemory: exitedMetrics.rendererMemory, built: exitedMetrics.built }, reentered: { touch: reentered.touch, player: reentered.player, rendererMemory: reenteredMetrics.rendererMemory, builtSceneId: reenteredMetrics.built.sceneId } });
            await delay(120);
          }
          diag.assertClean('exit/reenter loops');
          return exitLoops;
        });
        await step('normal page requests are same-origin, GET-only static resources under /garden/ with no telemetry', async () => {
          const origin = new URL(server.url).origin;
          const urls = diag.requests.map((request) => request.url);
          const offOrigin = urls.filter((url) => { try { return new URL(url).origin !== origin; } catch { return true; } });
          assert.deepEqual(offOrigin, [], 'off-origin requests found: ' + JSON.stringify(offOrigin));
          const offPrefix = urls.filter((url) => !new URL(url).pathname.startsWith(PREFIX));
          assert.deepEqual(offPrefix, [], 'requests outside /garden/ found');
          const nonGet = diag.requests.filter((request) => request.method !== 'GET');
          assert.deepEqual(nonGet, [], 'only GET requests are expected on the normal page');
          const telemetryPattern = /telemetry|analytics|sentry|segment|hotjar|mixpanel|doubleclick|googletagmanager|google-analytics|beacon|track/i;
          const suspicious = urls.filter((url) => telemetryPattern.test(url));
          assert.deepEqual(suspicious, [], 'telemetry-like requests found');
          assert.deepEqual(diag.responses.filter((response) => response.status !== 200), [], 'normal page responses must all be 200');
          const resourceTypes = [...new Set(diag.requests.map((request) => request.resourceType))].sort();
          assert.ok(resourceTypes.every((type) => ['document', 'script', 'stylesheet', 'fetch', 'xhr', 'image', 'other'].includes(type)), 'unexpected resource type: ' + JSON.stringify(resourceTypes));
          assert.deepEqual(diag.websockets, [], 'no websocket connections expected');
          const perfEntries = await page.evaluate(() => performance.getEntriesByType('resource').map((entry) => entry.name));
          const offOriginPerf = perfEntries.filter((url) => { try { return new URL(url).origin !== origin || !new URL(url).pathname.startsWith('/garden/'); } catch { return true; } });
          assert.deepEqual(offOriginPerf, [], 'performance resource entries outside the static origin/prefix');
          const domExternal = await page.evaluate(() => [...document.querySelectorAll('script[src],link[href],img[src],iframe[src]')].map((node) => node.src || node.href).filter((url) => { try { const parsed = new URL(url); return parsed.origin !== location.origin || !parsed.pathname.startsWith('/garden/'); } catch { return true; } }));
          assert.deepEqual(domExternal, [], 'external DOM resource references found');
          const cookies = await context.cookies();
          assert.deepEqual(cookies, [], 'no cookies expected');
          const storage = await page.evaluate(() => ({ local: Object.keys(window.localStorage), session: Object.keys(window.sessionStorage) }));
          assert.ok(storage.local.every((key) => key === 'gvg.stage1.settings'), 'unexpected localStorage keys: ' + JSON.stringify(storage.local));
          assert.deepEqual(storage.session, [], 'sessionStorage must stay empty');
          const requestCountsByType = {};
          for (const request of diag.requests) requestCountsByType[request.resourceType] = (requestCountsByType[request.resourceType] ?? 0) + 1;
          return { requestCount: diag.requests.length, requestCountsByType, origins: [...new Set(urls.map((url) => new URL(url).origin))], sampleUrls: urls.slice(0, 8), cookies, storage, perfEntryCount: perfEntries.length, domExternal };
        });
        await cdp.detach().catch(() => undefined);
      }
    }, { failureBase: 'stage1-reliability-' + CHANNEL + '-memory-trend' });
  } catch (error) {
    hardFailure = error;
    process.stderr.write('\nReliability harness error: ' + (error?.stack ?? error) + '\n');
  } finally {
    await browser.close().catch(() => undefined);
    await server.close().catch(() => undefined);
  }
  const summary = suiteSummary(suite);
  suite.passed = summary.passed && hardFailure === null;
  suite.completedAt = new Date().toISOString();
  suite.summary = summary;
  suite.hardFailure = hardFailure ? String(hardFailure?.stack ?? hardFailure) : null;
  const reportPath = writeReport('stage1-reliability-' + CHANNEL + '.json', suite);
  printFailureDetails(suite);
  if (suite.passed) {
    process.stdout.write('\nPASS stage1-reliability ' + CHANNEL + ' ' + launched.version + ': ' + summary.scenarios.passed + ' scenarios, ' + summary.steps.passed + ' steps.\n');
  } else {
    process.stderr.write('\nFAIL stage1-reliability ' + CHANNEL + ': ' + JSON.stringify(summary.failedScenarios) + '\n');
    process.exitCode = 1;
  }
  if (hardFailure) process.exitCode = 1;
  process.stdout.write('Report: ' + reportPath + '\n');
}

main().catch((error) => {
  process.stderr.write('\nFatal reliability harness error: ' + (error?.stack ?? error) + '\n');
  process.exitCode = 1;
});
