import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  parseSkillFrontMatter,
  REPOSITORY_ROOT,
  SKILL_ANCHORS,
  validateNoEmoji,
  validateRepository,
  validateSkillPointer,
} from '../repository-policy.mjs';

const AGENT_ANCHORS = new Set(Object.values(SKILL_ANCHORS));
const POINTER_SOURCE = fs.readFileSync(
  path.join(REPOSITORY_ROOT, '.agents/skills/bilingual-docs/SKILL.md'),
  'utf8',
);
const BLENDER_POINTER_SOURCE = fs.readFileSync(
  path.join(REPOSITORY_ROOT, '.agents/skills/blender-modeling/SKILL.md'),
  'utf8',
);

function copyRepository(t) {
  const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gvg-policy-'));
  fs.cpSync(REPOSITORY_ROOT, temporaryRoot, {
    recursive: true,
    filter(source) {
      const relative = path.relative(REPOSITORY_ROOT, source).split(path.sep).join('/');
      if (relative === '' || relative === '.git' || relative === 'node_modules') return true;
      return !relative.startsWith('.git/') && !relative.startsWith('node_modules/');
    },
  });
  t.after(() => fs.rmSync(temporaryRoot, { recursive: true, force: true }));
  return temporaryRoot;
}

test('the checked-in repository satisfies its own policy', () => {
  assert.deepEqual(validateRepository(REPOSITORY_ROOT), []);
});

test('a missing required governance file is reported', (t) => {
  const root = copyRepository(t);
  fs.rmSync(path.join(root, '.github/CODEOWNERS'));
  assert.ok(validateRepository(root).includes('Missing required repository file: .github/CODEOWNERS'));
});

