import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  parseSkillFrontMatter,
  REPOSITORY_ROOT,
  REQUIRED_FILES,
  validateRepository,
} from '../repository-policy.mjs';

test('the checked-in repository satisfies its own policy', () => {
  assert.deepEqual(validateRepository(REPOSITORY_ROOT), []);
});

test('a missing required governance file is reported', () => {
  const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gvg-policy-'));
  try {
    for (const relativePath of REQUIRED_FILES) {
      if (relativePath === '.github/CODEOWNERS') continue;
      const source = path.join(REPOSITORY_ROOT, relativePath);
      const destination = path.join(temporaryRoot, relativePath);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.copyFileSync(source, destination);
    }
    for (const relativePath of ['package.json', '.agents/skills/bilingual-docs/SKILL.md']) {
      const destination = path.join(temporaryRoot, relativePath);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.copyFileSync(path.join(REPOSITORY_ROOT, relativePath), destination);
    }
    const errors = validateRepository(temporaryRoot);
    assert.ok(errors.includes('Missing required repository file: .github/CODEOWNERS'));
  } finally {
    fs.rmSync(temporaryRoot, { recursive: true, force: true });
  }
});

test('parses folded and plain skill front matter', () => {
  const metadata = parseSkillFrontMatter([
    '---',
    'name: sample-skill',
    'description: >-',
    '  中文说明',
    '  and English description.',
    'license: MIT',
    '---',
    '# Body',
  ].join('\n'));
  assert.equal(metadata.name, 'sample-skill');
  assert.equal(metadata.description, '中文说明 and English description.');
  assert.equal(metadata.license, 'MIT');
});
