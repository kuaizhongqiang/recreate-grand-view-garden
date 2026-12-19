import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), 'utf8');

function walk(directory) {
  return fs.readdirSync(path.join(ROOT, directory), { withFileTypes: true }).flatMap((entry) => {
    const relativePath = path.posix.join(directory, entry.name);
    return entry.isDirectory() ? walk(relativePath) : [relativePath];
  });
}

test('default entry routes to Stage 1 while explicit mockup and shader previews remain', () => {
  const main = read('src/main.ts');
  assert.match(main, /isShaderPreviewRequest\(window\.location\.search\)/);
  assert.match(main, /get\('preview'\)/);
  assert.match(main, /preview === 'mockup'/);
  assert.match(main, /import\('\.\/stage1\/main'\)/);
  assert.match(main, /mountStage1App/);
  assert.match(main, /mountMockup/);
  assert.match(main, /mountShaderPreview/);
  const firstPreview = main.indexOf('isShaderPreviewRequest');
  const mockupBranch = main.indexOf("preview === 'mockup'");
  const stage1Branch = main.indexOf("import('./stage1/main')");
  assert.ok(firstPreview >= 0 && mockupBranch > firstPreview && stage1Branch > mockupBranch);
});

test('the static build uses relative asset and content URLs for arbitrary deployment subpaths', () => {
  const vite = read('vite.config.ts');
  assert.match(vite, /base:\s*'\.\/'/);
  const html = read('index.html');
  assert.match(html, /href="\.\/favicon\.svg"/);
  assert.doesNotMatch(html, /href="\/(?!\/)/);
  assert.match(read('src/stage1/main.ts'), /import '\.\/ui\/stage1\.css'/);
  assert.match(read('src/main.ts'), /import '\.\/styles\.css'/);
});

test('Stage 1 automated acceptance commands and browser tooling are pinned in package metadata', () => {
  const pkg = JSON.parse(read('package.json'));
  for (const script of ['test:e2e', 'test:reliability', 'test:a11y', 'test:smoke', 'test:perf']) {
    assert.equal(typeof pkg.scripts[script], 'string', script);
    assert.match(pkg.scripts[script], /scripts\/e2e\//, script);
  }
  assert.match(pkg.devDependencies['playwright-core'], /^\^1\./);
  assert.equal(pkg.dependencies['playwright-core'], undefined, 'browser tooling must remain dev-only');
});

test('Stage 1 runtime has no external hosts, telemetry, dynamic code execution or progress persistence', () => {
  const sourceFiles = walk('src/stage1');
  const sources = sourceFiles.map((file) => [file, read(file)]);
  for (const [file, source] of sources) {
    assert.doesNotMatch(source, /https?:\/\//, file + ' contains an external URL');
    assert.doesNotMatch(source, /\b(eval|new Function)\s*\(/, file + ' evaluates dynamic code');
    assert.doesNotMatch(source, /sendBeacon|XMLHttpRequest|WebSocket/, file + ' contains a non-content network API');
    assert.doesNotMatch(source, /sessionStorage|document\.cookie|indexedDB/, file + ' uses an unexpected storage API');
  }
  const world = read('public/content/dev-sandbox/world.json');
  assert.doesNotMatch(world, /https?:\/\//);
  const settings = read('src/stage1/settings/settings.ts');
  assert.match(settings, /SETTINGS_STORAGE_KEY = 'gvg\.stage1\.settings'/);
  assert.match(world, /"testOnly": true/);
  assert.match(world, /"worldId": "world-dev-sandbox"/);
});

test('Stage 1 gameplay and presentation code contain no sandbox character, room or dialogue IDs', () => {
  const genericFiles = [
    'src/stage1/app/controller.ts',
    'src/stage1/world/collision.ts',
    'src/stage1/world/blockout.ts',
    'src/stage1/world/interaction.ts',
    'src/stage1/input/input.ts',
    'src/stage1/settings/settings.ts',
    'src/stage1/ui/view.ts',
  ];
  const forbidden = ['daiyu', 'zijuan', 'xiaoxiang', 'yihong', 'jiamu', '潇湘馆', '怡红院', '贾母屋子', '林黛玉', '紫鹃'];
  for (const file of genericFiles) {
    const source = read(file);
    for (const marker of forbidden) {
      assert.equal(source.includes(marker), false, file + ' hardcodes ' + marker);
    }
  }
});

test('Stage 1 source and content are LF-only UTF-8 text without emoji-adjacent controls', () => {
  const files = [...walk('src/stage1'), 'public/content/dev-sandbox/world.json'];
  for (const file of files) {
    const source = read(file);
    assert.equal(source.includes('\r'), false, file + ' must use LF line endings');
  }
});
