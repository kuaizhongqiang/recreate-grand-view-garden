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

const SCRIPT = 'stage1-accessibility.mjs';
const cli = parseCli(process.argv.slice(2));
if (cli.help) {
  printUsage(SCRIPT);
  process.exit(0);
}
const CHANNEL = cli.channel;
const VIEWPORT = { width: 1280, height: 720 };
const MAIN = 'scene-blockout-main';
const XIAOXIANG = 'scene-blockout-xiaoxiang';
const JIAMU = 'scene-blockout-jiamu';
const VIEWPORTS = [
  { width: 1280, height: 720, label: '1280x720' },
  { width: 1440, height: 900, label: '1440x900' },
  { width: 1920, height: 1080, label: '1920x1080' },
];
const TEST_LABEL = '功能验证环境 · 非正式内容';

const getState = (page) => page.evaluate(() => window.__gvgStage1.getState());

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

async function openPage(browser, options = {}) {
  const context = await browser.newContext({
    viewport: options.viewport ?? VIEWPORT,
    reducedMotion: options.reducedMotion,
  });
  const page = await context.newPage();
  const diag = new Diagnostics(page);
  return { context, page, diag };
}

async function focusInfo(page) {
  return page.evaluate(() => {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement)) return null;
    const style = getComputedStyle(active);
    const rect = active.getBoundingClientRect();
    return {
      tag: active.tagName,
      id: active.id || null,
      action: active.getAttribute('data-action'),
      roadId: active.getAttribute('data-road-id'),
      setting: active.getAttribute('data-setting'),
      text: (active.innerText || active.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 72),
      ariaLabel: active.getAttribute('aria-label'),
      disabled: active.hasAttribute('disabled'),
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
      outlineColor: style.outlineColor,
      boxShadow: style.boxShadow,
      inDialog: Boolean(active.closest('[role="dialog"]')),
      inInert: Boolean(active.closest('[inert]')),
      inUiRoot: Boolean(active.closest('[data-ui-root]')),
      visible: rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none',
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    };
  });
}

function focusBrief(info) {
  if (!info) return null;
  return { tag: info.tag, id: info.id, action: info.action, roadId: info.roadId, setting: info.setting, text: info.text.slice(0, 28), outline: info.outlineStyle + ' ' + info.outlineWidth, inDialog: info.inDialog, inInert: info.inInert };
}

function assertVisibleFocus(info, where) {
  assert.ok(info, where + ': an HTMLElement must hold focus');
  assert.notEqual(info.tag, 'BODY', where + ': focus fell back to document.body');
  assert.equal(info.inInert, false, where + ': focused element must not be inert or aria-hidden');
  assert.equal(info.visible, true, where + ': focused element must have a visible box: ' + JSON.stringify(info.rect));
  const outlineWidth = Number.parseFloat(info.outlineWidth);
  assert.ok(
    ['solid', 'dashed', 'dotted', 'double'].includes(info.outlineStyle) && Number.isFinite(outlineWidth) && outlineWidth >= 1,
    where + ': focused element needs a visible outline, got ' + info.outlineStyle + ' ' + info.outlineWidth + ' shadow=' + info.boxShadow,
  );
}

async function tabUntil(page, match, options = {}) {
  const max = options.max ?? 12;
  const key = options.shift ? 'Shift+Tab' : 'Tab';
  const trail = [];
  for (let index = 0; index < max; index += 1) {
    await page.keyboard.press(key);
    const info = await focusInfo(page);
    trail.push(focusBrief(info));
    if (match(info)) return { info, trail };
  }
  throw new Error('tabUntil did not reach the target in ' + max + ' presses: ' + JSON.stringify(trail));
}

async function pressEnterOnFocus(page, expected) {
  const info = await focusInfo(page);
  assert.ok(info, 'expected a focused control before Enter');
  if (expected?.action) assert.equal(info.action, expected.action, 'Enter target action');
  if (expected?.roadId) assert.equal(info.roadId, expected.roadId, 'Enter target road');
  if (expected?.setting) assert.equal(info.setting, expected.setting, 'Enter target setting');
  assertVisibleFocus(info, 'before Enter on ' + JSON.stringify(expected ?? {}));
  await page.keyboard.press('Enter');
}

async function enterStartRoamWithKeyboard(page) {
  const info = await focusInfo(page);
  assert.equal(info?.action, 'start-roam', 'Start must autofocus the roam button');
  assertVisibleFocus(info, 'Start autofocus');
  await page.keyboard.press('Enter');
}

async function gotoStart(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await waitPhase(page, 'start');
}

async function openXiaoxiangByRoadKeys(page) {
  await gotoStart(page, URL);
  await enterStartRoamWithKeyboard(page);
  await waitRoam(page, MAIN);
  const reached = await tabUntil(page, (info) => info?.roadId === 'roadlist-xiaoxiang', { max: 8 });
  for (const step of reached.trail) {
    if (!step) continue;
    assert.ok(step.action !== 'start-rpg' && step.action !== 'start-animation', 'disabled Start entries must never receive focus');
  }
  await pressEnterOnFocus(page, { roadId: 'roadlist-xiaoxiang' });
  await waitRoam(page, XIAOXIANG);
}

async function openJiamuByRoadKeys(page) {
  await gotoStart(page, URL);
  await enterStartRoamWithKeyboard(page);
  await waitRoam(page, MAIN);
  const reached = await tabUntil(page, (info) => info?.roadId === 'roadlist-jiamu', { max: 10 });
  for (const step of reached.trail) {
    if (!step) continue;
    assert.ok(step.action !== 'start-rpg' && step.action !== 'start-animation', 'disabled Start entries must never receive focus');
  }
  await pressEnterOnFocus(page, { roadId: 'roadlist-jiamu' });
  await waitRoam(page, JIAMU);
}

let URL = '';

