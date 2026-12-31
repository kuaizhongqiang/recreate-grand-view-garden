import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  computePairingRecord,
  isInScopeSource,
  parsePairingRecord,
  recordPairs,
  renderPairingRecord,
  validateBilingualCorpus,
  validateBilingualPair,
} from '../bilingual-docs.mjs';

const ENGLISH = [
  '# Sample Guide',
  '',
  'English | [中文](README.zh.md)',
  '',
  'An English introduction.',
  '',
  '## Usage',
  '',
  'Read the [agent handbook](AGENTS.md).',
  '',
  '```text',
  'npm test',
  '```',
  '',
  '| Gate | Status |',
  '| --- | --- |',
  '| Pair | Required |',
  '',
  '- first item',
  '- second item',
  '',
  '## Notes',
  '',
  '1. first step',
  '2. second step',
  '',
].join('\n');

const CHINESE = [
  '# 示例指南',
  '',
  '[English](README.md) | 中文',
  '',
  '一段中文引言。',
  '',
  '## 用法',
  '',
  '阅读[智能体手册](AGENTS.md)。',
  '',
  '```text',
  'npm test',
  '```',
  '',
  '| 门禁 | 状态 |',
  '| --- | --- |',
  '| 文档对 | 必需 |',
  '',
  '- 第一项',
  '- 第二项',
  '',
  '## 备注',
  '',
  '1. 第一步',
  '2. 第二步',
  '',
].join('\n');

function createFixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gvg-i18n-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'AGENTS.md'), '# Agent handbook\n');
  return root;
}

function writePair(root, { english = ENGLISH, chinese = CHINESE, record = true } = {}) {
  fs.writeFileSync(path.join(root, 'README.md'), english);
  fs.writeFileSync(path.join(root, 'README.zh.md'), chinese);
  if (record) {
    const pairRecord = computePairingRecord(english, chinese, 'README.md');
    fs.writeFileSync(path.join(root, 'README.i18n.yaml'), renderPairingRecord('README.md', pairRecord));
  }
}

function reRecord(root) {
  return recordPairs(root, ['README.md']);
}

test('in-scope discovery selects human docs only', () => {
  assert.equal(isInScopeSource('README.md'), true);
  assert.equal(isInScopeSource('src/README.md'), true);
  assert.equal(isInScopeSource('public/images/ui/README.md'), true);
  assert.equal(isInScopeSource('docs/guide.md'), true);
  assert.equal(isInScopeSource('docs/guide.zh.md'), false);
  assert.equal(isInScopeSource('src/notes.md'), false);
  assert.equal(isInScopeSource('AGENTS.md'), false);
  assert.equal(isInScopeSource('docs/AGENTS.md'), false);
  assert.equal(isInScopeSource('src/AGENTS.md'), false);
  assert.equal(isInScopeSource('.agents/skills/bilingual-docs/SKILL.md'), false);
  assert.equal(isInScopeSource('.github/PULL_REQUEST_TEMPLATE.md'), false);
});

test('accepts a complete pair with mirrored structure and a section-keyed record', (t) => {
  const root = createFixture(t);
  writePair(root);

  const pairRecord = computePairingRecord(ENGLISH, CHINESE, 'README.md');
  assert.deepEqual([...pairRecord.keys()], ['/sample-guide', '/sample-guide/usage', '/sample-guide/notes']);
  for (const hashes of pairRecord.values()) {
    assert.match(hashes.en, /^[0-9a-f]{16}$/);
    assert.match(hashes.zh, /^[0-9a-f]{16}$/);
  }
  assert.deepEqual(validateBilingualPair(root, 'README.md'), []);

  const rendered = renderPairingRecord('README.md', pairRecord);
  const parsed = parsePairingRecord(rendered);
  assert.deepEqual([...parsed.entries()], [...pairRecord.entries()]);
  assert.equal(parsePairingRecord('not a record\n'), undefined);
});

