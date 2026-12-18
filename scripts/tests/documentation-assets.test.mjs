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
  assert.equal(manifest.assets.length, 2);
  assert.equal(new Set(manifest.assets.map((asset) => asset.id)).size, 2);

  const readmeImages = imageTargets(read('README.md'));
  const chineseImages = imageTargets(read('README.zh.md'));
  assert.deepEqual(chineseImages, readmeImages);
  assert.equal(readmeImages.length, 2);

  for (const asset of manifest.assets) {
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
});
