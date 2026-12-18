import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPOSITORY_ROOT = fileURLToPath(new URL('..', import.meta.url));

const SKIP_DIRECTORIES = new Set(['.git', 'node_modules', 'dist', 'coverage']);
const CJK_PATTERN = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/u;
const LATIN_WORD_PATTERN = /[A-Za-z]{3,}/;

/**
 * Return repository-relative paths of Markdown files in deterministic order.
 * @param {string} root
 * @returns {string[]}
 */
export function listMarkdownFiles(root) {
  const files = [];

  function walk(directory) {
    const entries = fs
      .readdirSync(directory, { withFileTypes: true })
      .sort((left, right) => left.name.localeCompare(right.name));

    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const absolutePath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRECTORIES.has(entry.name)) walk(absolutePath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
        files.push(path.relative(root, absolutePath).split(path.sep).join('/'));
      }
    }
  }

  walk(root);
  return files;
}

/**
 * Remove front matter, comments and fenced code from the structural scan.
 * @param {string[]} lines
 * @param {string[]} errors
 * @returns {{ lines: string[], bodyStartLine: number }}
 */
function extractBodyLines(sourceLines, errors) {
  let bodyStart = 0;
  if (sourceLines[0]?.trim() === '---') {
    const closingIndex = sourceLines.findIndex(
      (line, index) => index > 0 && line.trim() === '---',
    );
    if (closingIndex === -1) {
      errors.push('Front matter starts with "---" but is never closed.');
      return { lines: [], bodyStartLine: 0 };
    }
    bodyStart = closingIndex + 1;
  }

  const cleaned = [];
  let fence = null;
  let inComment = false;

  for (let index = bodyStart; index < sourceLines.length; index += 1) {
    let line = sourceLines[index];

    if (fence) {
      const closing = line.match(/^\s*(`{3,}|~{3,})\s*$/);
      if (closing && closing[1][0] === fence.character && closing[1].length >= fence.length) {
        fence = null;
      }
      cleaned.push('');
      continue;
    }

    if (inComment) {
      const commentEnd = line.indexOf('-->');
      if (commentEnd === -1) {
        cleaned.push('');
        continue;
      }
      line = line.slice(commentEnd + 3);
      inComment = false;
    }

    let dropped = false;
    while (true) {
      const opening = line.match(/^\s*(`{3,}|~{3,})/);
      if (opening) {
        fence = { character: opening[1][0], length: opening[1].length };
        cleaned.push('');
        dropped = true;
        break;
      }

      const commentStart = line.indexOf('<!--');
      if (commentStart === -1) break;

      const commentEnd = line.indexOf('-->', commentStart + 4);
      if (commentEnd === -1) {
        line = line.slice(0, commentStart);
        inComment = true;
        break;
      }
      line = line.slice(0, commentStart) + line.slice(commentEnd + 3);
    }

    if (!dropped) cleaned.push(line);
  }

  if (fence) errors.push('A fenced code block is not closed.');
  if (inComment) errors.push('An HTML comment is not closed.');

  return { lines: cleaned, bodyStartLine: bodyStart };
}

/**
 * Validate the paired Chinese-English structure of one Markdown document.
 * @param {string} source
 * @param {string} [file]
 * @returns {string[]} Human-readable errors. Empty means valid.
 */
export function validateBilingualMarkdown(source, file = '<memory>') {
  const errors = [];
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const sourceLines = normalized.split('\n');
  const { lines, bodyStartLine } = extractBodyLines(sourceLines, errors);

  let h1Count = 0;
  let h1Heading = '';
  let currentSection = null;
  let currentLanguage = null;
  const sections = [];
  const preamble = [];

  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index];
    const trimmed = raw.trim();
    const lineNumber = bodyStartLine + index + 1;
    if (!trimmed) continue;

    if (/^#\s+/.test(trimmed)) {
      h1Count += 1;
      if (h1Count === 1 && !currentSection) {
        h1Heading = trimmed.replace(/^#\s+/, '').trim();
      } else {
        errors.push(`Line ${lineNumber}: only one H1 is allowed and it must precede all H2 sections.`);
      }
      continue;
    }

    if (/^##\s+/.test(trimmed)) {
      currentSection = {
        heading: trimmed.replace(/^##\s+/, '').trim(),
        lineNumber,
        languages: { zh: [], en: [] },
        seen: new Set(),
      };
      sections.push(currentSection);
      currentLanguage = null;
      continue;
    }

    const label = trimmed.match(/^\*\*(中文|English)\*\*$/);
    if (label) {
      if (!currentSection) {
        errors.push(`Line ${lineNumber}: language label appears before the first H2 section.`);
        continue;
      }
      currentLanguage = label[1] === '中文' ? 'zh' : 'en';
      if (currentSection.seen.has(currentLanguage)) {
        errors.push(`Line ${lineNumber}: duplicate "**${label[1]}**" label in H2 "${currentSection.heading}".`);
      }
      currentSection.seen.add(currentLanguage);
      continue;
    }

    if (!currentSection) {
      preamble.push(raw);
      continue;
    }

    if (!currentLanguage) {
      errors.push(
        `Line ${lineNumber}: content in H2 "${currentSection.heading}" must follow a "**中文**" or "**English**" label.`,
      );
      continue;
    }

    currentSection.languages[currentLanguage].push(raw);
  }

  if (h1Count === 0) errors.push('Add one bilingual H1 title.');
  if (h1Count > 1) errors.push('Only one H1 is allowed.');
  if (h1Heading) {
    if (!CJK_PATTERN.test(h1Heading)) errors.push('The H1 title must contain Chinese text.');
    if (!LATIN_WORD_PATTERN.test(h1Heading)) errors.push('The H1 title must contain English text.');
  }
  if (sections.length === 0) errors.push('Add at least one H2 section with paired language blocks.');

  const preambleText = preamble.join('\n').replace(/^\s*>\s?/gm, '').trim();
  if (
    preambleText &&
    (!CJK_PATTERN.test(preambleText) || !LATIN_WORD_PATTERN.test(preambleText))
  ) {
    errors.push('The introduction before the first H2 must contain both Chinese and English text.');
  }

  for (const section of sections) {
    if (!CJK_PATTERN.test(section.heading) || !LATIN_WORD_PATTERN.test(section.heading)) {
      errors.push(`Line ${section.lineNumber}: H2 "${section.heading}" must have a bilingual title.`);
    }

    const zhText = section.languages.zh.join('\n').trim();
    const enText = section.languages.en.join('\n').trim();

    if (!section.seen.has('zh')) {
      errors.push(`Line ${section.lineNumber}: H2 "${section.heading}" is missing the "**中文**" block.`);
    } else if (!zhText) {
      errors.push(`Line ${section.lineNumber}: the "**中文**" block in H2 "${section.heading}" is empty.`);
    } else if (!CJK_PATTERN.test(zhText)) {
      errors.push(`Line ${section.lineNumber}: the "**中文**" block in H2 "${section.heading}" has no Chinese text.`);
    }

    if (!section.seen.has('en')) {
      errors.push(`Line ${section.lineNumber}: H2 "${section.heading}" is missing the "**English**" block.`);
    } else if (!enText) {
      errors.push(`Line ${section.lineNumber}: the "**English**" block in H2 "${section.heading}" is empty.`);
    } else if (!LATIN_WORD_PATTERN.test(enText)) {
      errors.push(`Line ${section.lineNumber}: the "**English**" block in H2 "${section.heading}" has no English text.`);
    }
  }

  return errors.map((message) => `${file}: ${message}`);
}
