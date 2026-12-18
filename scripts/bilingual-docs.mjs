import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPOSITORY_ROOT = fileURLToPath(new URL('..', import.meta.url));

const SKIP_DIRECTORIES = new Set(['.git', 'node_modules', 'dist', 'coverage']);
const ROOT_BILINGUAL_SOURCES = new Set([
  'README.md',
  'CONTRIBUTING.md',
  'GOVERNANCE.md',
  'SECURITY.md',
]);
const FENCE_OPEN = /^\s{0,3}(`{3,}|~{3,})(.*)$/;
const HEADING = /^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const LIST_ITEM = /^(\s*)([-*+]|\d+[.)])\s+/;
const KEY_LINE = /^(\/[^\s:#]*):$/;
const HASH_LINE = /^ {2}(en|zh): ([0-9a-f]{16})$/;

/**
 * Enumerate repository files in deterministic order, excluding generated and
 * dependency directories.
 * @param {string} root
 * @returns {string[]} Repository-relative POSIX paths.
 */
export function listRepositoryFiles(root = REPOSITORY_ROOT) {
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
      } else if (entry.isFile()) {
        files.push(path.relative(root, absolutePath).split(path.sep).join('/'));
      }
    }
  }

  walk(root);
  return files;
}

/**
 * @param {string} root
 * @returns {string[]}
 */
export function listMarkdownFiles(root = REPOSITORY_ROOT) {
  return listRepositoryFiles(root).filter((file) => file.toLowerCase().endsWith('.md'));
}

/**
 * Human-facing documentation that must merge as a three-file bilingual pair.
 * This includes every README.md at any depth, the root governance documents,
 * and every Markdown file under docs/. Agent instructions and GitHub's
 * single-file UI templates are outside scope.
 * @param {string} file Repository-relative POSIX path.
 * @returns {boolean}
 */
export function isInScopeSource(file) {
  const normalized = file.replaceAll('\\', '/').replace(/^\.\//, '');
  if (!normalized.endsWith('.md') || normalized.endsWith('.zh.md')) return false;
  if (path.posix.basename(normalized) === 'AGENTS.md') return false;
  return (
    path.posix.basename(normalized) === 'README.md' ||
    ROOT_BILINGUAL_SOURCES.has(normalized) ||
    normalized.startsWith('docs/')
  );
}

/**
 * Derive the Chinese counterpart and consistency record for an English source.
 * @param {string} source
 * @returns {{ source: string, zh: string, meta: string }}
 */
export function translationPairPaths(source) {
  if (!source.endsWith('.md') || source.endsWith('.zh.md')) {
    throw new Error(`Expected an English Markdown source path, received ${JSON.stringify(source)}.`);
  }
  return {
    source,
    zh: source.replace(/\.md$/, '.zh.md'),
    meta: source.replace(/\.md$/, '.i18n.yaml'),
  };
}

export function slugifyHeading(text) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'section'
  );
}

function countTableColumns(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  return trimmed.split('|').length;
}

function isTableSeparator(line) {
  const cells = line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
  return cells.length > 0 && cells.every((cell) => /^:?-{1,}:?$/.test(cell));
}

function flushTable(group, tables) {
  if (group.length >= 2 && isTableSeparator(group[1])) {
    tables.push(`${group.length}x${countTableColumns(group[0])}`);
  }
  group.length = 0;
}

/**
 * Parse the Markdown subset used by repository documentation. The pairing
 * gate owns only the structural fields it checks; prose remains free-form.
 * @param {string} source
 */
export function parseMarkdownDocument(source) {
  const errors = [];
  const hadCarriageReturn = source.includes('\r');
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (hadCarriageReturn) errors.push('Use LF line endings.');
  if (!normalized.endsWith('\n') || normalized.endsWith('\n\n')) {
    errors.push('End the file with exactly one trailing newline.');
  }

  const lines = normalized.split('\n');
  const headings = [];
  const codeBlocks = [];
  const tables = [];
  const lists = [];
  const links = [];
  const sections = [{ key: '/', headingDepth: 0, headingText: '', hashLines: [] }];
  const ancestors = [];
  const seenKeys = new Map();
  const tableGroup = [];

  let currentSection = sections[0];
  let currentFence = null;
  let h1Line = null;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const lineNumber = index + 1;

    if (currentFence) {
      const close = line.trim().match(/^(`{3,}|~{3,})$/);
      if (close && close[1][0] === currentFence.character && close[1].length >= currentFence.length) {
        codeBlocks.push({
          info: currentFence.info,
          content: currentFence.content.join('\n'),
          line: currentFence.line,
        });
        currentFence = null;
      } else {
        currentFence.content.push(line);
      }
      continue;
    }

    const openingFence = line.match(FENCE_OPEN);
    if (openingFence) {
      flushTable(tableGroup, tables);
      currentFence = {
        character: openingFence[1][0],
        length: openingFence[1].length,
        info: openingFence[2].trim(),
        content: [],
        line: lineNumber,
      };
      continue;
    }

    if (!line.trim()) {
      flushTable(tableGroup, tables);
      continue;
    }

    if (/[ \t]+$/.test(line)) {
      errors.push(`Line ${lineNumber}: trailing whitespace is not allowed outside fenced code.`);
    }

    const heading = line.match(HEADING);
    if (heading) {
      flushTable(tableGroup, tables);
      const depth = heading[1].length;
      const headingText = heading[2].trim();
      headings.push(depth);
      if (depth === 1 && h1Line === null) h1Line = index;

      while (ancestors.length > 0 && ancestors.at(-1).depth >= depth) ancestors.pop();
      ancestors.push({ depth, slug: slugifyHeading(headingText) });
      const baseKey = `/${ancestors.map((ancestor) => ancestor.slug).join('/')}`;
      const occurrences = seenKeys.get(baseKey) ?? 0;
      seenKeys.set(baseKey, occurrences + 1);
      const key = occurrences === 0 ? baseKey : `${baseKey}~${occurrences + 1}`;
      currentSection = {
        key,
        headingDepth: depth,
        headingText,
        hashLines: [line.trimEnd()],
      };
      sections.push(currentSection);
      continue;
    }

    currentSection.hashLines.push(line.trimEnd());

    const listItem = line.match(LIST_ITEM);
    if (listItem) {
      const indentation = Math.floor(listItem[1].replaceAll('\t', '  ').length / 2);
      const marker = listItem[2];
      const kind = /^\d/.test(marker) ? `ordered:start=${Number.parseInt(marker, 10)}` : 'bullet';
      lists.push(`${indentation}:${kind}`);
    }

    if (line.includes('|')) tableGroup.push(line);
    else flushTable(tableGroup, tables);

    const withoutInlineCode = line.replace(/(`+)([\s\S]*?)\1/g, '');
    for (const match of withoutInlineCode.matchAll(/(?<!!)\[[^\]]*\]\(([^)\n]+)\)/g)) {
      let target = match[1].trim();
      if (target.startsWith('<') && target.endsWith('>')) {
        target = target.slice(1, -1);
      } else {
        target = target.replace(/\s+["'][^"']*["']$/, '');
      }
      links.push({ target, line: lineNumber });
    }
  }

  flushTable(tableGroup, tables);
  if (currentFence) {
    errors.push(`Line ${currentFence.line}: fenced code block is not closed.`);
  }

  return { lines, headings, codeBlocks, tables, lists, links, sections, h1Line, errors };
}

function validateLanguageSwitcher(parsed, sourcePath, side) {
  const { source, zh } = translationPairPaths(sourcePath);
  if (parsed.h1Line === null) {
    return { line: null, errors: ['Add one H1 followed immediately by the language switcher.'] };
  }

  let index = parsed.h1Line + 1;
  while (index < parsed.lines.length && parsed.lines[index].trim() === '') index += 1;
  const expected =
    side === 'en'
      ? `English | [中文](${path.posix.basename(zh)})`
      : `[English](${path.posix.basename(source)}) | 中文`;
  if (index >= parsed.lines.length || parsed.lines[index].trim() !== expected) {
    return {
      line: null,
      errors: [`Line ${index + 1}: the first paragraph after H1 must be the language switcher "${expected}".`],
    };
  }
  return { line: index + 1, errors: [] };
}

function normalizeLinkTarget(root, target, sourcePath, side) {
  const errors = [];
  const trimmed = target.trim();

  if (trimmed.startsWith('#')) return { normalized: trimmed, errors };
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) || trimmed.startsWith('//')) {
    return { normalized: trimmed, errors };
  }

  const suffixIndex = trimmed.search(/[?#]/);
  const rawPath = suffixIndex === -1 ? trimmed : trimmed.slice(0, suffixIndex);
  const suffix = suffixIndex === -1 ? '' : trimmed.slice(suffixIndex);
  if (!rawPath) return { normalized: trimmed, errors };

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch {
    return { normalized: trimmed, errors: [`Link target ${JSON.stringify(trimmed)} has invalid URL encoding.`] };
  }

  const resolved = decodedPath.startsWith('/')
    ? path.posix.normalize(decodedPath.slice(1))
    : path.posix.normalize(path.posix.join(path.posix.dirname(sourcePath), decodedPath));
  if (resolved === '..' || resolved.startsWith('../')) {
    return {
      normalized: trimmed,
      errors: [`Link target ${JSON.stringify(trimmed)} points outside the repository.`],
    };
  }

  let normalizedPath = resolved;
  if (side === 'en') {
    if (resolved.endsWith('.zh.md')) {
      const base = resolved.replace(/\.zh\.md$/, '.md');
      if (isInScopeSource(base)) {
        errors.push(
          `Link target ${JSON.stringify(trimmed)} uses the Chinese locale in an English document; expected ${JSON.stringify(base + suffix)}.`,
        );
      } else {
        errors.push(`Link target ${JSON.stringify(trimmed)} points to a translation outside the paired-document scope.`);
      }
    }
  } else if (resolved.endsWith('.md') && !resolved.endsWith('.zh.md') && isInScopeSource(resolved)) {
    errors.push(
      `Link target ${JSON.stringify(trimmed)} uses the English locale in a Chinese document; expected ${JSON.stringify(resolved.replace(/\.md$/, '.zh.md') + suffix)}.`,
    );
  } else if (resolved.endsWith('.zh.md')) {
    const base = resolved.replace(/\.zh\.md$/, '.md');
    if (isInScopeSource(base)) normalizedPath = base;
    else errors.push(`Link target ${JSON.stringify(trimmed)} points to a translation outside the paired-document scope.`);
  }

  if (!fs.existsSync(path.join(root, resolved))) {
    errors.push(`Link target ${JSON.stringify(trimmed)} does not exist at ${resolved}.`);
  }

  return { normalized: normalizedPath + suffix, errors };
}

function analyzeLinks(parsed, root, sourcePath, side, switcherLine) {
  const targets = [];
  const errors = [];
  for (const link of parsed.links) {
    if (link.line === switcherLine) continue;
    const result = normalizeLinkTarget(root, link.target, sourcePath, side);
    for (const message of result.errors) errors.push(`${sourcePath}:${link.line}: ${message}`);
    targets.push(result.normalized);
  }
  return { targets, errors };
}

function firstStructureDifference(english, chinese) {
  const maxLength = Math.max(english.length, chinese.length);
  for (let index = 0; index < maxLength; index += 1) {
    if (english[index] !== chinese[index]) {
      return {
        index: index + 1,
        english: english[index],
        chinese: chinese[index],
      };
    }
  }
  return undefined;
}

function describeValue(value) {
  if (value === undefined) return 'nothing';
  const json = JSON.stringify(value);
  return json.length > 100 ? `${json.slice(0, 100)}…` : json;
}

function structureErrors(sourcePath, englishParsed, chineseParsed, englishLinks, chineseLinks) {
  const fields = [
    ['heading (depth)', englishParsed.headings, chineseParsed.headings],
    [
      'code block',
      englishParsed.codeBlocks.map((block) => `\`\`\`${block.info}\n${block.content}`),
      chineseParsed.codeBlocks.map((block) => `\`\`\`${block.info}\n${block.content}`),
    ],
    ['table (row x column count)', englishParsed.tables, chineseParsed.tables],
    ['list (indent, kind, ordered start)', englishParsed.lists, chineseParsed.lists],
    ['link target', englishLinks, chineseLinks],
  ];
  const { zh } = translationPairPaths(sourcePath);
  const errors = [];
  for (const [name, english, chinese] of fields) {
    const difference = firstStructureDifference(english, chinese);
    if (difference) {
      errors.push(
        `${sourcePath} ↔ ${zh}: ${name} #${difference.index} differs: ${describeValue(difference.english)} vs ${describeValue(difference.chinese)}.`,
      );
    }
  }
  return errors;
}

