import fs from 'node:fs';
import path from 'node:path';
import { REPOSITORY_ROOT } from './bilingual-docs.mjs';

export { REPOSITORY_ROOT };

export const REQUIRED_CHECKS = ['bilingual-docs', 'repository-policy'];
export const REQUIRED_SKILLS = ['bilingual-docs', 'repo-management'];
export const REQUIRED_FILES = [
  'README.md',
  'AGENTS.md',
  'CONTRIBUTING.md',
  'GOVERNANCE.md',
  'SECURITY.md',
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
  '.agents/skills/bilingual-docs/references/glossary.md',
  '.agents/skills/repo-management/references/merge-checklist.md',
  '.agents/skills/repo-management/references/github-cli.md',
];

const CJK_PATTERN = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/u;
const LATIN_PATTERN = /[A-Za-z]/;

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

  if (exists('package.json')) {
    try {
      const packageJson = JSON.parse(read('package.json'));
      if (packageJson.license !== 'MIT') errors.push('package.json must declare the MIT license.');
      if (packageJson.private !== true) errors.push('package.json must stay private to prevent accidental npm publication.');
      for (const scriptName of ['check', 'check:docs', 'check:repo', 'test']) {
        if (typeof packageJson.scripts?.[scriptName] !== 'string') {
          errors.push(`package.json is missing the "${scriptName}" script.`);
        }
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
    if (!/^\s*run:\s*node --test\s*$/m.test(workflow)) {
      errors.push('The Repository Gate workflow must run the validator test suite.');
    }

    for (const match of workflow.matchAll(/^\s*(?:-\s*)?uses:\s*([^\s#]+)/gm)) {
      const reference = match[1];
      if (reference.startsWith('./')) continue;
      if (!/@[0-9a-f]{40}$/.test(reference)) {
        errors.push(`Workflow action "${reference}" must be pinned to a full 40-character commit SHA.`);
      }
    }
  }

  for (const skillName of REQUIRED_SKILLS) {
    const relativePath = `.agents/skills/${skillName}/SKILL.md`;
    if (!exists(relativePath)) {
      errors.push(`Missing required project skill: ${relativePath}`);
      continue;
    }
    const source = read(relativePath);
    const metadata = parseSkillFrontMatter(source);
    if (metadata.name !== skillName) {
      errors.push(`${relativePath}: front matter name must equal "${skillName}".`);
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(metadata.name ?? '') || metadata.name.length > 64) {
      errors.push(`${relativePath}: skill name must use lowercase kebab-case and be at most 64 characters.`);
    }
    const description = metadata.description ?? '';
    if (!description || description.length > 1024) {
      errors.push(`${relativePath}: description is required and must be at most 1024 characters.`);
    }
    if (!CJK_PATTERN.test(description) || !LATIN_PATTERN.test(description)) {
      errors.push(`${relativePath}: description must include both Chinese and English text.`);
    }
  }

  return errors;
}
