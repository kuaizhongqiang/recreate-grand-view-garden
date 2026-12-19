import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { startStaticServer } from './static-server.mjs';
import { launchInstalledBrowser } from './browser.mjs';

const ROOT = path.resolve(new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const DIST = path.join(ROOT, 'dist');
const ARTIFACTS = path.join(ROOT, 'test-results');
const NEGATIVE = process.env.GVG_E2E_NEGATIVE === '1';
const CHANNEL_ARG = process.argv.find((value) => value.startsWith('--browser='));
const CHANNEL = CHANNEL_ARG ? CHANNEL_ARG.split('=')[1] : process.env.GVG_E2E_BROWSER ?? 'edge';
const VIEWPORT = { width: 1920, height: 1080 };

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function recordStep(steps, name, startedAt) {
  const duration_ms = Math.round((performance.now() - startedAt) * 100) / 100;
  steps.push({ name, status: 'passed', duration_ms });
  process.stdout.write('  ok  ' + name + ' (' + duration_ms + ' ms)\n');
}

function round(value) {
  return Math.round(value * 1000) / 1000;
}

async function readState(page) {
  return page.evaluate(() => window.__gvgStage1.getState());
}

async function readMetrics(page) {
  return page.evaluate(() => window.__gvgStage1.getMetrics());
}

async function waitPhase(page, phase, timeout = 15000) {
  await page.waitForFunction(
    (wanted) => window.__gvgStage1 && window.__gvgStage1.getState().phase === wanted,
    phase,
    { timeout, polling: 20 },
  );
}

async function clickAction(page, action) {
  const button = page.locator('[data-action="' + action + '"]').first();
  await button.waitFor({ state: 'visible', timeout: 5000 });
  await button.click();
}

async function screenStep(page, record, name, screen) {
  const started = performance.now();
  await page.locator('[data-ui-root][data-screen="' + screen + '"]').waitFor({ state: 'visible', timeout: 12000 });
  record(name, started);
}

async function waitFocus(page, interactionId) {
  await page.waitForFunction(
    (wanted) => window.__gvgStage1.getState().focusId === wanted,
    interactionId,
    { timeout: 6000, polling: 25 },
  );
}

async function pressHold(page, key, ms) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}

async function walkIntoDoor(page, key, targetSceneId) {
  await page.keyboard.down(key);
  let success = false;
  try {
    await page.waitForFunction(
      () => window.__gvgStage1.getState().phase === 'loading',
      null,
      { timeout: 20000, polling: 20 },
    );
    await page.locator('[data-screen="loading"]').waitFor({ state: 'visible', timeout: 2000 });
    await page.keyboard.up(key);
    await page.waitForFunction(
      (wanted) => {
        const state = window.__gvgStage1.getState();
        return state.phase === 'roaming' && state.sceneId === wanted;
      },
      targetSceneId,
      { timeout: 15000, polling: 20 },
    );
    success = true;
  } finally {
    await page.keyboard.up(key).catch(() => undefined);
  }
  assert.equal(success, true, 'door travel did not reach ' + targetSceneId);
}

async function openPauseAndSettings(page) {
  await clickAction(page, 'open-pause');
  await page.locator('[data-modal="pause"]').waitFor({ state: 'visible', timeout: 3000 });
  await clickAction(page, 'open-settings');
  await page.locator('[data-modal="settings"]').waitFor({ state: 'visible', timeout: 3000 });
  await page.locator('[data-setting="mouseSensitivity"]').waitFor({ state: 'visible', timeout: 3000 });
}

