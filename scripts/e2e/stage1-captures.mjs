import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchInstalledBrowser } from './browser.mjs';
import { startStaticServer } from './static-server.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'docs', 'assets', 'stage1');
const MANIFEST_PATH = path.join(ROOT, 'docs', 'assets', 'manifest.json');
const channel = process.argv.find((value) => value.startsWith('--browser='))?.split('=')[1] ?? 'chrome';

async function main() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('Run npm run build before capturing documentation evidence.');
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startStaticServer(DIST);
  const launched = await launchInstalledBrowser(channel);
  const context = await launched.browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push('console: ' + message.text());
  });
  const state = () => page.evaluate(() => window.__gvgStage1.getState());
  const waitPhase = (phase) => page.waitForFunction((wanted) => window.__gvgStage1?.getState().phase === wanted, phase, { timeout: 15000 });
  const waitScene = (sceneId) =>
    page.waitForFunction(
      (wanted) => {
        const value = window.__gvgStage1?.getState();
        return value?.phase === 'roaming' && value.sceneId === wanted;
      },
      sceneId,
      { timeout: 15000 },
    );
  const waitFocus = (id) => page.waitForFunction((wanted) => window.__gvgStage1.getState().focusId === wanted, id, { timeout: 6000 });
  const entries = [];
  const capture = async (id, file, role, stateLabel) => {
    await page.waitForTimeout(180);
    const buffer = await page.screenshot({ type: 'png' });
    const target = path.join(OUT, file);
    fs.writeFileSync(target, buffer);
    entries.push({
      id,
      file: 'stage1/' + file,
      category: 'stage1-verification',
      role,
      route: '/?e2e=1',
      theme: 'dark',
      viewport: '1920x1080',
      state: stateLabel,
      width: 1920,
      height: 1080,
      bytes: buffer.length,
      sha256: createHash('sha256').update(buffer).digest('hex'),
      source: 'Captured from the repository production build (dist) served from localhost by scripts/e2e/static-server.mjs.',
      capture: 'Playwright Core with installed Chrome, hardware WebGL2 via ANGLE D3D11, 1920x1080, deviceScaleFactor 1; PNG saved without retouching.',
      author: 'Grand View Garden contributors',
      license: 'MIT',
    });
    process.stdout.write('captured ' + file + ' (' + buffer.length + ' bytes)\n');
  };

  await page.goto(server.url + '?e2e=1', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-screen="start"]').waitFor({ state: 'visible', timeout: 12000 });
  await capture('stage1-start', 'start.png', 'Stage 1 loading completion and Start page with the functional-verification label, enabled roam entry, and unavailable RPG/animation entries', 'Start page');

  await page.locator('[data-action="start-roam"]').click();
  await waitPhase('roaming');
  await capture('stage1-main-hud', 'main-hud.png', 'Main functional verification scene with the persistent HUD label, pause control, and three-data-driven road list entries', 'Main scene roaming');

  await page.locator('[data-road-id="roadlist-xiaoxiang"]').click();
  await waitScene('scene-blockout-xiaoxiang');
  await waitFocus('interaction-blockout-xiaoxiang-daiyu-talk');
  await page.locator('[data-action="activate-interaction"]').click();
  await page.locator('[data-modal="dialogue"]').waitFor({ state: 'visible' });
  await capture('stage1-xiaoxiang-dialogue', 'xiaoxiang-dialogue.png', 'Xiaoxiang placement scene with the Lin Daiyu placeholder dialogue, speaker name, line counter and explicit placeholder label', 'Dialogue open');

  await page.keyboard.press('Escape');
  await page.locator('[data-modal]').waitFor({ state: 'detached' });
  await page.evaluate(() => window.__gvgStage1.travel('scene-blockout-main', 'anchor-main-spawn'));
  await waitScene('scene-blockout-main');
  await page.locator('[data-road-id="roadlist-jiamu"]').click();
  await waitScene('scene-blockout-jiamu');
  await waitFocus('interaction-blockout-jiamu-vase-inspect');
  await page.locator('[data-action="activate-interaction"]').click();
  await page.locator('[data-modal="info"]').waitFor({ state: 'visible' });
  await capture('stage1-jiamu-info', 'jiamu-info.png', 'Jiamu room placeholder prop inspection panel populated from InfoDefinition data', 'Info panel open');

  await page.keyboard.press('Escape');
  await page.locator('[data-modal]').waitFor({ state: 'detached' });
  await page.evaluate(() => window.__gvgStage1.travel('scene-blockout-main', 'anchor-main-spawn'));
  await waitScene('scene-blockout-main');
  await page.locator('[data-action="open-pause"]').click();
  await page.locator('[data-action="open-help"]').click();
  await page.locator('[data-modal="help"]').waitFor({ state: 'visible' });
  await capture('stage1-pause-help', 'pause-help.png', 'Help panel inside pause listing the actual keyboard and mouse mappings from the input layer', 'Help open');

  await page.keyboard.press('Escape');
  await page.locator('[data-modal="pause"]').waitFor({ state: 'visible' });
  await page.locator('[data-action="open-settings"]').click();
  await page.locator('[data-modal="settings"]').waitFor({ state: 'visible' });
  await capture('stage1-pause-settings', 'pause-settings.png', 'Settings panel with mouse sensitivity range, current value, reset and return controls', 'Settings open');

  if (errors.length > 0) throw new Error('Browser errors during capture: ' + errors.join('; '));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  manifest.assets = [
    ...manifest.assets.filter((asset) => asset.category !== 'stage1-verification'),
    ...entries,
  ];
  manifest.stage1Capture = {
    capturedOn: new Date().toISOString().slice(0, 10),
    browser: 'Chrome ' + launched.version,
    renderer: (await page.evaluate(() => window.__gvgStage1.getMetrics().rendererBackend)).renderer,
    viewport: '1920x1080',
    note: 'Stage 1 verification-environment captures registered separately from the two retained UI-mockup README captures. They show testOnly placeholder content and are not final art or formal garden scenes.',
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n');
  await launched.browser.close();
  await server.close();
  process.stdout.write('Updated docs/assets/stage1 and docs/assets/manifest.json\n');
}

main().catch((error) => {
  process.stderr.write((error.stack ?? String(error)) + '\n');
  process.exitCode = 1;
});