/**
 * Hash each heading section's English and Chinese prose blocks. Fenced code is
 * excluded because the structure check already requires it to be identical.
 * @param {string} englishText
 * @param {string} chineseText
 * @param {string} sourcePath
 * @returns {Map<string, { en: string, zh: string }>}
 */
export function computePairingRecord(englishText, chineseText, sourcePath = 'README.md') {
  const english = parseMarkdownDocument(englishText);
  const chinese = parseMarkdownDocument(chineseText);
  const parseErrors = [
    ...english.errors.map((message) => `${sourcePath}: ${message}`),
    ...chinese.errors.map((message) => `${translationPairPaths(sourcePath).zh}: ${message}`),
  ];
  if (parseErrors.length > 0) throw new Error(parseErrors.join(' '));
  if (english.sections.length !== chinese.sections.length) {
    throw new Error(
      `${sourcePath} has ${english.sections.length - 1} heading(s) but ${translationPairPaths(sourcePath).zh} has ${chinese.sections.length - 1}.`,
    );
  }

  const record = new Map();
  for (let index = 0; index < english.sections.length; index += 1) {
    const englishSection = english.sections[index];
    const chineseSection = chinese.sections[index];
    if (englishSection.hashLines.length === 0 && chineseSection.hashLines.length === 0) continue;
    record.set(englishSection.key, {
      en: createHash('sha256').update(englishSection.hashLines.join('\n')).digest('hex').slice(0, 16),
      zh: createHash('sha256').update(chineseSection.hashLines.join('\n')).digest('hex').slice(0, 16),
    });
  }
  return record;
}