async function main() {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    throw new Error('dist/index.html is missing. Run npm run build before the E2E command.');
  }
  const server = await startStaticServer(DIST);
  const launched = await launchInstalledBrowser(CHANNEL);
  const context = await launched.browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();
  const steps = [];
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('requestfailed', (request) => failedRequests.push(request.url() + ' :: ' + (request.failure()?.errorText ?? '')));
  let firstContentRequest = true;
  await page.route('**/content/dev-sandbox/world.json', async (route) => {
    if (firstContentRequest) {
      firstContentRequest = false;
      await delay(450);
    }
    await route.continue();
  });

  const record = (name, startedAt) => recordStep(steps, name, startedAt);
  let failure = null;
  try {
    {
      const started = performance.now();
      await page.goto(server.url + '?e2e=1', { waitUntil: 'domcontentloaded' });
      await screenStep(page, record, 'default entry shows loading before Start', 'loading');
      const loadingText = await page.locator('[data-screen="loading"]').innerText();
      assert.match(loadingText, /正在/);
      await waitPhase(page, 'start');
      await page.locator('[data-screen="start"]').waitFor({ state: 'visible' });
      record('loading -> Start reached', started);
    }
    {
      const started = performance.now();
      const bodyText = await page.locator('[data-screen="start"]').innerText();
      assert.ok(bodyText.includes('大观园'));
      assert.ok(bodyText.includes('功能验证环境 · 非正式内容'));
      assert.ok(bodyText.includes('漫游'));
      assert.ok(bodyText.includes('RPG'));
      assert.ok(bodyText.includes('动画'));
      assert.equal(await page.locator('[data-action="start-roam"]').isEnabled(), true);
      assert.equal(await page.locator('[data-action="start-rpg"]').isDisabled(), true);
      assert.equal(await page.locator('[data-action="start-animation"]').isDisabled(), true);
      assert.equal(await page.locator('[data-action="start-rpg"]').innerText().then((text) => text.includes('尚未开放')), true);
      if (NEGATIVE) {
        assert.ok(bodyText.includes('这个故意不匹配的验收哨兵用于验证 E2E 的失败报告'), 'negative control step: sentinel text intentionally absent');
      }
      record('Start entries, test label and disabled non-roam entries', started);
    }
    {
      const started = performance.now();
      await clickAction(page, 'start-roam');
      await screenStep(page, record, 'Start click shows loading', 'loading');
      await waitPhase(page, 'roaming');
      await screenStep(page, record, 'roaming main scene HUD and label', 'roaming');
      const state = await readState(page);
      assert.equal(state.sceneId, 'scene-blockout-main');
      assert.ok((await page.locator('body').innerText()).includes('功能验证环境 · 非正式内容'));
      assert.equal(await page.locator('[data-action="travel"]').count(), 3);
      assert.deepEqual(
        await page.locator('[data-road-id] .stage1-roadlist__label').allInnerTexts(),
        ['怡红院', '潇湘馆', '贾母屋子'],
      );
      record('enter main scene: loading -> world and road list', started);
    }
    {
      const started = performance.now();
      const before = (await readState(page)).player;
      await page.keyboard.down('w');
      await page.waitForFunction(
        (startZ) => window.__gvgStage1.getState().player.z < startZ - 0.25,
        before.z,
        { timeout: 8000, polling: 25 },
      );
      const after = (await readState(page)).player;
      assert.ok(after.z < before.z - 0.25, 'W should move forward toward -Z');
      assert.ok(Math.abs(after.x - before.x) < 0.05);
      await page.waitForFunction(() => window.__gvgStage1.getState().phase === 'loading', null, { timeout: 20000, polling: 20 });
      await screenStep(page, record, 'bump main Xiaoxiang door enters loading', 'loading');
      await page.keyboard.up('w');
      await page.waitForFunction(
        () => {
          const state = window.__gvgStage1.getState();
          return state.phase === 'roaming' && state.sceneId === 'scene-blockout-xiaoxiang';
        },
        null,
        { timeout: 15000, polling: 20 },
      );
      await waitFocus(page, 'interaction-blockout-xiaoxiang-daiyu-talk');
      const arrival = await readState(page);
      assert.equal(arrival.player.x, 0);
      assert.equal(arrival.player.z, 2.3);
      assert.equal(arrival.sceneKind, 'subscene');
      record('WASD movement and bump-door travel main -> Xiaoxiang', started);
    }
    {
      const started = performance.now();
      await page.locator('[data-action="activate-interaction"][data-interaction-id="interaction-blockout-xiaoxiang-daiyu-talk"]').click();
      await page.locator('[data-modal="dialogue"]').waitFor({ state: 'visible' });
      const modalText = await page.locator('[data-modal="dialogue"]').innerText();
      assert.ok(modalText.includes('林黛玉'));
      assert.ok(modalText.includes('占位对白'));
      const posBefore = (await readState(page)).player;
      await pressHold(page, 'w', 320);
      const posAfter = (await readState(page)).player;
      assert.deepEqual(posAfter, posBefore, 'movement must stop while dialogue is open');
      const firstLine = await page.locator('.stage1-dialogue__line').innerText();
      await clickAction(page, 'dialogue-next');
      const secondLine = await page.locator('.stage1-dialogue__line').innerText();
      assert.notEqual(firstLine, secondLine);
      await clickAction(page, 'dialogue-next');
      const lastButtonText = await page.locator('[data-action="dialogue-next"]').innerText();
      assert.equal(lastButtonText, '结束对白');
      await clickAction(page, 'dialogue-next');
      await page.waitForFunction(() => window.__gvgStage1.getState().modal.length === 0);
      assert.equal((await readState(page)).context, 'world');
      assert.deepEqual((await readState(page)).player, posBefore);
      record('Daiyu dialogue: speaker, three lines, movement lock, completion', started);
    }
    {
      const started = performance.now();
      const moved = await page.evaluate(() => window.__gvgStage1.setPose(2.2, 1.0, 0, 0));
      assert.equal(moved, true);
      await waitFocus(page, 'interaction-blockout-xiaoxiang-zijuan-talk');
      await page.locator('[data-action="activate-interaction"]').click();
      await page.locator('[data-modal="dialogue"]').waitFor({ state: 'visible' });
      const modalText = await page.locator('[data-modal="dialogue"]').innerText();
      assert.ok(modalText.includes('紫鹃'));
      assert.ok(!modalText.includes('林黛玉'));
      assert.ok(modalText.includes('占位对白'));
      const visibleLine = await page.locator('.stage1-dialogue__line').innerText();
      assert.ok(visibleLine.length > 8);
      await page.keyboard.press('Escape');
      await page.locator('[data-modal]').waitFor({ state: 'detached' });
      assert.equal((await readState(page)).context, 'world');
      record('Zijuan has a separate dialogue and Escape closes it', started);
    }
    {
      const started = performance.now();
      assert.equal(await page.evaluate(() => window.__gvgStage1.setPose(0, 2.3, 0, 0)), true);
      await walkIntoDoor(page, 's', 'scene-blockout-main');
      const state = await readState(page);
      assert.equal(state.player.z, -8.4);
      await page.waitForTimeout(250);
      assert.equal((await readState(page)).sceneId, 'scene-blockout-main');
      assert.equal((await readState(page)).player.z, -8.4, 'return anchor must not retrigger immediately');
      record('Xiaoxiang bump door returns to main without retrigger', started);
    }
    {
      const started = performance.now();
      const road = page.locator('[data-road-id="roadlist-xiaoxiang"]');
      await road.click();
      await screenStep(page, record, 'road list Xiaoxiang enters loading', 'loading');
      await page.waitForFunction(
        () => {
          const state = window.__gvgStage1.getState();
          return state.phase === 'roaming' && state.sceneId === 'scene-blockout-xiaoxiang';
        },
        null,
        { timeout: 15000, polling: 20 },
      );
      assert.equal((await readState(page)).sceneId, 'scene-blockout-xiaoxiang');
      record('road list reaches the same Xiaoxiang subscene', started);
      const returnStarted = performance.now();
      await walkIntoDoor(page, 's', 'scene-blockout-main');
      record('road-list Xiaoxiang can return to main', returnStarted);
    }
    {
      const started = performance.now();
      await page.locator('[data-road-id="roadlist-jiamu"]').click();
      await screenStep(page, record, 'road list Jiamu enters loading', 'loading');
      await page.waitForFunction(
        () => {
          const state = window.__gvgStage1.getState();
          return state.phase === 'roaming' && state.sceneId === 'scene-blockout-jiamu';
        },
        null,
        { timeout: 15000, polling: 20 },
      );
      await waitFocus(page, 'interaction-blockout-jiamu-vase-inspect');
      await page.locator('[data-action="activate-interaction"]').click();
      await page.locator('[data-modal="info"]').waitFor({ state: 'visible' });
      const infoText = await page.locator('[data-modal="info"]').innerText();
      assert.ok(infoText.includes('占位摆件：瓶形陈设'));
      assert.ok(infoText.includes('占位说明'));
      const before = (await readState(page)).player;
      await pressHold(page, 'w', 300);
      assert.deepEqual((await readState(page)).player, before);
      await page.keyboard.press('Escape');
      await page.locator('[data-modal]').waitFor({ state: 'detached' });
      assert.equal((await readState(page)).context, 'world');
      await walkIntoDoor(page, 's', 'scene-blockout-main');
      record('Jiamu vase info from data, input lock, Escape close and return', started);
    }
    {
      const started = performance.now();
      await page.locator('[data-road-id="roadlist-yihong"]').click();
      await screenStep(page, record, 'road list Yihong enters loading', 'loading');
      await page.waitForFunction(
        () => {
          const state = window.__gvgStage1.getState();
          return state.phase === 'roaming' && state.sceneId === 'scene-blockout-yihong';
        },
        null,
        { timeout: 15000, polling: 20 },
      );
      assert.equal(await page.locator('[data-road-id]').count(), 0, 'road list belongs to main only');
      const before = (await readState(page)).player;
      await page.keyboard.down('w');
      await page.waitForFunction(
        (startZ) => window.__gvgStage1.getState().player.z < startZ - 0.2,
        before.z,
        { timeout: 8000, polling: 25 },
      );
      await page.keyboard.up('w');
      const after = (await readState(page)).player;
      assert.ok(after.z < before.z - 0.2, 'player can walk inside Yihong');
      await walkIntoDoor(page, 's', 'scene-blockout-main');
      record('Yihong road-list entry, WASD walking and return', started);
    }
    {
      const started = performance.now();
      await clickAction(page, 'open-pause');
      await page.locator('[data-modal="pause"]').waitFor({ state: 'visible' });
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-action')), 'resume');
      const before = (await readState(page)).player;
      await pressHold(page, 'w', 300);
      assert.deepEqual((await readState(page)).player, before, 'pause must stop world movement');
      await clickAction(page, 'open-help');
      await page.locator('[data-modal="help"]').waitFor({ state: 'visible' });
      const helpText = await page.locator('[data-modal="help"]').innerText();
      assert.ok(helpText.includes('W A S D'));
      assert.ok(helpText.includes('鼠标左键 / E'));
      assert.ok(helpText.includes('Esc'));
      await page.keyboard.press('Escape');
      await page.locator('[data-modal="pause"]').waitFor({ state: 'visible' });
      await clickAction(page, 'open-settings');
      await page.locator('[data-modal="settings"]').waitFor({ state: 'visible' });
      const slider = page.locator('[data-setting="mouseSensitivity"]');
      assert.equal(Number(await slider.inputValue()), 1);
      await slider.evaluate((element) => {
        element.value = '1.75';
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await page.waitForFunction(() => window.__gvgStage1.getState().settings?.mouseSensitivity === 1.75);
      assert.ok((await page.locator('#stage1-sensitivity-value').innerText()).includes('1.75'));
      const savedRaw = await page.evaluate(() => localStorage.getItem('gvg.stage1.settings'));
      assert.ok(savedRaw && savedRaw.includes('"mouseSensitivity":1.75'));
      await page.keyboard.press('Escape');
      await page.locator('[data-modal="pause"]').waitFor({ state: 'visible' });
      await clickAction(page, 'resume');
      await page.waitForFunction(() => window.__gvgStage1.getState().modal.length === 0);
      record('pause, help guide, Escape hierarchy and sensitive setting saved', started);
    }
    {
      const started = performance.now();
      await page.locator('#stage1-canvas').click({ position: { x: 960, y: 540 } });
      await page.waitForFunction(() => document.pointerLockElement?.id === 'stage1-canvas', null, { timeout: 3000 });
      const beforeLook = (await readState(page)).player;
      await page.mouse.move(1020, 560);
      await page.waitForTimeout(120);
      const afterLook = (await readState(page)).player;
      const yawDelta = afterLook.yaw - beforeLook.yaw;
      const pitchDelta = afterLook.pitch - beforeLook.pitch;
      assert.ok(Math.abs(yawDelta + 60 * 0.0022 * 1.75) < 0.03, 'mouse yaw uses the saved live sensitivity');
      assert.ok(Math.abs(pitchDelta + 20 * 0.0022 * 1.75) < 0.03, 'mouse pitch uses the saved live sensitivity');
      await page.keyboard.press('Escape');
      await page.locator('[data-modal="pause"]').waitFor({ state: 'visible', timeout: 3000 });
      assert.equal((await readState(page)).context, 'paused');
      assert.equal(await page.evaluate(() => document.pointerLockElement), null);
      record('pointer lock mouse-look applies 1.75x sensitivity live; Escape opens pause once', started);
    }
    {
      const started = performance.now();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('[data-screen="start"]').waitFor({ state: 'visible', timeout: 15000 });
      await clickAction(page, 'start-roam');
      await waitPhase(page, 'roaming');
      await openPauseAndSettings(page);
      assert.equal(await page.locator('[data-setting="mouseSensitivity"]').inputValue(), '1.75');
      assert.equal((await readState(page)).settings.mouseSensitivity, 1.75);
      await clickAction(page, 'reset-sensitivity');
      await page.waitForFunction(() => window.__gvgStage1.getState().settings?.mouseSensitivity === 1);
      assert.equal(Number(await page.locator('[data-setting="mouseSensitivity"]').inputValue()), 1);
      assert.ok((await page.locator('#stage1-sensitivity-value').innerText()).includes('1.00'));
      assert.equal(await page.evaluate(() => localStorage.getItem('gvg.stage1.settings')), null);
      await page.keyboard.press('Escape');
      await page.locator('[data-modal="pause"]').waitFor({ state: 'visible' });
      await clickAction(page, 'end-journey');
      await page.locator('[data-screen="start"]').waitFor({ state: 'visible' });
      let state = await readState(page);
      assert.equal(state.phase, 'start');
      assert.equal(state.sceneId, null);
      assert.deepEqual(state.modal, []);
      assert.equal(state.touch.buildCount, state.touch.disposeCount);
      record('refresh keeps sensitivity, restore-default clears storage, end journey cleans up', started);
      const reenterStarted = performance.now();
      await clickAction(page, 'start-roam');
      await screenStep(page, record, 're-enter shows loading again', 'loading');
      await waitPhase(page, 'roaming');
      state = await readState(page);
      assert.equal(state.sceneId, 'scene-blockout-main');
      assert.deepEqual(state.player, state.spawnPose);
      assert.deepEqual(state.modal, []);
      assert.equal(await page.locator('[data-modal]').count(), 0);
      assert.equal(await page.locator('[data-modal="dialogue"]').count(), 0);
      assert.equal(state.touch.buildCount, state.touch.disposeCount + 1);
      record('re-enter is a clean main-scene session', reenterStarted);
    }
    {
      const started = performance.now();
      await page.waitForTimeout(1800);
      const metrics = await readMetrics(page);
      const state = await readState(page);
      assert.equal(state.phase, 'roaming');
      assert.ok(metrics.frames.count > 10, 'animation loop should have run frames');
      assert.ok(Number.isFinite(metrics.frames.avgMs));
      record('frame telemetry collected after clean re-entry', started);
    }
    assert.deepEqual(pageErrors, [], 'page errors: ' + pageErrors.join('; '));
    assert.deepEqual(consoleErrors, [], 'console errors: ' + consoleErrors.join('; '));
    assert.deepEqual(failedRequests, [], 'failed requests: ' + failedRequests.join('; '));
  } catch (error) {
    failure = error;
    try {
      await page.screenshot({ path: path.join(ARTIFACTS, 'stage1-e2e-' + CHANNEL + '-failure.png'), fullPage: true });
      fs.writeFileSync(path.join(ARTIFACTS, 'stage1-e2e-' + CHANNEL + '-failure.html'), await page.content());
    } catch {
      // Capture is best effort.
    }
  }
  let finalMetrics = null;
  try {
    finalMetrics = await readMetrics(page);
  } catch {
    // The page may be closed after an early failure.
  }
  const report = {
    channel: CHANNEL,
    browserVersion: launched.version,
    executablePath: launched.executablePath,
    viewport: VIEWPORT,
    node: process.version,
    negativeControl: NEGATIVE,
    passed: failure === null,
    steps,
    metrics: finalMetrics,
    consoleErrors,
    pageErrors,
    failedRequests,
    failure: failure ? { name: failure.name, message: failure.message, stack: failure.stack } : null,
  };
  fs.writeFileSync(path.join(ARTIFACTS, 'stage1-e2e-' + CHANNEL + '.json'), JSON.stringify(report, null, 2));
  await launched.browser.close();
  await server.close();
  if (failure) {
    process.stderr.write('\nFAILED ' + CHANNEL + ': ' + failure.message + '\n' + (failure.stack ?? '') + '\n');
    process.exitCode = 1;
    return;
  }
  process.stdout.write('\nPASS ' + CHANNEL + ' ' + launched.version + ': ' + steps.length + ' steps, no console errors or failed requests.\n');
  process.stdout.write('Telemetry: ' + JSON.stringify(finalMetrics) + '\n');
}

main().catch((error) => {
  process.stderr.write('\nE2E harness error: ' + (error.stack ?? error) + '\n');
  process.exitCode = 1;
});