async function main() {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  assertDistBuilt();
  const server = await startStaticServer(DIST);
  const launched = await launchInstalledBrowser(CHANNEL);
  URL = server.url + '?e2e=1';
  const suite = {
    name: 'stage1-accessibility',
    channel: CHANNEL,
    browserVersion: launched.version,
    executablePath: launched.executablePath,
    node: process.version,
    host: describeHost(),
    viewport: VIEWPORT,
    serverUrl: server.url,
    startedAt: new Date().toISOString(),
    scenarios: [],
    limitations: [],
  };
  const browser = launched.browser;
  let hardFailure = null;
  const failBase = (slug) => 'stage1-accessibility-' + CHANNEL + '-' + slug;
  try {
    // ------------------------------------------------------------------
    // 1. Start and main: initial focus, Tab order, disabled entries, outlines.
    // ------------------------------------------------------------------
    await runScenario(suite, 'start-and-main-keyboard', async ({ step, state: run, evidence }) => {
      const { context, page, diag } = await openPage(browser);
      run.track(context);
      run.page = page;
      await step('Start autofocuses start-roam with a visible focus outline; Tab/Shift+Tab never land on disabled RPG/animation', async () => {
        await gotoStart(page, URL);
        const initial = await focusInfo(page);
        assert.equal(initial?.action, 'start-roam');
        assertVisibleFocus(initial, 'Start initial focus');
        const focusTrail = [focusBrief(initial)];
        for (let index = 0; index < 3; index += 1) {
          await page.keyboard.press('Tab');
          const info = await focusInfo(page);
          focusTrail.push(focusBrief(info));
          if (info) {
            assert.notEqual(info.action, 'start-rpg', 'Tab must not land on disabled RPG');
            assert.notEqual(info.action, 'start-animation', 'Tab must not land on disabled animation');
            assert.notEqual(info.disabled, true, 'Tab must not land on a disabled button');
          }
        }
        for (let index = 0; index < 3; index += 1) {
          await page.keyboard.press('Shift+Tab');
          const info = await focusInfo(page);
          focusTrail.push(focusBrief(info));
          if (info) {
            assert.notEqual(info.action, 'start-rpg');
            assert.notEqual(info.action, 'start-animation');
            assert.notEqual(info.disabled, true);
          }
        }
        if ((await focusInfo(page))?.action !== 'start-roam') {
          await tabUntil(page, (info) => info?.action === 'start-roam', { max: 4 });
        }
        const disabled = await page.evaluate(() => ['start-rpg', 'start-animation'].map((action) => {
          const node = document.querySelector('[data-action="' + action + '"]');
          return { action, disabled: node?.disabled ?? null, ariaLabel: node?.getAttribute('aria-label') ?? null, describedBy: node?.getAttribute('aria-describedby') ?? null, text: (node?.innerText || '').replace(/\s+/g, ' ').trim() };
        }));
        assert.deepEqual(disabled.map((entry) => entry.disabled), [true, true], 'non-roam Start entries must be disabled');
        assert.deepEqual(disabled.map((entry) => entry.ariaLabel), ['RPG', '动画']);
        assert.ok(disabled.every((entry) => entry.text.includes('尚未开放')), 'disabled entries need visible unavailable text, not colour alone');
        assert.ok(disabled.every((entry) => entry.describedBy), 'disabled entries need aria-describedby explanations');
        diag.assertClean('Start keyboard');
        return { focusTrail, disabled, text: (await page.locator('[data-screen="start"]').innerText()).slice(0, 220) };
      });
      await step('Enter on start-roam shows loading and reaches main; main Tab order is pause then the three road buttons, each with a visible outline', async () => {
        await pressEnterOnFocus(page, { action: 'start-roam' });
        await waitPhase(page, 'loading', 4000);
        assert.equal(await page.locator('[data-ui-root][data-screen="loading"]').isVisible(), true);
        await waitRoam(page, MAIN);
        await waitFrames(page, 2);
        const arrivalFocus = await focusInfo(page);
        const trail = [];
        for (let index = 0; index < 6; index += 1) {
          await page.keyboard.press('Tab');
          const info = await focusInfo(page);
          trail.push(focusBrief(info));
          if (info && info.action !== null) assertVisibleFocus(info, 'main Tab ' + (index + 1));
        }
        const sequence = trail.slice(0, 4).map((entry) => entry?.roadId ?? entry?.action ?? entry?.tag);
        assert.deepEqual(sequence, ['open-pause', 'roadlist-yihong', 'roadlist-xiaoxiang', 'roadlist-jiamu'], 'main Tab order must be pause then the three road list entries');
        assert.equal(trail[4]?.tag, 'BODY', 'after the last main control Tab leaves the UI (TABBABLE loop through body)');
        assert.equal(trail[5]?.action, 'open-pause', 'Tab cycles back to pause after body');
        const labels = await page.locator('[data-road-id] .stage1-roadlist__label').allInnerTexts();
        assert.deepEqual(labels, ['怡红院', '潇湘馆', '贾母屋子']);
        const aria = await page.evaluate(() => [...document.querySelectorAll('[data-road-id]')].map((node) => ({ id: node.getAttribute('data-road-id'), ariaLabel: node.getAttribute('aria-label'), tag: node.tagName })));
        assert.deepEqual(aria.map((entry) => entry.ariaLabel), ['经路线列表前往怡红院', '经路线列表前往潇湘馆', '经路线列表前往贾母屋子']);
        assert.ok(aria.every((entry) => entry.tag === 'BUTTON'));
        const after = await getState(page);
        assert.equal(after.phase, 'roaming');
        assert.equal(after.sceneId, MAIN);
        assert.equal(after.context, 'world');
        diag.assertClean('main keyboard');
        evidence.diagnostics = { pageErrors: diag.pageErrors.length, consoleErrors: diag.consoleErrors.length, failedRequests: diag.failedRequests.length };
        return { arrivalFocus: focusBrief(arrivalFocus), trail, roadLabels: labels, roadAria: aria };
      });
    }, { failureBase: failBase('start-main') });

    // ------------------------------------------------------------------
    // 2. Pause, help, settings: autofocus, inert HUD, focus trap, restore.
    // ------------------------------------------------------------------
    await runScenario(suite, 'pause-help-settings-keyboard', async ({ step, state: run, evidence }) => {
      const { context, page, diag } = await openPage(browser);
      run.track(context);
      run.page = page;
      await step('keyboard: Tab to pause and Enter opens the pause modal with focus on resume, HUD inert + aria-hidden', async () => {
        await gotoStart(page, URL);
        await enterStartRoamWithKeyboard(page);
        await waitRoam(page, MAIN);
        let focus = null;
        for (let index = 0; index < 3; index += 1) {
          await page.keyboard.press('Tab');
          focus = await focusInfo(page);
          if (focus?.action === 'open-pause') break;
        }
        assert.equal(focus?.action, 'open-pause', 'Tab must reach the HUD pause button');
        assertVisibleFocus(focus, 'HUD pause button');
        await page.keyboard.press('Enter');
        await page.locator('[data-modal="pause"]').waitFor({ state: 'visible', timeout: 3000 });
        const pauseFocus = await focusInfo(page);
        assert.equal(pauseFocus?.action, 'resume', 'pause modal must autofocus resume');
        assertVisibleFocus(pauseFocus, 'pause autofocus');
        assert.equal(pauseFocus.inDialog, true);
        const modal = await page.evaluate(() => {
          const node = document.querySelector('[data-modal="pause"]');
          const hud = document.querySelector('[data-hud-wrapper]');
          const labelledBy = node?.getAttribute('aria-labelledby');
          return {
            role: node?.getAttribute('role'),
            ariaModal: node?.getAttribute('aria-modal'),
            labelledBy,
            labelText: labelledBy ? document.getElementById(labelledBy)?.innerText ?? null : null,
            hudInert: hud?.hasAttribute('inert') ?? null,
            hudAriaHidden: hud?.getAttribute('aria-hidden') ?? null,
            buttons: [...(node?.querySelectorAll('button') ?? [])].map((button) => (button.innerText || '').replace(/\s+/g, ' ').trim()),
          };
        });
        assert.equal(modal.role, 'dialog');
        assert.equal(modal.ariaModal, 'true');
        assert.equal(modal.labelText, '暂停');
        assert.equal(modal.hudInert, true, 'background HUD must be inert while a modal is open');
        assert.equal(modal.hudAriaHidden, 'true', 'background HUD must be aria-hidden while a modal is open');
        assert.deepEqual(modal.buttons, ['继续', '帮助', '设置', '结束本次游历']);
        const paused = await getState(page);
        assert.deepEqual(paused.modal, ['pause']);
        assert.equal(paused.context, 'paused');
        return { pauseFocus: focusBrief(pauseFocus), modal };
      });
      await step('pause focus trap: Tab cycles inside the dialog, last wraps to first, Shift+Tab from first wraps to last, never reaches background pause', async () => {
        const trail = [];
        const expectCycle = ['open-help', 'open-settings', 'end-journey', 'resume', 'open-help'];
        for (let index = 0; index < expectCycle.length; index += 1) {
          await page.keyboard.press('Tab');
          const info = await focusInfo(page);
          trail.push(focusBrief(info));
          assert.equal(info?.action, expectCycle[index], 'pause Tab cycle position ' + index);
          assert.equal(info.inDialog, true, 'focus must stay inside the pause dialog');
          assert.equal(info.inInert, false);
          assertVisibleFocus(info, 'pause cycle ' + expectCycle[index]);
        }
        // Active is open-help now; Shift+Tab to resume (first), then Shift+Tab from first wraps to last.
        await page.keyboard.press('Shift+Tab');
        const first = await focusInfo(page);
        assert.equal(first.action, 'resume');
        await page.keyboard.press('Shift+Tab');
        const wrapped = await focusInfo(page);
        trail.push(focusBrief(wrapped));
        assert.equal(wrapped.action, 'end-journey', 'Shift+Tab from first must wrap to last');
        assert.equal(wrapped.inDialog, true);
        await page.keyboard.press('Tab');
        const back = await focusInfo(page);
        assert.equal(back.action, 'resume', 'Tab from last must wrap to first');
        await page.keyboard.press('Shift+Tab');
        const toHelp = await focusInfo(page);
        assert.equal(toHelp.action, 'end-journey');
        for (const entry of trail) assert.notEqual(entry?.action, 'open-pause', 'background pause must never receive focus');
        return { trail, wrapped: focusBrief(wrapped), backToFirst: focusBrief(back) };
      });
      await step('help modal lists W A S D, 鼠标左键 / E, Esc, Tab and movement keys; Escape restores focus to the open-help opener', async () => {
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Shift+Tab');
        const helpButton = await focusInfo(page);
        assert.equal(helpButton?.action, 'open-help', 'setup: focus open-help again');
        await page.keyboard.press('Enter');
        await page.locator('[data-modal="help"]').waitFor({ state: 'visible', timeout: 3000 });
        const helpFocus = await focusInfo(page);
        assert.equal(helpFocus?.action, 'close-overlay');
        assertVisibleFocus(helpFocus, 'help autofocus');
        const helpText = (await page.locator('[data-modal="help"]').innerText()).replace(/\s+/g, ' ');
        for (const token of ['W A S D', '鼠标左键 / E', 'Esc', 'Tab', '移动：前进、左移、后退、右移', '转动视角', '激活当前交互提示', '切换焦点']) {
          assert.ok(helpText.includes(token), 'help must list ' + token + '; got: ' + helpText);
        }
        const guide = await page.evaluate(() => { const list = document.querySelector('[data-modal="help"] .stage1-guide'); return { ariaLabel: list?.getAttribute('aria-label') ?? null, items: list?.querySelectorAll('li').length ?? 0 }; });
        assert.equal(guide.ariaLabel, '操作键位');
        assert.equal(guide.items, 5);
        await page.keyboard.press('Escape');
        await page.locator('[data-modal="help"]').waitFor({ state: 'detached', timeout: 3000 });
        await page.locator('[data-modal="pause"]').waitFor({ state: 'visible', timeout: 3000 });
        const restored = await focusInfo(page);
        assert.equal(restored?.action, 'open-help', 'closing help must return focus to its opener');
        assertVisibleFocus(restored, 'focus after closing help');
        const state = await getState(page);
        assert.deepEqual(state.modal, ['pause']);
        return { helpText: helpText.slice(0, 320), guide, helpFocus: focusBrief(helpFocus), restored: focusBrief(restored) };
      });
      await step('settings: slider gets focus, ArrowRight/ArrowLeft change value and display, reset works by keyboard, focus returns to open-settings then Escape closes pause', async () => {
        await page.keyboard.press('Tab');
        const settingsButton = await focusInfo(page);
        assert.equal(settingsButton?.action, 'open-settings');
        await page.keyboard.press('Enter');
        await page.locator('[data-modal="settings"]').waitFor({ state: 'visible', timeout: 3000 });
        const sliderFocus = await focusInfo(page);
        assert.equal(sliderFocus?.tag, 'INPUT');
        assert.equal(sliderFocus?.setting, 'mouseSensitivity');
        assertVisibleFocus(sliderFocus, 'settings slider');
        const semantics = await page.evaluate(() => {
          const slider = document.querySelector('[data-setting="mouseSensitivity"]');
          const label = document.querySelector('label[for="stage1-sensitivity"]');
          const ids = (slider?.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
          return {
            id: slider?.id,
            type: slider?.getAttribute('type'),
            min: slider?.getAttribute('min'),
            max: slider?.getAttribute('max'),
            step: slider?.getAttribute('step'),
            ariaValueText: slider?.getAttribute('aria-valuetext'),
            labelFor: label?.getAttribute('for'),
            labelText: (label?.innerText || '').replace(/\s+/g, ' ').trim(),
            describedBy: ids,
            describedByTexts: ids.map((id) => (document.getElementById(id)?.innerText || '').replace(/\s+/g, ' ').trim()),
            value: slider?.value,
            output: document.querySelector('#stage1-sensitivity-value')?.innerText,
          };
        });
        assert.equal(semantics.type, 'range');
        assert.equal(semantics.labelFor, 'stage1-sensitivity');
        assert.equal(semantics.labelText, '鼠标灵敏度');
        assert.ok(semantics.describedBy.includes('stage1-sensitivity-help'));
        assert.deepEqual([semantics.min, semantics.max, semantics.step], ['0.25', '2.5', '0.05']);
        assert.match(semantics.ariaValueText, /1\.00\s*倍/);
        assert.equal(semantics.value, '1');
        await page.keyboard.press('ArrowRight');
        await page.waitForFunction(() => window.__gvgStage1.getState().settings?.mouseSensitivity === 1.05, null, { timeout: 3000, polling: 25 });
        const right = await page.evaluate(() => ({ value: document.querySelector('[data-setting="mouseSensitivity"]')?.value, output: document.querySelector('#stage1-sensitivity-value')?.innerText, active: document.activeElement?.getAttribute('data-setting') ?? null, ariaValueText: document.querySelector('[data-setting="mouseSensitivity"]')?.getAttribute('aria-valuetext') }));
        assert.equal(right.value, '1.05');
        assert.ok(right.output.includes('1.05'), 'display must show 1.05 after ArrowRight');
        assert.equal(right.active, 'mouseSensitivity');
        await page.keyboard.press('ArrowLeft');
        await page.waitForFunction(() => window.__gvgStage1.getState().settings?.mouseSensitivity === 1, null, { timeout: 3000, polling: 25 });
        const left = await page.evaluate(() => ({ value: document.querySelector('[data-setting="mouseSensitivity"]')?.value, output: document.querySelector('#stage1-sensitivity-value')?.innerText }));
        assert.equal(left.value, '1');
        assert.ok(left.output.includes('1.00'));
        await page.keyboard.press('ArrowRight');
        await page.waitForFunction(() => window.__gvgStage1.getState().settings?.mouseSensitivity === 1.05, null, { timeout: 3000, polling: 25 });
        await page.keyboard.press('Tab');
        const resetFocus = await focusInfo(page);
        assert.equal(resetFocus?.action, 'reset-sensitivity');
        assertVisibleFocus(resetFocus, 'reset button');
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => window.__gvgStage1.getState().settings?.mouseSensitivity === 1, null, { timeout: 3000, polling: 25 });
        const afterReset = await page.evaluate(() => ({ value: document.querySelector('[data-setting="mouseSensitivity"]')?.value, output: document.querySelector('#stage1-sensitivity-value')?.innerText, notice: document.querySelector('#stage1-sensitivity-notice')?.innerText ?? null, noticeRole: document.querySelector('#stage1-sensitivity-notice')?.getAttribute('role') ?? null, noticeLive: document.querySelector('#stage1-sensitivity-notice')?.getAttribute('aria-live') ?? null, active: document.activeElement?.getAttribute('data-setting') ?? null }));
        assert.equal(afterReset.value, '1');
        assert.ok(afterReset.output.includes('1.00'));
        assert.match(afterReset.notice ?? '', /恢复默认鼠标灵敏度/);
        assert.equal(afterReset.noticeRole, 'status');
        assert.equal(afterReset.noticeLive, 'polite');
        assert.equal(afterReset.active, 'mouseSensitivity', 'reset must return focus to the slider autofocus');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        const closeOverlay = await focusInfo(page);
        assert.equal(closeOverlay?.action, 'close-overlay');
        assertVisibleFocus(closeOverlay, 'settings close-overlay');
        await page.keyboard.press('Enter');
        await page.locator('[data-modal="settings"]').waitFor({ state: 'detached', timeout: 3000 });
        const afterSettingsClose = await focusInfo(page);
        assert.equal(afterSettingsClose?.action, 'open-settings', 'closing settings must focus its opener');
        assertVisibleFocus(afterSettingsClose, 'focus after settings close');
        let mid = await getState(page);
        assert.deepEqual(mid.modal, ['pause']);
        assert.equal(mid.context, 'paused');
        await page.keyboard.press('Escape');
        await page.locator('[data-modal]').waitFor({ state: 'detached', timeout: 3000 });
        const world = await getState(page);
        assert.deepEqual(world.modal, []);
        assert.equal(world.context, 'world');
        const afterEscape = await focusInfo(page);
        assert.equal(afterEscape?.action, 'open-pause', 'Escape from pause must return focus to the HUD pause opener');
        assertVisibleFocus(afterEscape, 'focus after closing pause');
        const hud = await page.evaluate(() => { const node = document.querySelector('[data-hud-wrapper]'); return { inert: node?.hasAttribute('inert') ?? null, ariaHidden: node?.getAttribute('aria-hidden') ?? null }; });
        assert.equal(hud.inert, false);
        assert.equal(hud.ariaHidden, null);
        const beforeMove = (await getState(page)).player;
        await page.keyboard.down('w');
        await page.waitForFunction((z0) => window.__gvgStage1.getState().player.z < z0 - 0.08, beforeMove.z, { timeout: 5000, polling: 20 });
        await page.keyboard.up('w');
        const moved = (await getState(page)).player;
        assert.ok(moved.z < beforeMove.z - 0.08, 'world movement must resume after Escape closes pause');
        diag.assertClean('pause/help/settings keyboard');
        evidence.diagnostics = { pageErrors: diag.pageErrors.length, consoleErrors: diag.consoleErrors.length, failedRequests: diag.failedRequests.length };
        return { settingsButton: focusBrief(settingsButton), sliderFocus: focusBrief(sliderFocus), semantics, right, left, afterReset, afterSettingsClose: focusBrief(afterSettingsClose), afterEscape: focusBrief(afterEscape), movedFrom: beforeMove, movedTo: moved };
      });
    }, { failureBase: failBase('pause-help-settings') });

    // ------------------------------------------------------------------
    // 3. Dialogue completed with Enter: trap, advancement, close, focus restore.
    // ------------------------------------------------------------------
    await runScenario(suite, 'dialogue-keyboard-complete', async ({ step, state: run, evidence }) => {
      const { context, page, diag } = await openPage(browser);
      run.track(context);
      run.page = page;
      await step('keyboard road list reaches Xiaoxiang; setPose aligns Daiyu; Enter on the focused prompt opens the dialogue with focus on dialogue-next', async () => {
        await openXiaoxiangByRoadKeys(page);
        await page.waitForFunction(() => window.__gvgStage1.getState().focusId === 'interaction-blockout-xiaoxiang-daiyu-talk', null, { timeout: 5000, polling: 25 });
        assert.equal(await page.evaluate(() => window.__gvgStage1.setPose(-2.3, 0.5, 0, 0)), true);
        await page.waitForFunction(() => window.__gvgStage1.getState().focusId === 'interaction-blockout-xiaoxiang-daiyu-talk', null, { timeout: 3000, polling: 25 });
        const prompt = page.locator('[data-action="activate-interaction"][data-interaction-id="interaction-blockout-xiaoxiang-daiyu-talk"]');
        await prompt.waitFor({ state: 'visible', timeout: 4000 });
        const promptText = (await prompt.innerText()).replace(/\s+/g, ' ');
        assert.ok(promptText.includes('交谈') && promptText.includes('林黛玉'), 'prompt names the action and target: ' + promptText);
        const live = await page.evaluate(() => document.querySelector('[data-focus-layer]')?.getAttribute('aria-live') ?? null);
        assert.equal(live, 'polite', 'the focus prompt layer must be an aria-live region');
        await prompt.focus();
        const promptFocus = await focusInfo(page);
        assert.equal(promptFocus?.action, 'activate-interaction');
        assertVisibleFocus(promptFocus, 'interaction prompt');
        await page.keyboard.press('Enter');
        await page.locator('[data-modal="dialogue"]').waitFor({ state: 'visible', timeout: 3000 });
        const dialogueFocus = await focusInfo(page);
        assert.equal(dialogueFocus?.action, 'dialogue-next', 'dialogue must autofocus its next-line button');
        assertVisibleFocus(dialogueFocus, 'dialogue autofocus');
        const modal = await page.evaluate(() => {
          const node = document.querySelector('[data-modal="dialogue"]');
          const labelledBy = node?.getAttribute('aria-labelledby');
          const hud = document.querySelector('[data-hud-wrapper]');
          return { role: node?.getAttribute('role'), ariaModal: node?.getAttribute('aria-modal'), labelledBy, labelText: labelledBy ? document.getElementById(labelledBy)?.innerText ?? null : null, hudInert: hud?.hasAttribute('inert') ?? null, text: (node?.innerText || '').replace(/\s+/g, ' ').slice(0, 260), hasTimer: Boolean(node?.querySelector('[role="timer"], [data-countdown]')), counterLabel: node?.querySelector('.stage1-dialogue__counter')?.getAttribute('aria-label') ?? null };
        });
        assert.equal(modal.role, 'dialog');
        assert.equal(modal.ariaModal, 'true');
        assert.equal(modal.labelText, '林黛玉');
        assert.equal(modal.hudInert, true);
        assert.match(modal.text, /林黛玉/);
        assert.match(modal.text, /占位对白/);
        return { promptText, promptFocus: focusBrief(promptFocus), dialogueFocus: focusBrief(dialogueFocus), modal };
      });
      await step('dialogue focus trap: Tab/Shift+Tab cycle only close-dialogue and dialogue-next inside the dialog', async () => {
        const trail = [];
        for (const expected of ['close-dialogue', 'dialogue-next', 'close-dialogue']) {
          await page.keyboard.press('Tab');
          const info = await focusInfo(page);
          trail.push(focusBrief(info));
          assert.equal(info?.action, expected);
          assert.equal(info.inDialog, true, 'dialogue focus must remain inside the dialog');
          assert.equal(info.inInert, false);
          assertVisibleFocus(info, 'dialogue trap');
        }
        await page.keyboard.press('Shift+Tab');
        const shift1 = await focusInfo(page);
        assert.equal(shift1?.action, 'dialogue-next');
        await page.keyboard.press('Shift+Tab');
        const shift2 = await focusInfo(page);
        assert.equal(shift2?.action, 'close-dialogue');
        await page.keyboard.press('Shift+Tab');
        const shift3 = await focusInfo(page);
        assert.equal(shift3?.action, 'dialogue-next', 'Shift+Tab from first must wrap to last');
        trail.push(focusBrief(shift1), focusBrief(shift2), focusBrief(shift3));
        const tabbables = await page.evaluate(() => [...document.querySelector('[role="dialog"]')?.querySelectorAll('button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])') ?? []].map((node) => (node.innerText || '').replace(/\s+/g, ' ').trim()));
        assert.deepEqual(tabbables, ['关闭对话', '下一句']);
        return { trail, tabbables };
      });
      await step('Enter advances three placeholder lines; final Enter closes the dialogue, returns to world and restores visible focus to the recreated prompt', async () => {
        const lines = [];
        for (let index = 0; index < 3; index += 1) {
          const before = (await page.locator('.stage1-dialogue__line').innerText()).trim();
          lines.push(before);
          const focusBefore = await focusInfo(page);
          assert.equal(focusBefore?.action, 'dialogue-next', 'dialogue-next must stay focused before Enter ' + (index + 1));
          const buttonText = (await page.locator('[data-action="dialogue-next"]').innerText()).trim();
          if (index < 2) assert.equal(buttonText, '下一句'); else assert.equal(buttonText, '结束对白');
          await page.keyboard.press('Enter');
          if (index < 2) {
            await page.waitForFunction((previous) => { const line = document.querySelector('.stage1-dialogue__line')?.innerText?.trim(); return line && line !== previous; }, before, { timeout: 3000, polling: 25 });
            const focusAfter = await focusInfo(page);
            assert.equal(focusAfter?.action, 'dialogue-next', 'each new line re-autofocuses dialogue-next');
            assertVisibleFocus(focusAfter, 'dialogue next after line ' + (index + 2));
          }
        }
        assert.equal(new Set(lines).size, 3, 'three distinct placeholder lines should be shown');
        await page.locator('[data-modal]').waitFor({ state: 'detached', timeout: 3000 });
        const state = await getState(page);
        assert.deepEqual(state.modal, []);
        assert.equal(state.context, 'world');
        assert.equal(state.phase, 'roaming');
        assert.equal(state.sceneId, XIAOXIANG);
        const restored = await focusInfo(page);
        assert.equal(restored?.action, 'activate-interaction', 'focus must return to the recreated interaction prompt');
        assertVisibleFocus(restored, 'focus after completing dialogue');
        assert.equal(restored.inInert, false);
        assert.equal(await page.locator('[data-action="activate-interaction"]').count(), 1, 'the prompt is recreated after closing dialogue');
        const dialogueDom = await page.evaluate(() => ({ hasTimer: Boolean(document.querySelector('[role="timer"], [data-countdown]')), text: (document.body.innerText || '').slice(0, 500), liveRegions: [...document.querySelectorAll('[aria-live]')].map((node) => node.getAttribute('aria-live')) }));
        assert.equal(dialogueDom.hasTimer, false, 'dialogue must have no timer/countdown element');
        assert.ok(!/倒计时|countdown|剩余\s*\d+\s*秒/i.test(dialogueDom.text), 'dialogue copy must not contain a countdown');
        diag.assertClean('dialogue keyboard complete');
        evidence.diagnostics = { pageErrors: diag.pageErrors.length, consoleErrors: diag.consoleErrors.length, failedRequests: diag.failedRequests.length };
        return { lines, restored: focusBrief(restored), liveRegions: dialogueDom.liveRegions };
      });
    }, { failureBase: failBase('dialogue-complete') });

    // ------------------------------------------------------------------
    // 4. Another dialogue closed with Escape via the Zijuan prompt.
    // ------------------------------------------------------------------
    await runScenario(suite, 'dialogue-keyboard-escape', async ({ step, state: run, evidence }) => {
      const { context, page, diag } = await openPage(browser);
      run.track(context);
      run.page = page;
      await step('Zijuan dialogue opens from the keyboard prompt, Escape closes it and restores visible focus to the prompt with the background no longer inert', async () => {
        await openXiaoxiangByRoadKeys(page);
        assert.equal(await page.evaluate(() => window.__gvgStage1.setPose(2.2, 1.0, 0, 0)), true);
        await page.waitForFunction(() => window.__gvgStage1.getState().focusId === 'interaction-blockout-xiaoxiang-zijuan-talk', null, { timeout: 4000, polling: 25 });
        const prompt = page.locator('[data-action="activate-interaction"][data-interaction-id="interaction-blockout-xiaoxiang-zijuan-talk"]');
        await prompt.waitFor({ state: 'visible', timeout: 3000 });
        await prompt.focus();
        const promptFocus = await focusInfo(page);
        assertVisibleFocus(promptFocus, 'Zijuan prompt');
        await page.keyboard.press('Enter');
        await page.locator('[data-modal="dialogue"]').waitFor({ state: 'visible', timeout: 3000 });
        assert.equal((await page.locator('#stage1-dialogue-speaker').innerText()).trim(), '紫鹃');
        const before = await focusInfo(page);
        assert.equal(before?.action, 'dialogue-next');
        assertVisibleFocus(before, 'Zijuan dialogue autofocus');
        await page.keyboard.press('Escape');
        await page.locator('[data-modal]').waitFor({ state: 'detached', timeout: 3000 });
        const state = await getState(page);
        assert.deepEqual(state.modal, []);
        assert.equal(state.context, 'world');
        const restored = await focusInfo(page);
        assert.equal(restored?.action, 'activate-interaction', 'Escape must restore focus to the recreated interaction prompt');
        assertVisibleFocus(restored, 'focus after Escape-closed dialogue');
        assert.equal(restored.inInert, false);
        const hud = await page.evaluate(() => { const node = document.querySelector('[data-hud-wrapper]'); return { inert: node?.hasAttribute('inert') ?? null, ariaHidden: node?.getAttribute('aria-hidden') ?? null, activeIsPrompt: document.activeElement?.getAttribute('data-action') === 'activate-interaction' }; });
        assert.equal(hud.inert, false, 'background HUD must not remain inert after closing dialogue');
        assert.equal(hud.ariaHidden, null);
        assert.equal(hud.activeIsPrompt, true);
        diag.assertClean('dialogue keyboard escape');
        evidence.diagnostics = { pageErrors: diag.pageErrors.length, consoleErrors: diag.consoleErrors.length, failedRequests: diag.failedRequests.length };
        return { speaker: '紫鹃', before: focusBrief(before), restored: focusBrief(restored), hud };
      });
    }, { failureBase: failBase('dialogue-escape') });

    // ------------------------------------------------------------------
    // 5. Info panel via road list keyboard; Escape closes and restores focus.
    // ------------------------------------------------------------------
    await runScenario(suite, 'info-keyboard', async ({ step, state: run, evidence }) => {
      const { context, page, diag } = await openPage(browser);
      run.track(context);
      run.page = page;
      await step('keyboard road list reaches Jiamu; setPose aligns the vase; Enter opens the info dialog with focus on close-info and all Tab presses stay inside', async () => {
        await openJiamuByRoadKeys(page);
        await page.waitForFunction(() => window.__gvgStage1.getState().focusId === 'interaction-blockout-jiamu-vase-inspect', null, { timeout: 5000, polling: 25 });
        assert.equal(await page.evaluate(() => window.__gvgStage1.setPose(-1.6, -0.3, 0, 0)), true);
        await page.waitForFunction(() => window.__gvgStage1.getState().focusId === 'interaction-blockout-jiamu-vase-inspect', null, { timeout: 3000, polling: 25 });
        const prompt = page.locator('[data-action="activate-interaction"][data-interaction-id="interaction-blockout-jiamu-vase-inspect"]');
        await prompt.waitFor({ state: 'visible', timeout: 3000 });
        const promptText = (await prompt.innerText()).replace(/\s+/g, ' ');
        assert.ok(promptText.includes('查看') && promptText.includes('瓶形'), 'inspect prompt should name the vase: ' + promptText);
        await prompt.focus();
        const promptFocus = await focusInfo(page);
        assertVisibleFocus(promptFocus, 'vase prompt');
        await page.keyboard.press('Enter');
        await page.locator('[data-modal="info"]').waitFor({ state: 'visible', timeout: 3000 });
        const infoFocus = await focusInfo(page);
        assert.equal(infoFocus?.action, 'close-info');
        assertVisibleFocus(infoFocus, 'info autofocus');
        const info = await page.evaluate(() => {
          const node = document.querySelector('[data-modal="info"]');
          const labelledBy = node?.getAttribute('aria-labelledby');
          return { role: node?.getAttribute('role'), ariaModal: node?.getAttribute('aria-modal'), labelledBy, labelText: labelledBy ? document.getElementById(labelledBy)?.innerText ?? null : null, text: (node?.innerText || '').replace(/\s+/g, ' '), hudInert: document.querySelector('[data-hud-wrapper]')?.hasAttribute('inert') ?? null };
        });
        assert.equal(info.role, 'dialog');
        assert.equal(info.ariaModal, 'true');
        assert.ok(info.labelText && info.labelText.includes('瓶形'), 'info dialog must be labelled by the item title, got: ' + info.labelText);
        assert.ok(info.text.includes('占位说明'), 'info body must be readable placeholder copy: ' + info.text);
        assert.equal(info.hudInert, true);
        const trap = [];
        for (let index = 0; index < 3; index += 1) {
          await page.keyboard.press(index === 2 ? 'Shift+Tab' : 'Tab');
          const focused = await focusInfo(page);
          trap.push(focusBrief(focused));
          assert.equal(focused?.inDialog, true, 'info focus must remain in the dialog');
          assert.equal(focused?.action, 'close-info');
          assertVisibleFocus(focused, 'info focus trap ' + index);
        }
        return { promptText, promptFocus: focusBrief(promptFocus), infoFocus: focusBrief(infoFocus), info: { ...info, text: info.text.slice(0, 240) }, trap };
      });
      await step('Escape closes info, the background HUD is no longer inert and visible focus returns to the recreated prompt', async () => {
        await page.keyboard.press('Escape');
        await page.locator('[data-modal]').waitFor({ state: 'detached', timeout: 3000 });
        const state = await getState(page);
        assert.deepEqual(state.modal, []);
        assert.equal(state.context, 'world');
        assert.equal(state.sceneId, JIAMU);
        const restored = await focusInfo(page);
        assert.equal(restored?.action, 'activate-interaction', 'Escape must restore focus to the recreate prompt');
        assertVisibleFocus(restored, 'focus after info close');
        const hud = await page.evaluate(() => { const node = document.querySelector('[data-hud-wrapper]'); return { inert: node?.hasAttribute('inert') ?? null, ariaHidden: node?.getAttribute('aria-hidden') ?? null, activeIsPrompt: document.activeElement?.getAttribute('data-action') === 'activate-interaction' }; });
        assert.equal(hud.inert, false, 'HUD must not remain inert after info closes');
        assert.equal(hud.ariaHidden, null);
        assert.equal(hud.activeIsPrompt, true);
        diag.assertClean('info keyboard');
        evidence.diagnostics = { pageErrors: diag.pageErrors.length, consoleErrors: diag.consoleErrors.length, failedRequests: diag.failedRequests.length };
        return { restored: focusBrief(restored), hud };
      });
    }, { failureBase: failBase('info-keyboard') });

    // ------------------------------------------------------------------
    // 6. Semantics and live regions (loading delayed through a request gate).
    // ------------------------------------------------------------------
    await runScenario(suite, 'semantics-and-live-regions', async ({ step, state: run, evidence }) => {
      const { context, page, diag } = await openPage(browser);
      run.track(context);
      run.page = page;
      let releaseContent;
      const gate = new Promise((resolve) => { releaseContent = resolve; });
      await page.route('**/content/dev-sandbox/world.json', async (route) => { await gate; await route.continue(); });
      await step('loading screen is a live status region with aria-busy and a visible test label; Start exposes a heading, entry list, disabled states and descriptions', async () => {
        const navigation = page.goto(URL, { waitUntil: 'domcontentloaded' });
        await page.locator('[data-ui-root][data-screen="loading"]').waitFor({ state: 'visible', timeout: 5000 });
        const loading = await page.evaluate(() => { const root = document.querySelector('[data-ui-root][data-screen="loading"]'); const label = root?.querySelector('[data-test-label]'); const mark = root?.querySelector('.stage1-loading__mark'); return { role: root?.getAttribute('role'), ariaLive: root?.getAttribute('aria-live'), ariaBusy: root?.getAttribute('aria-busy'), text: (root?.innerText || '').replace(/\s+/g, ' ').slice(0, 160), label: label?.innerText ?? null, markHidden: mark?.getAttribute('aria-hidden') ?? null }; });
        assert.equal(loading.role, 'status');
        assert.equal(loading.ariaLive, 'polite');
        assert.equal(loading.ariaBusy, 'true');
        assert.match(loading.text, /正在/);
        assert.equal(loading.label, TEST_LABEL);
        assert.equal(loading.markHidden, 'true');
        releaseContent();
        await navigation;
        await waitPhase(page, 'start');
        const startSemantics = await page.evaluate(() => {
          const root = document.querySelector('[data-ui-root][data-screen="start"]');
          const list = root?.querySelector('.stage1-entries');
          const label = root?.querySelector('[data-test-label]');
          return {
            h1: root?.querySelector('h1')?.innerText ?? null,
            listTag: list?.tagName, listLabel: list?.getAttribute('aria-label'), listItems: list?.querySelectorAll('li').length,
            label: label?.innerText ?? null, labelTag: label?.tagName, labelAriaLive: label?.getAttribute('aria-live') ?? null, labelVisible: label ? label.getBoundingClientRect().width > 0 : false,
            entries: [...(root?.querySelectorAll('.stage1-entries button') ?? [])].map((button) => ({ action: button.getAttribute('data-action'), tag: button.tagName, type: button.getAttribute('type'), disabled: button.disabled, ariaLabel: button.getAttribute('aria-label'), name: (button.innerText || '').replace(/\s+/g, ' ').trim() })),
          };
        });
        assert.equal(startSemantics.h1, '大观园');
        assert.equal(startSemantics.listTag, 'UL');
        assert.equal(startSemantics.listLabel, '功能入口');
        assert.equal(startSemantics.listItems, 3);
        assert.equal(startSemantics.label, TEST_LABEL);
        assert.equal(startSemantics.labelVisible, true);
        assert.deepEqual(startSemantics.entries.map((entry) => entry.action), ['start-roam', 'start-rpg', 'start-animation']);
        assert.deepEqual(startSemantics.entries.map((entry) => entry.disabled), [false, true, true]);
        assert.ok(startSemantics.entries.every((entry) => entry.tag === 'BUTTON' && entry.type === 'button'), 'entries must be real buttons');
        assert.deepEqual(startSemantics.entries.map((entry) => entry.ariaLabel), [null, 'RPG', '动画']);
        return { loading, startSemantics };
      });
      await step('main HUD semantics: named pause button, labelled road list, live focus layer and visible test label', async () => {
        await page.keyboard.press('Enter');
        await waitRoam(page, MAIN);
        await waitFrames(page, 2);
        const mainSemantics = await page.evaluate(() => {
          const pause = document.querySelector('[data-action="open-pause"]');
          const list = document.querySelector('.stage1-roadlist');
          const labelledBy = list?.getAttribute('aria-labelledby');
          const layer = document.querySelector('[data-focus-layer]');
          const label = document.querySelector('[data-test-label]');
          return {
            pauseName: (pause?.innerText || '').trim(), pauseAriaLabel: pause?.getAttribute('aria-label'),
            roadListTag: list?.tagName, roadListLabel: labelledBy ? document.getElementById(labelledBy)?.innerText ?? null : null,
            roadButtons: [...document.querySelectorAll('[data-road-id]')].map((node) => ({ tag: node.tagName, id: node.getAttribute('data-road-id'), ariaLabel: node.getAttribute('aria-label'), label: (node.innerText || '').replace(/\s+/g, ' ').trim() })),
            focusLayerLive: layer?.getAttribute('aria-live') ?? null,
            label: label?.innerText ?? null, labelVisible: label ? label.getBoundingClientRect().width > 0 : false, labelAriaLive: label?.getAttribute('aria-live') ?? null,
            h1: document.querySelector('.stage1-hud__title')?.innerText ?? null,
          };
        });
        assert.equal(mainSemantics.pauseName, '暂停');
        assert.equal(mainSemantics.pauseAriaLabel, '打开暂停菜单');
        assert.equal(mainSemantics.roadListTag, 'SECTION');
        assert.equal(mainSemantics.roadListLabel, '路线列表');
        assert.equal(mainSemantics.roadButtons.length, 3);
        assert.ok(mainSemantics.roadButtons.every((entry) => entry.tag === 'BUTTON' && entry.ariaLabel && entry.ariaLabel.startsWith('经路线列表前往')));
        assert.equal(mainSemantics.focusLayerLive, 'polite');
        assert.equal(mainSemantics.label, TEST_LABEL);
        assert.equal(mainSemantics.labelVisible, true);
        assert.match(mainSemantics.h1 ?? '', /大观园主场景/);
        return mainSemantics;
      });
      await step('dialogue prompt, dialog role/labelling, counter and settings/pause labels are semantic; no countdown exists', async () => {
        const arrived = await page.evaluate(() => window.__gvgStage1.travel('scene-blockout-xiaoxiang', 'anchor-blockout-xiaoxiang-entry'));
        assert.equal(arrived, true);
        await waitRoam(page, XIAOXIANG);
        await page.waitForFunction(() => window.__gvgStage1.getState().focusId === 'interaction-blockout-xiaoxiang-daiyu-talk', null, { timeout: 5000, polling: 25 });
        const prompt = page.locator('[data-action="activate-interaction"]');
        await prompt.waitFor({ state: 'visible', timeout: 3000 });
        const promptSemantics = await page.evaluate(() => {
          const node = document.querySelector('[data-action="activate-interaction"]');
          const layer = node?.closest('[data-focus-layer]');
          return { tag: node?.tagName, type: node?.getAttribute('type'), interactionId: node?.getAttribute('data-interaction-id'), text: (node?.innerText || '').replace(/\s+/g, ' ').trim(), parentLive: layer?.getAttribute('aria-live') ?? null };
        });
        assert.equal(promptSemantics.tag, 'BUTTON');
        assert.equal(promptSemantics.type, 'button');
        assert.equal(promptSemantics.parentLive, 'polite');
        assert.ok(promptSemantics.text.includes('林黛玉') && promptSemantics.text.includes('交谈'));
        await prompt.focus();
        await page.keyboard.press('Enter');
        await page.locator('[data-modal="dialogue"]').waitFor({ state: 'visible', timeout: 3000 });
        const dialogueSemantics = await page.evaluate(() => {
          const modal = document.querySelector('[data-modal="dialogue"]');
          const labelledBy = modal?.getAttribute('aria-labelledby');
          const counter = modal?.querySelector('.stage1-dialogue__counter');
          return { role: modal?.getAttribute('role'), ariaModal: modal?.getAttribute('aria-modal'), labelledBy, labelText: labelledBy ? document.getElementById(labelledBy)?.innerText ?? null : null, labelTag: labelledBy ? document.getElementById(labelledBy)?.tagName ?? null : null, counterLabel: counter?.getAttribute('aria-label') ?? null, counterText: (counter?.innerText || '').trim(), buttons: [...(modal?.querySelectorAll('button') ?? [])].map((node) => (node.innerText || '').replace(/\s+/g, ' ').trim()), timerElements: modal?.querySelectorAll('[role="timer"], time, [data-countdown]').length ?? -1, hasCountdownWord: /倒计时|countdown|剩余\s*\d+\s*秒/i.test(modal?.innerText || '') };
        });
        assert.equal(dialogueSemantics.role, 'dialog');
        assert.equal(dialogueSemantics.ariaModal, 'true');
        assert.equal(dialogueSemantics.labelText, '林黛玉');
        assert.equal(dialogueSemantics.labelTag, 'H2');
        assert.match(dialogueSemantics.counterLabel ?? '', /第 1 句，共 3 句/);
        assert.equal(dialogueSemantics.timerElements, 0);
        assert.equal(dialogueSemantics.hasCountdownWord, false);
        assert.deepEqual(dialogueSemantics.buttons, ['关闭对话', '下一句']);
        await page.keyboard.press('Escape');
        await page.locator('[data-modal]').waitFor({ state: 'detached', timeout: 3000 });
        // Return to main and check pause/settings labels through real DOM nodes.
        assert.equal(await page.evaluate(() => window.__gvgStage1.travel('scene-blockout-main', 'anchor-main-spawn')), true);
        await waitRoam(page, MAIN);
        await page.locator('[data-action="open-pause"]').click();
        await page.locator('[data-modal="pause"]').waitFor({ state: 'visible', timeout: 3000 });
        // Only the top modal is rendered, so pause semantics are read before opening settings.
        const pauseSemantics = await page.evaluate(() => {
          const pause = document.querySelector('[data-modal="pause"]');
          const id = pause?.getAttribute('aria-labelledby');
          return { role: pause?.getAttribute('role'), ariaModal: pause?.getAttribute('aria-modal'), label: id ? document.getElementById(id)?.innerText ?? null : null, buttons: [...(pause?.querySelectorAll('button') ?? [])].map((node) => (node.innerText || '').replace(/\s+/g, ' ').trim()) };
        });
        assert.equal(pauseSemantics.role, 'dialog');
        assert.equal(pauseSemantics.ariaModal, 'true');
        assert.equal(pauseSemantics.label, '暂停');
        assert.deepEqual(pauseSemantics.buttons, ['继续', '帮助', '设置', '结束本次游历']);
        await page.locator('[data-action="open-settings"]').click();
        await page.locator('[data-modal="settings"]').waitFor({ state: 'visible', timeout: 3000 });
        const settingsSemantics = await page.evaluate(() => {
          const settings = document.querySelector('[data-modal="settings"]');
          const slider = document.querySelector('[data-setting="mouseSensitivity"]');
          const label = document.querySelector('label[for="stage1-sensitivity"]');
          const ids = (slider?.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
          const heading = (node) => { const id = node?.getAttribute('aria-labelledby'); return id ? document.getElementById(id)?.innerText ?? null : null; };
          return { settingsRole: settings?.getAttribute('role'), settingsModal: settings?.getAttribute('aria-modal'), settingsLabel: heading(settings), sliderId: slider?.id, sliderLabelFor: label?.getAttribute('for'), sliderLabel: (label?.innerText || '').trim(), sliderAriaValueText: slider?.getAttribute('aria-valuetext'), sliderDescribedBy: ids, sliderDescribedByTexts: ids.map((id) => (document.getElementById(id)?.innerText || '').trim()), sliderMin: slider?.getAttribute('min'), sliderMax: slider?.getAttribute('max'), sliderStep: slider?.getAttribute('step'), sliderValue: slider?.value };
        });
        assert.equal(settingsSemantics.settingsRole, 'dialog');
        assert.equal(settingsSemantics.settingsModal, 'true');
        assert.equal(settingsSemantics.settingsLabel, '设置');
        assert.equal(settingsSemantics.sliderLabelFor, 'stage1-sensitivity');
        assert.equal(settingsSemantics.sliderLabel, '鼠标灵敏度');
        assert.match(settingsSemantics.sliderAriaValueText ?? '', /1\.00\s*倍/);
        assert.ok(settingsSemantics.sliderDescribedBy.includes('stage1-sensitivity-help'));
        assert.deepEqual([settingsSemantics.sliderMin, settingsSemantics.sliderMax, settingsSemantics.sliderStep, settingsSemantics.sliderValue], ['0.25', '2.5', '0.05', '1']);
        await page.keyboard.press('Escape');
        await page.locator('[data-modal="settings"]').waitFor({ state: 'detached', timeout: 3000 });
        await page.keyboard.press('Escape');
        await page.locator('[data-modal]').waitFor({ state: 'detached', timeout: 3000 });
        const state = await getState(page);
        assert.equal(state.context, 'world');
        diag.assertClean('semantics');
        evidence.diagnostics = { pageErrors: diag.pageErrors.length, consoleErrors: diag.consoleErrors.length, failedRequests: diag.failedRequests.length };
        return { promptSemantics, dialogueSemantics, pauseSemantics, settingsSemantics };
      });
    }, { failureBase: failBase('semantics') });

    // ------------------------------------------------------------------
    // 7. Reduced motion: loading mark, start button, modal and HUD transitions.
    // ------------------------------------------------------------------
    await runScenario(suite, 'reduced-motion', async ({ step, state: run, evidence }) => {
      const reduced = await openPage(browser, { reducedMotion: 'reduce' });
      run.track(reduced.context);
      run.page = reduced.page;
      let releaseReduced;
      const gateReduced = new Promise((resolve) => { releaseReduced = resolve; });
      await reduced.page.route('**/content/dev-sandbox/world.json', async (route) => { await gateReduced; await route.continue(); });
      await step('prefers-reduced-motion: reduce disables the loading mark animation and start/live transitions', async () => {
        assert.equal(await reduced.page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
        const navigation = reduced.page.goto(URL, { waitUntil: 'domcontentloaded' });
        await reduced.page.locator('[data-ui-root][data-screen="loading"]').waitFor({ state: 'visible', timeout: 5000 });
        const loadingStyle = await reduced.page.evaluate(() => { const mark = document.querySelector('.stage1-loading__mark'); const cs = getComputedStyle(mark); return { animationName: cs.animationName, animationDuration: cs.animationDuration, transitionDuration: cs.transitionDuration, transitionProperty: cs.transitionProperty }; });
        assert.equal(loadingStyle.animationName, 'none', 'reduced motion must remove the loading mark animation: ' + JSON.stringify(loadingStyle));
        releaseReduced();
        await navigation;
        await waitPhase(reduced.page, 'start');
        const startStyle = await reduced.page.evaluate(() => { const entry = document.querySelector('.stage1-entry'); const cs = getComputedStyle(entry); return { transitionDuration: cs.transitionDuration, transitionProperty: cs.transitionProperty, animationName: cs.animationName }; });
        assert.deepEqual(startStyle.transitionDuration.split(',').map((value) => value.trim()), Array(startStyle.transitionDuration.split(',').length).fill('0s'), 'reduced motion must zero Start entry transitions: ' + startStyle.transitionDuration);
        return { loadingStyle, startStyle };
      });
      await step('prefers-reduced-motion: reduce zeroes the modal entry animation and HUD transition durations', async () => {
        await reduced.page.keyboard.press('Enter');
        await waitRoam(reduced.page, MAIN);
        await waitFrames(reduced.page, 2);
        await reduced.page.keyboard.press('Tab');
        const pauseFocus = await focusInfo(reduced.page);
        assert.equal(pauseFocus?.action, 'open-pause');
        await reduced.page.keyboard.press('Enter');
        await reduced.page.locator('[data-modal="pause"]').waitFor({ state: 'visible', timeout: 3000 });
        const reducedStyle = await reduced.page.evaluate(() => { const modal = document.querySelector('[data-modal="pause"]'); const panel = document.querySelector('[data-modal="pause"] .stage1-modal__panel'); const resume = document.querySelector('[data-action="resume"]'); const collect = (node) => { const cs = getComputedStyle(node); return { animationName: cs.animationName, animationDuration: cs.animationDuration, transitionDuration: cs.transitionDuration, transitionProperty: cs.transitionProperty }; }; return { modal: collect(modal), panel: collect(panel), resumeButton: collect(resume) }; });
        assert.equal(reducedStyle.modal.animationName, 'none', 'modal entry animation must be disabled: ' + JSON.stringify(reducedStyle.modal));
        for (const key of ['modal', 'panel', 'resumeButton']) {
          const durations = reducedStyle[key].transitionDuration.split(',').map((value) => value.trim());
          assert.deepEqual(durations, Array(durations.length).fill('0s'), 'transition duration must be 0s for ' + key + ': ' + reducedStyle[key].transitionDuration);
        }
        diagClean(reduced.diag, 'reduced motion');
        evidence.diagnostics = { pageErrors: reduced.diag.pageErrors.length, consoleErrors: reduced.diag.consoleErrors.length, failedRequests: reduced.diag.failedRequests.length };
        return { reducedStyle };
      });
      const normal = await openPage(browser);
      run.track(normal.context);
      run.page = normal.page;
      let releaseNormal;
      const gateNormal = new Promise((resolve) => { releaseNormal = resolve; });
      await normal.page.route('**/content/dev-sandbox/world.json', async (route) => { await gateNormal; await route.continue(); });
      await step('control: without the preference the loading mark animation is active (assertion is not vacuous)', async () => {
        assert.equal(await normal.page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), false);
        const navigation = normal.page.goto(URL, { waitUntil: 'domcontentloaded' });
        await normal.page.locator('[data-ui-root][data-screen="loading"]').waitFor({ state: 'visible', timeout: 5000 });
        const controlStyle = await normal.page.evaluate(() => { const cs = getComputedStyle(document.querySelector('.stage1-loading__mark')); return { animationName: cs.animationName, animationDuration: cs.animationDuration }; });
        assert.notEqual(controlStyle.animationName, 'none', 'the default (no-preference) loading mark should animate');
        releaseNormal();
        await navigation;
        await waitPhase(normal.page, 'start');
        diagClean(normal.diag, 'reduced motion control');
        return { controlStyle };
      });
    }, { failureBase: failBase('reduced-motion') });

    // ------------------------------------------------------------------
    // 8-10. Layout checks at three desktop viewports across seven states.
    // ------------------------------------------------------------------
    for (const viewport of VIEWPORTS) {
      await runScenario(suite, 'layout-' + viewport.label, async ({ step, state: run, evidence }) => {
        const { context, page, diag } = await openPage(browser, { viewport: { width: viewport.width, height: viewport.height } });
        run.track(context);
        run.page = page;
        evidence.viewport = viewport;
        const measure = async (stateName, selectors) => {
          return page.evaluate(({ stateName: name, selectors: list }) => {
            const documentElement = document.documentElement;
            const body = document.body;
            const boxes = [];
            const internalScroll = [];
            for (const selector of list) {
              for (const element of [...document.querySelectorAll(selector)]) {
                const rect = element.getBoundingClientRect();
                if (rect.width <= 0 || rect.height <= 0) continue;
                const style = getComputedStyle(element);
                boxes.push({ selector, x: Math.round(rect.x * 10) / 10, y: Math.round(rect.y * 10) / 10, width: Math.round(rect.width * 10) / 10, height: Math.round(rect.height * 10) / 10, right: Math.round(rect.right * 10) / 10, bottom: Math.round(rect.bottom * 10) / 10, withinViewport: rect.left >= -1 && rect.top >= -1 && rect.right <= window.innerWidth + 1 && rect.bottom <= window.innerHeight + 1 });
                if (element.scrollHeight > element.clientHeight + 1 || element.scrollWidth > element.clientWidth + 1) {
                  internalScroll.push({ selector, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight, scrollWidth: element.scrollWidth, clientWidth: element.clientWidth, overflowY: style.overflowY, overflowX: style.overflowX });
                }
              }
            }
            return { state: name, innerWidth: window.innerWidth, innerHeight: window.innerHeight, scrollWidth: documentElement.scrollWidth, scrollHeight: documentElement.scrollHeight, bodyScrollWidth: body.scrollWidth, bodyScrollHeight: body.scrollHeight, boxes, internalScroll };
          }, { stateName, selectors });
        };
        const assertState = (stateLabel, measurement, allowedInternalScrollSelector) => {
          assert.ok(measurement.innerWidth === viewport.width && measurement.innerHeight === viewport.height, stateLabel + ': viewport should be ' + viewport.label + ', got ' + measurement.innerWidth + 'x' + measurement.innerHeight);
          assert.ok(measurement.scrollWidth <= measurement.innerWidth + 1, stateLabel + ': documentElement scrollWidth ' + measurement.scrollWidth + ' exceeds innerWidth ' + measurement.innerWidth);
          assert.ok(measurement.bodyScrollWidth <= measurement.innerWidth + 1, stateLabel + ': body scrollWidth ' + measurement.bodyScrollWidth + ' exceeds innerWidth ' + measurement.innerWidth);
          assert.ok(measurement.boxes.length > 0, stateLabel + ': expected at least one measured key panel');
          const outOfViewport = measurement.boxes.filter((box) => !box.withinViewport);
          assert.deepEqual(outOfViewport, [], stateLabel + ': key panels outside viewport: ' + JSON.stringify(outOfViewport));
          const disallowed = measurement.internalScroll.filter((entry) => entry.selector !== allowedInternalScrollSelector || !['auto', 'scroll'].includes(entry.overflowY));
          assert.deepEqual(disallowed, [], stateLabel + ': unexpected internal scroll: ' + JSON.stringify(disallowed));
          return { state: stateLabel, inner: [measurement.innerWidth, measurement.innerHeight], scrollWidth: measurement.scrollWidth, scrollHeight: measurement.scrollHeight, boxes: measurement.boxes, internalScroll: measurement.internalScroll, internalScrollNote: measurement.internalScroll.length > 0 ? 'modal panel internal scroll allowed and recorded' : 'none needed' };
        };
        await step('start: layout bounds and no horizontal overflow', async () => {
          await gotoStart(page, URL);
          const measurement = await measure('start', ['.stage1-start', '.stage1-start__title', '.stage1-entries', '.stage1-entry', '[data-test-label]']);
          return assertState('start', measurement, null);
        });
        await step('main with HUD and road list: layout bounds and no horizontal overflow', async () => {
          await page.keyboard.press('Enter');
          await waitRoam(page, MAIN);
          await waitFrames(page, 2);
          const measurement = await measure('main', ['[data-hud-wrapper]', '.stage1-hud__top', '.stage1-hud__pause', '.stage1-roadlist', '.stage1-roadlist__button', '[data-test-label]']);
          return assertState('main', measurement, null);
        });
        await step('pause modal: panel and buttons within viewport', async () => {
          await page.locator('[data-action="open-pause"]').click();
          await page.locator('[data-modal="pause"]').waitFor({ state: 'visible', timeout: 3000 });
          const measurement = await measure('pause', ['[data-modal="pause"]', '[data-modal="pause"] .stage1-modal__panel', '[data-modal="pause"] .stage1-modal__menu', '[data-modal="pause"] button']);
          return assertState('pause', measurement, '[data-modal="pause"] .stage1-modal__panel');
        });
        await step('settings and help modals: panels, fields and guide rows within viewport', async () => {
          await page.locator('[data-action="open-settings"]').click();
          await page.locator('[data-modal="settings"]').waitFor({ state: 'visible', timeout: 3000 });
          const settings = assertState('settings', await measure('settings', ['[data-modal="settings"]', '[data-modal="settings"] .stage1-modal__panel', '[data-modal="settings"] .stage1-field', '[data-setting="mouseSensitivity"]', '[data-modal="settings"] button']), '[data-modal="settings"] .stage1-modal__panel');
          await page.keyboard.press('Escape');
          await page.locator('[data-modal="settings"]').waitFor({ state: 'detached', timeout: 3000 });
          await page.locator('[data-action="open-help"]').click();
          await page.locator('[data-modal="help"]').waitFor({ state: 'visible', timeout: 3000 });
          const help = assertState('help', await measure('help', ['[data-modal="help"]', '[data-modal="help"] .stage1-modal__panel', '[data-modal="help"] .stage1-guide', '[data-modal="help"] button']), '[data-modal="help"] .stage1-modal__panel');
          await page.keyboard.press('Escape');
          await page.locator('[data-modal="help"]').waitFor({ state: 'detached', timeout: 3000 });
          await page.keyboard.press('Escape');
          await page.locator('[data-modal]').waitFor({ state: 'detached', timeout: 3000 });
          return { settings, help };
        });
        await step('dialogue modal: panel, line and footer within viewport', async () => {
          await page.locator('[data-road-id="roadlist-xiaoxiang"]').click();
          await waitRoam(page, XIAOXIANG);
          await page.locator('[data-action="activate-interaction"]').waitFor({ state: 'visible', timeout: 4000 });
          await page.locator('[data-action="activate-interaction"]').click();
          await page.locator('[data-modal="dialogue"]').waitFor({ state: 'visible', timeout: 3000 });
          const measurement = await measure('dialogue', ['[data-modal="dialogue"]', '[data-modal="dialogue"] .stage1-modal__panel', '[data-modal="dialogue"] .stage1-dialogue__line', '[data-modal="dialogue"] .stage1-dialogue__footer', '[data-modal="dialogue"] button']);
          const result = assertState('dialogue', measurement, '[data-modal="dialogue"] .stage1-modal__panel');
          await page.keyboard.press('Escape');
          await page.locator('[data-modal]').waitFor({ state: 'detached', timeout: 3000 });
          return result;
        });
        await step('info modal: panel, body text and close button within viewport; no console or page errors', async () => {
          assert.equal(await page.evaluate(() => window.__gvgStage1.travel('scene-blockout-main', 'anchor-main-spawn')), true);
          await waitRoam(page, MAIN);
          await page.locator('[data-road-id="roadlist-jiamu"]').click();
          await waitRoam(page, JIAMU);
          await page.locator('[data-action="activate-interaction"]').waitFor({ state: 'visible', timeout: 4000 });
          await page.locator('[data-action="activate-interaction"]').click();
          await page.locator('[data-modal="info"]').waitFor({ state: 'visible', timeout: 3000 });
          const measurement = await measure('info', ['[data-modal="info"]', '[data-modal="info"] .stage1-modal__panel', '[data-modal="info"] .stage1-modal__body', '[data-modal="info"] button']);
          const result = assertState('info', measurement, '[data-modal="info"] .stage1-modal__panel');
          await page.keyboard.press('Escape');
          await page.locator('[data-modal]').waitFor({ state: 'detached', timeout: 3000 });
          diag.assertClean('layout ' + viewport.label);
          evidence.diagnostics = { pageErrors: diag.pageErrors.length, consoleErrors: diag.consoleErrors.length, failedRequests: diag.failedRequests.length };
          return result;
        });
      }, { failureBase: 'stage1-accessibility-' + CHANNEL + '-layout-' + viewport.label });
    }
  } catch (error) {
    hardFailure = error;
    process.stderr.write('\nAccessibility harness error: ' + (error?.stack ?? error) + '\n');
  } finally {
    await browser.close().catch(() => undefined);
    await server.close().catch(() => undefined);
  }
  const summary = suiteSummary(suite);
  suite.passed = summary.passed && hardFailure === null;
  suite.completedAt = new Date().toISOString();
  suite.summary = summary;
  suite.hardFailure = hardFailure ? String(hardFailure?.stack ?? hardFailure) : null;
  suite.layout = {};
  for (const scenario of suite.scenarios) {
    if (!scenario.name.startsWith('layout-')) continue;
    suite.layout[scenario.name.slice('layout-'.length)] = { status: scenario.status, steps: scenario.steps.map((entry) => ({ name: entry.name, status: entry.status, evidence: entry.evidence })) };
  }
  const reportPath = writeReport('stage1-accessibility-' + CHANNEL + '.json', suite);
  printFailureDetails(suite);
  if (suite.passed) {
    process.stdout.write('\nPASS stage1-accessibility ' + CHANNEL + ' ' + launched.version + ': ' + summary.scenarios.passed + ' scenarios, ' + summary.steps.passed + ' steps.\n');
  } else {
    process.stderr.write('\nFAIL stage1-accessibility ' + CHANNEL + ': ' + JSON.stringify(summary.failedScenarios) + '\n');
    process.exitCode = 1;
  }
  if (hardFailure) process.exitCode = 1;
  process.stdout.write('Report: ' + reportPath + '\n');
}

function diagClean(diag, context) {
  diag.assertClean(context);
}

main().catch((error) => {
  process.stderr.write('\nFatal accessibility harness error: ' + (error?.stack ?? error) + '\n');
  process.exitCode = 1;
});
