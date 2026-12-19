import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
const manifest = JSON.parse(read('docs/assets/manifest.json'));

function imageTargets(markdown) {
  return [...markdown.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)]
    .map((match) => match[1])
    .filter((target) => target.startsWith('docs/assets/'));
}

test('README documentation captures are real, checksummed files registered in the asset manifest', () => {
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.directory, 'docs/assets');
  assert.equal(manifest.license, 'MIT');
  assert.equal(manifest.author, 'Grand View Garden contributors');
  assert.ok(manifest.capture.includes('Playwright Chromium'));
  const readmeAssets = manifest.assets.filter((asset) => asset.category === undefined || asset.category === 'reference-mockup');
  const stage1Assets = manifest.assets.filter((asset) => asset.category === 'stage1-verification');
  assert.equal(readmeAssets.length, 2);
  assert.equal(stage1Assets.length, 6);
  assert.equal(new Set(manifest.assets.map((asset) => asset.id)).size, manifest.assets.length);

  const readmeImages = imageTargets(read('README.md'));
  const chineseImages = imageTargets(read('README.zh.md'));
  assert.deepEqual(chineseImages, readmeImages);
  assert.equal(readmeImages.length, 2);

  for (const asset of readmeAssets) {
    const file = `docs/assets/${asset.file}`;
    assert.ok(readmeImages.includes(file), `README is missing ${file}`);
    assert.equal(asset.width, 1440, asset.file);
    assert.equal(asset.height, 900, asset.file);
    assert.match(asset.route, /^#\/(?:start|mainMap)$/);
    assert.match(asset.theme, /^(?:dark|light)$/);
    const bytes = fs.readFileSync(path.join(ROOT, file));
    assert.equal(bytes.length, asset.bytes, asset.file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.file);
    assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF', asset.file);
    assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP', asset.file);
  }
  assert.ok(manifest.stage1Capture.capturedOn);
  assert.match(manifest.stage1Capture.browser, /^Chrome /);
  assert.match(manifest.stage1Capture.renderer, /ANGLE/);
  assert.equal(manifest.stage1Capture.viewport, '1920x1080');
  for (const asset of stage1Assets) {
    const file = `docs/assets/${asset.file}`;
    assert.match(asset.file, /^stage1\/[a-z0-9-]+\.png$/);
    assert.equal(asset.width, 1920, asset.file);
    assert.equal(asset.height, 1080, asset.file);
    assert.equal(asset.route, '/?e2e=1', asset.file);
    assert.equal(asset.theme, 'dark', asset.file);
    assert.equal(asset.license, 'MIT', asset.file);
    assert.equal(asset.author, 'Grand View Garden contributors', asset.file);
    assert.match(asset.capture, /Playwright Core/, asset.file);
    assert.match(asset.source, /production build/, asset.file);
    const bytes = fs.readFileSync(path.join(ROOT, file));
    assert.equal(bytes.length, asset.bytes, asset.file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.file);
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', asset.file);
  }
});
