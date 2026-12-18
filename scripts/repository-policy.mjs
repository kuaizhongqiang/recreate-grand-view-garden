import fs from 'node:fs';
import path from 'node:path';
import {
  REPOSITORY_ROOT,
  listMarkdownFiles,
  listRepositoryFiles,
  parseMarkdownDocument,
} from './bilingual-docs.mjs';

export { REPOSITORY_ROOT };

export const REQUIRED_CHECKS = ['bilingual-docs', 'repository-policy'];
export const REQUIRED_SKILLS = ['bilingual-docs', 'repo-management', 'blender-modeling'];
export const SKILL_ANCHORS = {
  'bilingual-docs': 'bilingual-documentation',
  'repo-management': 'repository-management',
  'blender-modeling': 'blender-modeling',
};
export const REQUIRED_WEB_FILES = [
  'index.html',
  'vite.config.ts',
  'tsconfig.json',
  'src/main.ts',
  'src/styles.css',
  'src/styles/tokens.css',
  'src/styles/mockup.css',
  'src/ui/app.ts',
  'src/ui/content.ts',
  'src/ui/icons.ts',
  'src/ui/router.js',
  'src/viewport.js',
  'package-lock.json',
  'public/images/ui/start-dark.webp',
  'public/images/ui/start-light.webp',
  'public/images/ui/garden-map-dark.webp',
  'public/images/ui/garden-map-light.webp',
  'public/images/ui/xiaoxiang-dark.webp',
  'public/images/ui/xiaoxiang-light.webp',
  'public/images/ui/daiyu-portrait.webp',
  'public/images/ui/manifest.json',
];
export const REQUIRED_SCRIPTS = [
  'dev',
  'build',
  'preview',
  'typecheck',
  'check',
  'check:docs',
  'check:repo',
  'i18n:record',
  'test',
];
export const REQUIRED_RUNTIME_DEPENDENCIES = ['three', 'lucide'];
export const REQUIRED_DEV_DEPENDENCIES = ['vite', 'typescript', '@types/three'];
export const REQUIRED_FILES = [
  'README.md',
  'README.zh.md',
  'README.i18n.yaml',
  'AGENTS.md',
  'CONTRIBUTING.md',
  'CONTRIBUTING.zh.md',
  'CONTRIBUTING.i18n.yaml',
  'GOVERNANCE.md',
  'GOVERNANCE.zh.md',
  'GOVERNANCE.i18n.yaml',
  'SECURITY.md',
  'SECURITY.zh.md',
  'SECURITY.i18n.yaml',
  'docs/i18n/README.md',
  'docs/i18n/README.zh.md',
  'docs/i18n/README.i18n.yaml',
  'LICENSE',
  '.github/CODEOWNERS',
  '.github/PULL_REQUEST_TEMPLATE.md',
  '.github/ISSUE_TEMPLATE/config.yml',
  '.github/ISSUE_TEMPLATE/bug_report.yml',
  '.github/ISSUE_TEMPLATE/feature_proposal.yml',
  '.github/ISSUE_TEMPLATE/documentation.yml',
  '.github/ISSUE_TEMPLATE/question.yml',
  '.github/dependabot.yml',
  '.github/workflows/repository-gate.yml',
];