/**
 * @param {string} content
 * @returns {Map<string, { en: string, zh: string }> | undefined}
 */
export function parsePairingRecord(content) {
  const lines = content
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((line) => line !== '' && !line.startsWith('#'));
  const record = new Map();
  for (let index = 0; index < lines.length; index += 3) {
    const key = KEY_LINE.exec(lines[index] ?? '')?.[1];
    const english = HASH_LINE.exec(lines[index + 1] ?? '');
    const chinese = HASH_LINE.exec(lines[index + 2] ?? '');
    if (
      key === undefined ||
      record.has(key) ||
      english?.[1] !== 'en' ||
      chinese?.[1] !== 'zh' ||
      !english[2] ||
      !chinese[2]
    ) {
      return undefined;
    }
    record.set(key, { en: english[2], zh: chinese[2] });
  }
  return record;
}

/**
 * @param {string} sourcePath
 * @param {Map<string, { en: string, zh: string }>} record
 * @returns {string}
 */
export function renderPairingRecord(sourcePath, record) {
  return [
    `# Bilingual-pair consistency record for ${path.posix.basename(sourcePath)} (see docs/i18n/README.md).`,
    '# One entry per heading section: SHA-256 prefixes of the English (en) and Chinese (zh) blocks outside fenced code.',
    '# After editing either side, bring the other along and re-record with:',
    `#   npm run i18n:record -- ${sourcePath}`,
    ...[...record].flatMap(([key, hashes]) => [`${key}:`, `  en: ${hashes.en}`, `  zh: ${hashes.zh}`]),
    '',
  ].join('\n');
}

