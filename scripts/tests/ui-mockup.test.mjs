import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  LAYER_IDS,
  ROUTE_IDS,
  defaultLayers,
  parseRoute,
  routeHref,
} from '../../src/ui/router.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
const tokensCss = read('src/styles/tokens.css');

function themeTokens(theme) {
  const marker = `:root[data-theme="${theme}"] {`;
  const start = tokensCss.indexOf(marker);
  assert.notEqual(start, -1, `missing theme block: ${theme}`);
  const end = tokensCss.indexOf('\n}', start);
  const block = tokensCss.slice(start + marker.length, end);
  return Object.fromEntries(
    [...block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()]),
  );
}

function hexLuminance(hex) {
  const rgb = hex
    .replace('#', '')
    .match(/../g)
    .map((part) => Number.parseInt(part, 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(first, second) {
  const lighter = Math.max(hexLuminance(first), hexLuminance(second));
  const darker = Math.min(hexLuminance(first), hexLuminance(second));
  return (lighter + 0.05) / (darker + 0.05);
}

function walkSource(directory) {
  return fs.readdirSync(path.join(ROOT, directory), { withFileTypes: true }).flatMap((entry) => {
    const relativePath = path.posix.join(directory, entry.name);
    return entry.isDirectory() ? walkSource(relativePath) : [relativePath];
  });
}

test('the four canonical routes accept their named aliases and fall back to start', () => {
  assert.deepEqual(ROUTE_IDS, ['start', 'mainMap', 'insideMap', 'dialogMap']);
  assert.equal(parseRoute('#/start'), 'start');
  assert.equal(parseRoute('#/mainMap'), 'mainMap');
  assert.equal(parseRoute('#/main-map'), 'mainMap');
  assert.equal(parseRoute('/InsideMap'), 'insideMap');
  assert.equal(parseRoute('dialogMap'), 'dialogMap');
  assert.equal(parseRoute('#/dialog-map?from=review'), 'dialogMap');
  assert.equal(parseRoute('#/unknown'), 'start');
  assert.equal(parseRoute(''), 'start');
  assert.equal(routeHref('mainMap'), '#/mainMap');
  assert.throws(() => routeHref('tokens'), /Unknown route/);
});

test('each route starts with its designed layer composition and a fresh object', () => {
  assert.deepEqual(LAYER_IDS, ['tipsPanel', 'personDialog', 'infoFloat', 'functionFloat', 'miniMapFloat']);
  assert.deepEqual(defaultLayers('start'), {
    tipsPanel: false,
    personDialog: false,
    infoFloat: false,
    functionFloat: false,
    miniMapFloat: false,
  });
  assert.deepEqual(defaultLayers('mainMap'), {
    tipsPanel: true,
    personDialog: false,
    infoFloat: true,
    functionFloat: true,
    miniMapFloat: true,
  });
  assert.deepEqual(defaultLayers('insideMap'), {
    tipsPanel: true,
    personDialog: false,
    infoFloat: true,
    functionFloat: true,
    miniMapFloat: true,
  });
  assert.deepEqual(defaultLayers('dialogMap'), {
    tipsPanel: false,
    personDialog: true,
    infoFloat: false,
    functionFloat: true,
    miniMapFloat: true,
  });
  const first = defaultLayers('mainMap');
  first.tipsPanel = false;
  assert.equal(defaultLayers('mainMap').tipsPanel, true);
});

test('the dark and light themes expose the same complete semantic token surface', () => {
  const dark = themeTokens('dark');
  const light = themeTokens('light');
  assert.deepEqual(Object.keys(dark).sort(), Object.keys(light).sort());
  assert.ok(Object.keys(dark).length >= 70);
  for (const pair of [
    ['surface-canvas', 'surface-canvas'],
    ['surface-panel-solid', 'surface-panel-solid'],
    ['text-primary', 'text-primary'],
    ['accent-primary', 'accent-primary'],
    ['accent-cinnabar', 'accent-cinnabar'],
    ['gradient-button', 'gradient-button'],
    ['art-sky-0', 'art-sky-0'],
    ['map-water', 'map-water'],
  ]) {
    assert.notEqual(dark[pair[0]], light[pair[1]], `${pair[0]} should change between themes`);
  }
  assert.ok(contrastRatio(dark['text-primary'], dark['surface-panel-solid']) >= 12);
  assert.ok(contrastRatio(light['text-primary'], light['surface-panel-solid']) >= 12);
  assert.match(dark['gradient-gold-text'], /^linear-gradient\(/);
  assert.match(light['gradient-button'], /^linear-gradient\(/);
});

test('every design token referenced by interface source is defined', () => {
  const sources = [
    'index.html',
    ...walkSource('src').filter((file) => /\.(css|ts|js)$/.test(file)),
  ];
  const missing = [];
  const defined = new Set();
  for (const file of walkSource('src').filter((entry) => entry.endsWith('.css'))) {
    for (const match of read(file).matchAll(/(--[a-z0-9-]+)\s*:/g)) defined.add(match[1]);
  }
  for (const file of sources) {
    const text = read(file);
    const referenced = new Set();
    for (const match of text.matchAll(/var\(\s*(--[a-z0-9-]+)/g)) referenced.add(match[1]);
    for (const match of text.matchAll(/['"](--[a-z0-9-]+)['"]/g)) referenced.add(match[1]);
    for (const match of text.matchAll(/data-token-value="([a-z0-9-]+)"/g)) referenced.add(`--${match[1]}`);
    for (const token of referenced) if (!defined.has(token)) missing.push(`${file}: ${token}`);
  }
  assert.deepEqual(missing, []);
});

test('component styling stays token-driven and does not reintroduce raw colours', () => {
  for (const file of [
    'src/styles/mockup.css',
    'src/shader-preview/preview.css',
    'src/stage1/ui/stage1.css',
    'src/stage1/ui/view.ts',
    'src/ui/app.ts',
    'index.html',
  ]) {
    assert.equal(read(file).match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i), null, file);
  }
});

test('the illustration manifest preserves model, prompts, variants, and checksums', () => {
  const manifest = JSON.parse(read('public/images/ui/manifest.json'));
  assert.equal(manifest.generator.model, 'doubao-seedream-5-5-261028');
  assert.equal(manifest.generator.requestedParameters.size, '2K');
  assert.equal(manifest.generator.requestedParameters.response_format, 'url');
  assert.equal(manifest.generator.requestedParameters.output_format, 'png');
  assert.equal(manifest.generator.requestedParameters.watermark, false);
  assert.equal(manifest.assets.length, 7);
  assert.equal(new Set(manifest.assets.map((asset) => asset.file)).size, 7);
  for (const theme of ['dark', 'light']) {
    for (const kind of ['start', 'garden-map', 'xiaoxiang']) {
      const asset = manifest.assets.find((entry) => entry.file === `${kind}-${theme}.webp`);
      assert.ok(asset, `missing ${kind}-${theme}`);
      assert.equal(asset.theme, theme);
      assert.equal(asset.mode, theme === 'light' ? 'image2image' : 'text2image');
      assert.equal(asset.width, 2200);
      assert.equal(asset.height, 1238);
    }
  }
  for (const asset of manifest.assets) {
    const file = path.join(ROOT, 'public/images/ui', asset.file);
    const bytes = fs.readFileSync(file);
    assert.equal(bytes.length, asset.bytes, asset.file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.file);
    assert.equal(asset.model, 'doubao-seedream-5-5-261028');
    assert.equal(asset.license, 'MIT');
    assert.ok(asset.prompt.length > 120, asset.file);
    if (asset.mode === 'image2image') {
      assert.ok(manifest.assets.some((entry) => entry.id === asset.referenceAsset), asset.file);
    } else {
      assert.equal(asset.referenceAsset, undefined, asset.file);
    }
  }
  const portrait = manifest.assets.find((entry) => entry.id === 'daiyu-portrait');
  assert.ok(portrait);
  assert.equal(portrait.width, 1200);
  assert.equal(portrait.height, 1200);
  assert.equal(portrait.theme, null);
});