const HAN_PATTERN = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/u;
const LATIN_PATTERN = /[A-Za-z]/;
const POINTER_SENTENCE = /^Pointer only\. Read the canonical agent handbook: \[[^\]]+\]\(([^)]+)\)\.$/;
const AGENTS_TARGET = /^\.\.\/\.\.\/\.\.\/AGENTS\.md#([a-z0-9-]+)$/;
const EMOJI_TEXT_EXTENSIONS = new Set([
  '.md',
  '.ts',
  '.js',
  '.mjs',
  '.cjs',
  '.css',
  '.html',
  '.json',
  '.yml',
  '.yaml',
  '.txt',
  '.svg',
]);
// Default-emoji characters, emoji-selector sequences, flags and keycaps.
// Plain typographic symbols such as an arrow are not emoji and stay allowed.
const EMOJI_PATTERN =
  /(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|[\u{1F1E6}-\u{1F1FF}]{2}|[#*0-9]\uFE0F?\u20E3)/u;

/**
 * Parse the limited YAML shape used by agent skill front matter.
 * Supports plain scalars and folded/literal blocks.
 * @param {string} source
 * @returns {Record<string, string>}
 */
export function parseSkillFrontMatter(source) {
  const lines = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  if (lines[0]?.trim() !== '---') return {};
  const closingIndex = lines.findIndex((line, index) => index > 0 && line.trim() === '---');
  if (closingIndex === -1) return {};

  const fields = {};
  let index = 1;
  while (index < closingIndex) {
    const line = lines[index];
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!match) {
      index += 1;
      continue;
    }
    const [, key, rawValue] = match;
    if (/^[>|][+-]?$/.test(rawValue.trim())) {
      const block = [];
      index += 1;
      while (index < closingIndex && (/^\s+/.test(lines[index]) || !lines[index].trim())) {
        block.push(lines[index].trim());
        index += 1;
      }
      fields[key] = block.join(' ').replace(/\s+/g, ' ').trim();
      continue;
    }
    fields[key] = rawValue.trim().replace(/^(['"])(.*)\1$/, '$2');
    index += 1;
  }
  return fields;
}

/**
 * Remove fenced blocks and inline code so English-only prose checks do not
 * reject quoted bilingual markers or examples.
 * @param {string} source
 * @returns {string}
 */
function proseOutsideCode(source) {
  const lines = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  const prose = [];
  let fence = null;
  for (const line of lines) {
    if (fence) {
      const close = line.trim().match(/^(`{3,}|~{3,})$/);
      if (close && close[1][0] === fence.character && close[1].length >= fence.length) fence = null;
      continue;
    }
    const open = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (open) {
      fence = { character: open[1][0], length: open[1].length };
      continue;
    }
    prose.push(line.replace(/(`+)([\s\S]*?)\1/g, ' '));
  }
  return prose.join('\n');
}

function readAgentAnchors(source) {
  const parsed = parseMarkdownDocument(source);
  return {
    errors: parsed.errors,
    anchors: new Set(
      parsed.sections
        .filter((section) => section.headingDepth === 2)
        .map((section) => section.key.split('/').at(-1).replace(/~\d+$/, '')),
    ),
  };
}

/**
 * Formal project text must not use emoji as icons, decoration or copy. The
 * check covers source, content, docs, configuration, tests and SVG text; binary
 * illustration files are outside its scope.
 * @param {string} [root]
 * @returns {string[]}
 */
export function validateNoEmoji(root = REPOSITORY_ROOT) {
  const errors = [];
  for (const file of listRepositoryFiles(root)) {
    const extension = path.posix.extname(file).toLowerCase();
    if (!EMOJI_TEXT_EXTENSIONS.has(extension)) continue;
    const source = fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '');
    const lines = source.replace(/\r\n?/g, '\n').split('\n');
    for (const [index, line] of lines.entries()) {
      const matches = [...line.matchAll(new RegExp(EMOJI_PATTERN.source, 'gu'))];
      if (matches.length === 0) continue;
      const codePoints = matches
        .slice(0, 3)
        .map((match) => `U+${match[0].codePointAt(0).toString(16).toUpperCase()}`)
        .join(', ');
      errors.push(`${file}:${index + 1}: emoji is not allowed in project text (${codePoints}).`);
    }
  }
  return errors;
}

/**
 * Validate that one skill file is metadata plus a single pointer to AGENTS.md.
 * No rules, checklists, references, or examples are allowed in the body.
 * @param {string} source
 * @param {string} skillName
 * @param {Set<string>} agentAnchors H2 anchors available in AGENTS.md.
 * @param {string} [file]
 * @returns {string[]}
 */
export function validateSkillPointer(source, skillName, agentAnchors, file = `<${skillName}>`) {
  const errors = [];
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  if (lines[0]?.trim() !== '---') {
    return [`${file}: front matter is required.`];
  }
  const closingIndex = lines.findIndex((line, index) => index > 0 && line.trim() === '---');
  if (closingIndex === -1) {
    return [`${file}: front matter is not closed.`];
  }

  if (HAN_PATTERN.test(normalized)) {
    errors.push(`${file}: agent-facing files must be written in English; remove Chinese text.`);
  }
  if (!normalized.endsWith('\n') || normalized.endsWith('\n\n')) {
    errors.push(`${file}: end the file with exactly one trailing newline.`);
  }

  const metadata = parseSkillFrontMatter(normalized);
  if (metadata.name !== skillName) {
    errors.push(`${file}: front matter name must equal "${skillName}".`);
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(metadata.name ?? '') || metadata.name.length > 64) {
    errors.push(`${file}: skill name must use lowercase kebab-case and be at most 64 characters.`);
  }
  const description = metadata.description ?? '';
  if (!description || description.length > 1024) {
    errors.push(`${file}: description is required and must be at most 1024 characters.`);
  }
  if (!LATIN_PATTERN.test(description) || !/pointer/i.test(description) || !description.includes('AGENTS.md')) {
    errors.push(`${file}: description must be English pointer metadata that references AGENTS.md.`);
  }

  const bodyLines = lines.slice(closingIndex + 1).map((line) => line.trim()).filter(Boolean);
  if (bodyLines.length !== 2) {
    errors.push(`${file}: pointer-only skill body must contain exactly two non-empty lines: one H1 and one pointer sentence.`);
  }
  if (bodyLines[0] === undefined || !/^#\s+\S/.test(bodyLines[0])) {
    errors.push(`${file}: the first non-empty body line must be one H1 title.`);
  }
  const pointerLine = bodyLines[1] ?? '';
  const sentence = pointerLine.match(POINTER_SENTENCE);
  if (!sentence) {
    errors.push(
      `${file}: the second non-empty body line must be exactly "Pointer only. Read the canonical agent handbook: [<title>](<target>)."`,
    );
  } else {
    const target = sentence[1];
    const link = target.match(AGENTS_TARGET);
    if (!link) {
      errors.push(`${file}: the pointer must target ../../../AGENTS.md#<section-anchor>.`);
    } else {
      const anchor = link[1];
      if (!agentAnchors.has(anchor)) {
        errors.push(`${file}: pointer anchor "#${anchor}" does not exist as an H2 in AGENTS.md.`);
      }
      const expectedAnchor = SKILL_ANCHORS[skillName];
      if (expectedAnchor !== undefined && anchor !== expectedAnchor) {
        errors.push(`${file}: "${skillName}" must point to "#${expectedAnchor}".`);
      }
    }
  }

  return errors;
}

/**
 * Return the YAML-style top-level job identifiers below `jobs:`.
 * @param {string} workflow
 * @returns {string[]}
 */
function readWorkflowJobIds(workflow) {
  const lines = workflow.replace(/\r\n?/g, '\n').split('\n');
  const jobsIndex = lines.findIndex((line) => line.trim() === 'jobs:');
  if (jobsIndex === -1) return [];
  const jobs = [];
  for (let index = jobsIndex + 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (/^\S/.test(line)) break;
    const match = line.match(/^ {2}([A-Za-z0-9_-]+):\s*$/);
    if (match) jobs.push(match[1]);
  }
  return jobs;
}

/**
 * Return the lines belonging to one indented job below `jobs:`.
 * @param {string} workflow
 * @param {string} jobId
 * @returns {string}
 */
function readWorkflowJob(workflow, jobId) {
  const lines = workflow.replace(/\r\n?/g, '\n').split('\n');
  const start = lines.findIndex((line) => new RegExp(`^  ${jobId}:\\s*$`).test(line));
  if (start === -1) return '';
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^(?:\S| {2}[A-Za-z0-9_-]+:\s*$)/.test(lines[index])) {
      end = index;
      break;
    }
  }
  return lines.slice(start + 1, end).join('\n');
}

/**
 * Validate the files that make the repository policy operational.
 * @param {string} [root]
 * @returns {string[]}
 */
export function validateRepository(root = REPOSITORY_ROOT) {
  const errors = [];
  const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');
  const exists = (relativePath) => fs.existsSync(path.join(root, relativePath));

  for (const relativePath of REQUIRED_FILES) {
    if (!exists(relativePath) || fs.statSync(path.join(root, relativePath)).size === 0) {
      errors.push(`Missing required repository file: ${relativePath}`);
    }
  }

  for (const relativePath of REQUIRED_WEB_FILES) {
    if (!exists(relativePath) || fs.statSync(path.join(root, relativePath)).size === 0) {
      errors.push(`Missing required web scaffold file: ${relativePath}`);
    }
  }

  errors.push(...validateNoEmoji(root));

  if (exists('package.json')) {
    try {
      const packageJson = JSON.parse(read('package.json'));
      if (packageJson.license !== 'MIT') errors.push('package.json must declare the MIT license.');
      if (packageJson.private !== true) {
        errors.push('package.json must stay private to prevent accidental npm publication.');
      }
      if (typeof packageJson.engines?.node !== 'string') {
        errors.push('package.json must declare its Node.js engine requirement.');
      }
      for (const scriptName of REQUIRED_SCRIPTS) {
        if (typeof packageJson.scripts?.[scriptName] !== 'string') {
          errors.push(`package.json is missing the "${scriptName}" script.`);
        }
      }
      for (const dependency of REQUIRED_RUNTIME_DEPENDENCIES) {
        if (typeof packageJson.dependencies?.[dependency] !== 'string') {
          errors.push(`package.json must declare the runtime dependency "${dependency}".`);
        }
      }
      for (const dependency of REQUIRED_DEV_DEPENDENCIES) {
        if (typeof packageJson.devDependencies?.[dependency] !== 'string') {
          errors.push(`package.json must declare the development dependency "${dependency}".`);
        }
      }
      if (HAN_PATTERN.test(packageJson.description ?? '')) {
        errors.push('package.json description must be written in English only.');
      }
    } catch (error) {
      errors.push(`package.json is not valid JSON: ${error.message}`);
    }
  }

  if (exists('LICENSE')) {
    const license = read('LICENSE');
    for (const requiredText of [
      'MIT License',
      'Copyright (c) 2026 kuaizhongqiang',
      'Permission is hereby granted, free of charge',
      'THE SOFTWARE IS PROVIDED "AS IS"',
    ]) {
      if (!license.includes(requiredText)) {
        errors.push(`LICENSE is missing standard MIT text: ${requiredText}`);
      }
    }
  }

  if (exists('.github/CODEOWNERS')) {
    const codeowners = read('.github/CODEOWNERS');
    if (!/^\*\s+@[A-Za-z0-9-]+\s*$/m.test(codeowners)) {
      errors.push('.github/CODEOWNERS must assign a default owner with "* @username".');
    }
  }

  if (exists('.github/workflows/repository-gate.yml')) {
    const workflow = read('.github/workflows/repository-gate.yml');
    const jobIds = readWorkflowJobIds(workflow);
    for (const check of REQUIRED_CHECKS) {
      if (!jobIds.includes(check)) {
        errors.push(`The Repository Gate workflow must expose the required check job "${check}".`);
      }
    }
    if (!/^\s{2}pull_request:\s*$/m.test(workflow)) {
      errors.push('The Repository Gate workflow must run on pull_request events.');
    }
    if (!/^\s{2}push:\s*$/m.test(workflow)) {
      errors.push('The Repository Gate workflow must run on push events.');
    }
    if (!/^permissions:\s*\n\s{2}contents:\s*read\s*$/m.test(workflow)) {
      errors.push('The Repository Gate workflow must declare top-level read-only permissions for contents.');
    }
    const policyJob = readWorkflowJob(workflow, 'repository-policy');
    if (!/^\s*run:\s*npm ci\s*$/m.test(policyJob)) {
      errors.push('The repository-policy job must install locked dependencies with "npm ci".');
    }
    if (!/^\s*run:\s*node --test\s*$/m.test(policyJob)) {
      errors.push('The repository-policy job must run the validator test suite.');
    }
    if (!/^\s*run:\s*npm run build\s*$/m.test(policyJob)) {
      errors.push('The repository-policy job must verify the application build with "npm run build".');
    }

    for (const match of workflow.matchAll(/^\s*(?:-\s*)?uses:\s*([^\s#]+)/gm)) {
      const reference = match[1];
      if (reference.startsWith('./')) continue;
      if (!/@[0-9a-f]{40}$/.test(reference)) {
        errors.push(`Workflow action "${reference}" must be pinned to a full 40-character commit SHA.`);
      }
    }
  }

  let agentAnchors = new Set();
  if (exists('AGENTS.md')) {
    const agentsSource = read('AGENTS.md');
    const readAnchors = readAgentAnchors(agentsSource);
    agentAnchors = readAnchors.anchors;
    for (const error of readAnchors.errors) errors.push(`AGENTS.md: ${error}`);
    if (HAN_PATTERN.test(proseOutsideCode(agentsSource))) {
      errors.push('AGENTS.md must be written in English; Chinese text is allowed only inside inline code or fenced examples.');
    }
    for (const skillName of REQUIRED_SKILLS) {
      if (!agentAnchors.has(SKILL_ANCHORS[skillName])) {
        errors.push(`AGENTS.md: missing required H2 section for the "${skillName}" pointer (#${SKILL_ANCHORS[skillName]}).`);
      }
    }
  }

  const markdownFiles = listMarkdownFiles(root);
  for (const file of markdownFiles) {
    if (file !== 'AGENTS.md' && path.posix.basename(file) === 'AGENTS.md') {
      errors.push(`${file}: AGENTS.md must be the only agent manual; remove this nested file.`);
    }
  }

  const filesUnderAgents = listRepositoryFiles(root).filter((file) => file.startsWith('.agents/'));
  for (const file of filesUnderAgents) {
    const skill = file.match(/^\.agents\/skills\/([a-z0-9]+(?:-[a-z0-9]+)*)\/SKILL\.md$/);
    if (!skill) {
      errors.push(
        `${file}: .agents/ may contain only pointer-only skill stubs at .agents/skills/<name>/SKILL.md; no references or supporting guidance files.`,
      );
      continue;
    }
    errors.push(...validateSkillPointer(read(file), skill[1], agentAnchors, file));
  }

  for (const skillName of REQUIRED_SKILLS) {
    if (!exists(`.agents/skills/${skillName}/SKILL.md`)) {
      errors.push(`Missing required project skill pointer: .agents/skills/${skillName}/SKILL.md`);
    }
  }

  return errors;
}