/**
 * @param {Map<string, { en: string, zh: string }>} recorded
 * @param {Map<string, { en: string, zh: string }>} current
 * @returns {string[]}
 */
export function pairingRecordDiff(recorded, current) {
  const messages = [];
  for (const [key, hashes] of current) {
    const confirmed = recorded.get(key);
    if (!confirmed) {
      messages.push(`section ${key} has unconfirmed translated content`);
      continue;
    }
    const sides = ['en', 'zh'].filter((side) => confirmed[side] !== hashes[side]);
    if (sides.length > 0) {
      messages.push(`section ${key} changed since confirmation (${sides.join(', ')})`);
    }
  }
  for (const key of recorded.keys()) {
    if (!current.has(key)) messages.push(`section ${key} is recorded but no longer has translated content`);
  }
  return messages;
}

/**
 * Validate the complete triplet for one in-scope English source.
 * @param {string} root
 * @param {string} sourcePath
 * @returns {string[]}
 */
export function validateBilingualPair(root, sourcePath) {
  const errors = [];
  const { source, zh, meta } = translationPairPaths(sourcePath);
  const absolute = (file) => path.join(root, file);
  const exists = (file) => fs.existsSync(absolute(file)) && fs.statSync(absolute(file)).isFile();

  if (!exists(source)) errors.push(`${source}: English source is missing.`);
  if (!exists(zh)) {
    errors.push(`${zh}: missing Chinese counterpart — a pair merges as ${source}, ${zh}, and ${meta}.`);
  }
  if (!exists(meta)) {
    errors.push(`${meta}: missing consistency record — run npm run i18n:record -- ${source} after both sides are ready.`);
  }
  if (!exists(source) || !exists(zh) || !exists(meta)) return errors;

  const englishText = fs.readFileSync(absolute(source), 'utf8');
  const chineseText = fs.readFileSync(absolute(zh), 'utf8');
  const metaText = fs.readFileSync(absolute(meta), 'utf8');
  const english = parseMarkdownDocument(englishText);
  const chinese = parseMarkdownDocument(chineseText);
  errors.push(...english.errors.map((message) => `${source}: ${message}`));
  errors.push(...chinese.errors.map((message) => `${zh}: ${message}`));

  const englishSwitcher = validateLanguageSwitcher(english, source, 'en');
  const chineseSwitcher = validateLanguageSwitcher(chinese, source, 'zh');
  errors.push(...englishSwitcher.errors.map((message) => `${source}: ${message}`));
  errors.push(...chineseSwitcher.errors.map((message) => `${zh}: ${message}`));

  const englishLinks = analyzeLinks(english, root, source, 'en', englishSwitcher.line);
  const chineseLinks = analyzeLinks(chinese, root, zh, 'zh', chineseSwitcher.line);
  errors.push(...englishLinks.errors, ...chineseLinks.errors);
  errors.push(...structureErrors(source, english, chinese, englishLinks.targets, chineseLinks.targets));

  const recorded = parsePairingRecord(metaText);
  if (recorded === undefined) {
    errors.push(
      `${meta}: malformed consistency record — expected heading key lines followed by 16-hex "en" and "zh" hashes.`,
    );
    return errors;
  }

  try {
    const current = computePairingRecord(englishText, chineseText, source);
    const recordErrors = pairingRecordDiff(recorded, current).map(
      (message) =>
        `${meta}: out of sync — ${message}; bring both sides along and re-record with npm run i18n:record -- ${source}.`,
    );
    errors.push(...recordErrors);
    if (recordErrors.length === 0 && renderPairingRecord(source, current) !== metaText) {
      errors.push(`${meta}: record is not in canonical form — re-record with npm run i18n:record -- ${source}.`);
    }
  } catch (error) {
    errors.push(`${source} ↔ ${zh}: ${error.message}`);
  }

  return errors;
}