test('requires the English file, Chinese counterpart, and consistency record together', (t) => {
  const root = createFixture(t);
  fs.writeFileSync(path.join(root, 'README.md'), ENGLISH);
  fs.writeFileSync(path.join(root, 'README.i18n.yaml'), '');
  const errors = validateBilingualPair(root, 'README.md');
  assert.ok(errors.some((error) => error.includes('missing Chinese counterpart')));
  assert.ok(errors.some((error) => error.includes('README.zh.md') && error.includes('merges as')));
});

test('detects stale prose and refreshes it through recordPairs', (t) => {
  const root = createFixture(t);
  writePair(root);
  const updatedEnglish = ENGLISH.replace('An English introduction.', 'An updated English introduction.');
  fs.writeFileSync(path.join(root, 'README.md'), updatedEnglish);

  const stale = validateBilingualPair(root, 'README.md');
  assert.ok(stale.some((error) => error.includes('out of sync') && error.includes('changed since confirmation (en)')));
  assert.ok(stale.some((error) => error.includes('section /sample-guide changed since confirmation')));

  const result = reRecord(root);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.written, ['README.i18n.yaml']);
  assert.deepEqual(validateBilingualPair(root, 'README.md'), []);
});

test('rejects a missing or wrong language switcher', (t) => {
  const root = createFixture(t);
  writePair(root, { english: ENGLISH.replace('English | [中文](README.zh.md)\n\n', '') });
  let errors = validateBilingualPair(root, 'README.md');
  assert.ok(errors.some((error) => error.includes('language switcher')));
  assert.ok(errors.some((error) => error.includes('"English | [中文](README.zh.md)"')));

  writePair(root, { english: ENGLISH.replace('English | [中文](README.zh.md)', 'English | [中文](CONTRIBUTING.zh.md)') });
  errors = validateBilingualPair(root, 'README.md');
  assert.ok(errors.some((error) => error.includes('language switcher')));
});

test('rejects heading, code, table, and list structure drift', async (t) => {
  const cases = [
    ['heading (depth)', (chinese) => chinese.replace('## 用法', '### 用法')],
    ['code block', (chinese) => chinese.replace('npm test', 'npm run test')],
    ['table (row x column count)', (chinese) => chinese.replace('| 文档对 | 必需 |\n', '')],
    ['list (indent, kind, ordered start)', (chinese) => chinese.replace('- 第一项', '1. 第一项')],
  ];

  for (const [field, mutate] of cases) {
    await t.test(field, (subtest) => {
      const root = createFixture(subtest);
      writePair(root, { chinese: mutate(CHINESE) });
      const errors = validateBilingualPair(root, 'README.md');
      assert.ok(errors.some((error) => error.includes(field)), `expected ${field} error, got: ${errors.join('\n')}`);
    });
  }
});

test('enforces locale-correct links to other in-scope documents', (t) => {
  const root = createFixture(t);
  const english = ENGLISH.replace('Read the [agent handbook](AGENTS.md).', 'Read the [agent handbook](AGENTS.md) and the [contributor guide](CONTRIBUTING.md).');
  const chinese = CHINESE.replace('阅读[智能体手册](AGENTS.md)。', '阅读[智能体手册](AGENTS.md)与[贡献指南](CONTRIBUTING.zh.md)。');
  fs.writeFileSync(path.join(root, 'CONTRIBUTING.md'), '# Contributing\n');
  fs.writeFileSync(path.join(root, 'CONTRIBUTING.zh.md'), '# 参与贡献\n');
  writePair(root, { english, chinese });
  assert.deepEqual(validateBilingualPair(root, 'README.md'), []);

  writePair(root, { english, chinese: chinese.replace('CONTRIBUTING.zh.md', 'CONTRIBUTING.md') });
  const errors = validateBilingualPair(root, 'README.md');
  assert.ok(errors.some((error) => error.includes('uses the English locale in a Chinese document')));
  assert.ok(errors.some((error) => error.includes('expected "CONTRIBUTING.zh.md"')));
});