test('a missing web scaffold file or build script is reported', (t) => {
  const root = copyRepository(t);
  fs.rmSync(path.join(root, 'src/viewport.js'));
  let errors = validateRepository(root);
  assert.ok(errors.includes('Missing required web scaffold file: src/viewport.js'));

  const scriptRoot = copyRepository(t);
  const packagePath = path.join(scriptRoot, 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  delete packageJson.scripts.build;
  fs.writeFileSync(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`);
  errors = validateRepository(scriptRoot);
  assert.ok(errors.includes('package.json is missing the "build" script.'));
});

test('UI mockup entries, illustrations, and tokens are required', (t) => {
  for (const relativePath of [
    'src/styles/tokens.css',
    'src/styles/mockup.css',
    'src/ui/app.ts',
    'src/ui/router.js',
    'public/images/ui/start-dark.webp',
    'public/images/ui/manifest.json',
  ]) {
    const root = copyRepository(t);
    fs.rmSync(path.join(root, relativePath));
    const errors = validateRepository(root);
    assert.ok(
      errors.includes(`Missing required web scaffold file: ${relativePath}`),
      `expected missing-file error for ${relativePath}`,
    );
  }
});

test('required runtime and development dependencies cannot be removed', (t) => {
  const root = copyRepository(t);
  const packagePath = path.join(root, 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  delete packageJson.dependencies.three;
  delete packageJson.devDependencies.vite;
  fs.writeFileSync(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`);
  const errors = validateRepository(root);
  assert.ok(errors.includes('package.json must declare the runtime dependency "three".'));
  assert.ok(errors.includes('package.json must declare the development dependency "vite".'));
});

test('the open-source Lucide icon family is a required runtime dependency', (t) => {
  const root = copyRepository(t);
  const packagePath = path.join(root, 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  delete packageJson.dependencies.lucide;
  fs.writeFileSync(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`);
  const errors = validateRepository(root);
  assert.ok(errors.includes('package.json must declare the runtime dependency "lucide".'));
});

test('emoji are rejected in project text while ordinary typographic symbols stay allowed', (t) => {
  const root = copyRepository(t);
  const emoji = String.fromCodePoint(0x1f3ee);
  fs.appendFileSync(path.join(root, 'src/ui/content.ts'), `\n// ${emoji}\n`);
  const errors = validateRepository(root);
  assert.ok(errors.some((error) => error.includes('src/ui/content.ts') && error.includes('emoji')));
  assert.ok(validateNoEmoji(root).some((error) => error.includes('src/ui/content.ts')));

  const clean = copyRepository(t);
  fs.appendFileSync(path.join(clean, 'src/ui/content.ts'), '\n// Arrows and diamonds remain typography: \u2194 \u2192 \u25c6.\n');
  assert.deepEqual(validateNoEmoji(clean), []);
});

test('the repository-policy job installs locked dependencies and builds the app', (t) => {
  const root = copyRepository(t);
  const workflowPath = path.join(root, '.github/workflows/repository-gate.yml');
  const workflow = fs
    .readFileSync(workflowPath, 'utf8')
    .replace('        run: npm ci\n', '')
    .replace('        run: npm run build\n', '');
  fs.writeFileSync(workflowPath, workflow);
  const errors = validateRepository(root);
  assert.ok(
    errors.includes('The repository-policy job must install locked dependencies with "npm ci".'),
  );
  assert.ok(
    errors.includes('The repository-policy job must verify the application build with "npm run build".'),
  );
});

test('AGENTS.md rejects Chinese prose but allows Chinese inside inline code and fenced examples', (t) => {
  const root = copyRepository(t);
  fs.appendFileSync(path.join(root, 'AGENTS.md'), '\n这是一条未放在代码中的中文指令。\n');
  const errors = validateRepository(root);
  assert.ok(errors.some((error) => error.includes('AGENTS.md must be written in English')));

  const untouched = copyRepository(t);
  fs.appendFileSync(path.join(untouched, 'AGENTS.md'), '\nUse `**中文**` as the literal marker in paired-document examples.\n');
  assert.deepEqual(validateRepository(untouched), []);
});

test('a nested AGENTS.md and extra files under .agents are rejected', (t) => {
  const root = copyRepository(t);
  fs.writeFileSync(path.join(root, 'docs', 'AGENTS.md'), '# Another manual\n');
  let errors = validateRepository(root);
  assert.ok(errors.some((error) => error.includes('AGENTS.md must be the only agent manual')));

  const extraFileRoot = copyRepository(t);
  fs.mkdirSync(path.join(extraFileRoot, '.agents/skills/bilingual-docs/references'), { recursive: true });
  fs.writeFileSync(
    path.join(extraFileRoot, '.agents/skills/bilingual-docs/references/glossary.md'),
    '# Extra guidance\n',
  );
  errors = validateRepository(extraFileRoot);
  assert.ok(errors.some((error) => error.includes('may contain only pointer-only skill stubs')));
});

test('skill pointers are valid complete pointers', () => {
  assert.deepEqual(validateSkillPointer(POINTER_SOURCE, 'bilingual-docs', AGENT_ANCHORS), []);
  assert.deepEqual(validateSkillPointer(BLENDER_POINTER_SOURCE, 'blender-modeling', AGENT_ANCHORS), []);
});

test('the Blender skill pointer and its handbook section are required', (t) => {
  const root = copyRepository(t);
  fs.rmSync(path.join(root, '.agents/skills/blender-modeling/SKILL.md'));
  let errors = validateRepository(root);
  assert.ok(
    errors.includes('Missing required project skill pointer: .agents/skills/blender-modeling/SKILL.md'),
  );

  const wrongAnchorRoot = copyRepository(t);
  fs.writeFileSync(
    path.join(wrongAnchorRoot, '.agents/skills/blender-modeling/SKILL.md'),
    BLENDER_POINTER_SOURCE.replace('#blender-modeling', '#repository-management'),
  );
  errors = validateRepository(wrongAnchorRoot);
  assert.ok(errors.some((error) => error.includes('"blender-modeling" must point to "#blender-modeling"')));

  const missingSectionRoot = copyRepository(t);
  const agentsPath = path.join(missingSectionRoot, 'AGENTS.md');
  fs.writeFileSync(
    agentsPath,
    fs.readFileSync(agentsPath, 'utf8').replace('## Blender modeling', '## Blender authoring'),
  );
  errors = validateRepository(missingSectionRoot);
  assert.ok(
    errors.some((error) =>
      error.includes('missing required H2 section for the "blender-modeling" pointer (#blender-modeling)'),
    ),
  );
});

test('a skill pointer rejects extra instructions, a wrong target anchor, and Chinese text', () => {
  const extra = `${POINTER_SOURCE.trimEnd()}\n\nRun npm test before every commit.\n`;
  let errors = validateSkillPointer(extra, 'bilingual-docs', AGENT_ANCHORS);
  assert.ok(errors.some((error) => error.includes('exactly two non-empty lines')));

  const wrongAnchor = POINTER_SOURCE.replace('#bilingual-documentation', '#repository-management');
  errors = validateSkillPointer(wrongAnchor, 'bilingual-docs', AGENT_ANCHORS);
  assert.ok(errors.some((error) => error.includes('must point to "#bilingual-documentation"')));

  const chinese = POINTER_SOURCE.replace('# Bilingual documentation', '# 双语文档');
  errors = validateSkillPointer(chinese, 'bilingual-docs', AGENT_ANCHORS);
  assert.ok(errors.some((error) => error.includes('must be written in English')));
});

test('package metadata must keep its description English-only', (t) => {
  const root = copyRepository(t);
  const packagePath = path.join(root, 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  packageJson.description = '以 Three.js 复刻大观园。';
  fs.writeFileSync(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`);
  const errors = validateRepository(root);
  assert.ok(errors.some((error) => error.includes('package.json description must be written in English only')));
});

test('parses folded and plain skill front matter', () => {
  const metadata = parseSkillFrontMatter([
    '---',
    'name: sample-skill',
    'description: >-',
    '  Pointer-only skill.',
    '  Read AGENTS.md for the canonical instructions.',
    'license: MIT',
    '---',
    '# Pointer',
  ].join('\n'));
  assert.equal(metadata.name, 'sample-skill');
  assert.equal(
    metadata.description,
    'Pointer-only skill. Read AGENTS.md for the canonical instructions.',
  );
  assert.equal(metadata.license, 'MIT');
});