/**
 * Discover all in-scope English sources, accounting for repository files.
 * @param {string} root
 * @returns {string[]}
 */
export function collectInScopeSources(root = REPOSITORY_ROOT) {
  return listMarkdownFiles(root).filter(isInScopeSource);
}

/**
 * Validate every pair and reject stray `.zh.md` or `.i18n.yaml` artifacts.
 * @param {string} root
 * @returns {{ sources: string[], errors: string[] }}
 */
export function validateBilingualCorpus(root = REPOSITORY_ROOT) {
  const sources = collectInScopeSources(root);
  const files = listRepositoryFiles(root);
  const errors = [];
  if (sources.length === 0) errors.push('No in-scope bilingual documentation sources were found.');

  for (const source of sources) errors.push(...validateBilingualPair(root, source));

  const artifacts = files.filter((file) => file.endsWith('.zh.md') || file.endsWith('.i18n.yaml'));
  for (const artifact of artifacts) {
    const base = artifact.endsWith('.zh.md')
      ? `${artifact.slice(0, -'.zh.md'.length)}.md`
      : `${artifact.slice(0, -'.i18n.yaml'.length)}.md`;
    if (!isInScopeSource(base)) {
      errors.push(`${artifact}: orphan bilingual artifact outside the paired-document scope.`);
    } else if (!sources.includes(base)) {
      errors.push(`${artifact}: counterpart artifact exists but ${base} is missing.`);
    }
  }

  return { sources, errors };
}