test('rejects a semantic link target mismatch even when both targets exist', (t) => {
  const root = createFixture(t);
  writePair(root, { chinese: CHINESE.replace('(AGENTS.md)', '(README.zh.md)') });
  const errors = validateBilingualPair(root, 'README.md');
  assert.ok(errors.some((error) => error.includes('link target') && error.includes('"AGENTS.md"') && error.includes('"README.md"')));
});

test('rejects missing local link targets and stray pairing artifacts', (t) => {
  const root = createFixture(t);
  writePair(root, { english: ENGLISH.replace('(AGENTS.md)', '(MISSING.md)') });
  let errors = validateBilingualPair(root, 'README.md');
  assert.ok(errors.some((error) => error.includes('does not exist at MISSING.md')));

  const cleanRoot = createFixture(t);
  writePair(cleanRoot);
  fs.mkdirSync(path.join(cleanRoot, 'notes'), { recursive: true });
  fs.writeFileSync(path.join(cleanRoot, 'notes', 'stray.zh.md'), '# 孤立\n');
  errors = validateBilingualCorpus(cleanRoot).errors;
  assert.ok(errors.some((error) => error.includes('orphan bilingual artifact outside the paired-document scope')));
});

test('recordPairs --all records complete pairs and skips incomplete ones', (t) => {
  const root = createFixture(t);
  writePair(root, { record: false });
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(root, 'docs', 'unpaired.md'), '# Unpaired\n');
  const result = recordPairs(root, ['--all']);
  assert.deepEqual(result.written, ['README.i18n.yaml']);
  assert.deepEqual(result.skipped, ['docs/unpaired.md']);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(validateBilingualPair(root, 'README.md'), []);
});

test('a directory-level README.md is required to merge with both language siblings', (t) => {
  const root = createFixture(t);
  writePair(root);
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src', 'README.md'), '# Web interface\n');

  const errors = validateBilingualCorpus(root).errors;
  assert.ok(errors.some((error) => error.includes('src/README.zh.md') && error.includes('missing Chinese counterpart')));
  assert.ok(errors.some((error) => error.includes('src/README.i18n.yaml') && error.includes('missing consistency record')));
});

test('the checked-in documentation corpus satisfies the pairing gate', () => {
  const result = validateBilingualCorpus();
  assert.deepEqual(result.errors, []);
  assert.deepEqual([...result.sources].sort(), [
    'CONTRIBUTING.md',
    'GOVERNANCE.md',
    'README.md',
    'SECURITY.md',
    'blender/README.md',
    'docs/README.md',
    'docs/asset-code-registry.md',
    'docs/asset-data-model.md',
    'docs/asset-fill-rules.md',
    'docs/asset-prerequisite-decisions.md',
    'docs/asset-production-pipeline.md',
    'docs/data-model.md',
    'docs/development.md',
    'docs/feature-development/01-scope-and-boundaries.md',
    'docs/feature-development/02-architecture.md',
    'docs/feature-development/03-stage1-functional-specs.md',
    'docs/feature-development/04-content-contracts.md',
    'docs/feature-development/05-quality-delivery-decisions.md',
    'docs/feature-development/06-dev-sandbox.md',
    'docs/feature-development/README.md',
    'docs/feature-development/stage1-acceptance-report.md',
    'docs/garden-plan/README.md',
    'docs/garden-plan/v0.5/交接说明.md',
    'docs/garden-plan/v0.5/总平面/邻接边对照_v0.5.md',
    'docs/garden-plan/v0.5/文稿/参照方案.md',
    'docs/garden-plan/v0.5/文稿/大观园图纸校对记录.md',
    'docs/garden-plan/v0.5/文稿/定稿记录_v0.5.md',
    'docs/garden-plan/v0.5/文稿/执行方案.md',
    'docs/garden-plan/v0.5/院落坐标表.md',
    'docs/i18n/README.md',
    'docs/shader-preview.md',
    'docs/ui-mockup.md',
    'public/images/ui/README.md',
    'scripts/README.md',
    'src/README.md',
  ].sort());
});
