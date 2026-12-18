import assert from 'node:assert/strict';
import test from 'node:test';
import { validateBilingualMarkdown } from '../bilingual-docs.mjs';

const VALID_DOCUMENT = [
  '---',
  'title: example',
  '---',
  '# 示例 / Example',
  '',
  '> 中英对照的说明。',
  '> A bilingual introduction.',
  '',
  '## 第一节 / First Section',
  '',
  '**中文**',
  '',
  '这里是中文内容。',
  '',
  '**English**',
  '',
  'This is the English content.',
  '',
  '```md',
  '## 示例 / Fenced example',
  '**中文**',
  '```',
  '',
].join('\n');

test('accepts a document with paired language blocks and ignores fenced examples', () => {
  assert.deepEqual(validateBilingualMarkdown(VALID_DOCUMENT, 'valid.md'), []);
});

test('rejects a section that is missing its English block', () => {
  const document = [
    '# 示例 / Example',
    '',
    '## 第一节 / First Section',
    '',
    '**中文**',
    '',
    '只有中文。',
    '',
  ].join('\n');
  const errors = validateBilingualMarkdown(document);
  assert.ok(errors.some((error) => error.includes('missing the "**English**" block')));
});

test('rejects an empty English block, including comments-only content', () => {
  const document = [
    '# 示例 / Example',
    '',
    '## 第一节 / First Section',
    '',
    '**中文**',
    '',
    '这里是中文。',
    '',
    '**English**',
    '',
    '<!-- translate me later -->',
    '',
  ].join('\n');
  const errors = validateBilingualMarkdown(document);
  assert.ok(errors.some((error) => error.includes('"**English**" block') && error.includes('empty')));
});

test('rejects a Chinese-only heading or an English block without English words', () => {
  const document = [
    '# 只有中文 / Only English',
    '',
    '## 只有中文',
    '',
    '**中文**',
    '',
    '这里是中文。',
    '',
    '**English**',
    '',
    '12345',
    '',
  ].join('\n');
  const errors = validateBilingualMarkdown(document);
  assert.ok(errors.some((error) => error.includes('H2 "只有中文" must have a bilingual title')));
  assert.ok(errors.some((error) => error.includes('has no English text')));
});

test('rejects content placed outside a language block', () => {
  const document = [
    '# 示例 / Example',
    '',
    '## 第一节 / First Section',
    '',
    '这段文字没有被语言标签包裹。',
    '',
    '**中文**',
    '',
    '这里是中文。',
    '',
    '**English**',
    '',
    'English content.',
    '',
  ].join('\n');
  const errors = validateBilingualMarkdown(document);
  assert.ok(errors.some((error) => error.includes('must follow a "**中文**" or "**English**" label')));
});

test('rejects duplicate labels, unclosed comments, and missing H1 titles', () => {
  const duplicate = [
    '# 示例 / Example',
    '',
    '## 第一节 / First Section',
    '',
    '**中文**',
    '',
    '中文一。',
    '',
    '**中文**',
    '',
    '中文二。',
    '',
    '**English**',
    '',
    'English content.',
    '',
  ].join('\n');
  assert.ok(validateBilingualMarkdown(duplicate).some((error) => error.includes('duplicate')));

  const unclosed = [
    '# 示例 / Example',
    '',
    '## 第一节 / First Section',
    '',
    '**中文**',
    '',
    '<!-- 未闭合',
    '',
    '**English**',
    '',
    'English content.',
    '',
  ].join('\n');
  assert.ok(validateBilingualMarkdown(unclosed).some((error) => error.includes('comment is not closed')));
  assert.ok(validateBilingualMarkdown('## 标题 / Heading\n').some((error) => error.includes('H1')));
});