/**
 * Normalize a CLI pair argument (source, Chinese file, record, or bare stem).
 * @param {string} argument
 * @returns {string}
 */
export function normalizePairArgument(argument) {
  const normalized = argument.replaceAll('\\', '/').replace(/^\.\//, '');
  if (normalized.endsWith('.zh.md')) return `${normalized.slice(0, -'.zh.md'.length)}.md`;
  if (normalized.endsWith('.i18n.yaml')) return `${normalized.slice(0, -'.i18n.yaml'.length)}.md`;
  if (normalized.endsWith('.md')) return normalized;
  return `${normalized}.md`;
}

/**
 * Re-record one or all complete pairs after both language sides are updated.
 * @param {string} root
 * @param {string[]} arguments_
 * @returns {{ written: string[], unchanged: string[], skipped: string[], errors: string[] }}
 */
export function recordPairs(root, arguments_) {
  const all = arguments_.includes('--all');
  const named = arguments_.filter((argument) => argument !== '--all');
  const errors = [];
  const written = [];
  const unchanged = [];
  const skipped = [];

  let sources;
  if (all) {
    sources = collectInScopeSources(root);
  } else if (named.length === 0) {
    return {
      written,
      unchanged,
      skipped,
      errors: ['Pass at least one pair path or --all with --write.'],
    };
  } else {
    sources = [...new Set(named.map(normalizePairArgument))];
  }

  for (const source of sources) {
    if (!isInScopeSource(source)) {
      errors.push(`${source}: not an in-scope bilingual documentation source.`);
      continue;
    }
    const { zh, meta } = translationPairPaths(source);
    const sourceFile = path.join(root, source);
    const chineseFile = path.join(root, zh);
    if (!fs.existsSync(sourceFile) || !fs.existsSync(chineseFile)) {
      if (all) {
        skipped.push(source);
        continue;
      }
      errors.push(`${source}: cannot record without both ${source} and ${zh}.`);
      continue;
    }

    try {
      const record = computePairingRecord(
        fs.readFileSync(sourceFile, 'utf8'),
        fs.readFileSync(chineseFile, 'utf8'),
        source,
      );
      const rendered = renderPairingRecord(source, record);
      const metaFile = path.join(root, meta);
      if (fs.existsSync(metaFile) && fs.readFileSync(metaFile, 'utf8') === rendered) {
        unchanged.push(meta);
      } else {
        fs.writeFileSync(metaFile, rendered);
        written.push(meta);
      }
    } catch (error) {
      errors.push(`${source}: cannot record — ${error.message}`);
    }
  }

  return { written, unchanged, skipped, errors };
}
