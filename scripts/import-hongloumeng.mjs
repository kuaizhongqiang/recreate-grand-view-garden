import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const REPOSITORY_ROOT = fileURLToPath(new URL('../', import.meta.url));
const UPSTREAM_REPOSITORY = 'https://github.com/franksong2702/hongloumeng-wiki';
const UPSTREAM_COMMIT = '5f790680e11c06ac66b743cd832462464eda2733';
const UPSTREAM_TEXT_PATH = 'texts/traditional';
const OUTPUT_DIRECTORY = path.join(REPOSITORY_ROOT, 'data/literature/hongloumeng');
const CHAPTER_DIRECTORY = path.join(OUTPUT_DIRECTORY, 'chapters');
const EXPECTED_CHAPTER_COUNT = 120;
const CHAPTER_FILE_PATTERN = /^第(\d{3})回\.md$/u;
const TRAILING_NOTICE_PATTERN =
  /\n+(?:(?:註釋|注释)\n+)?此清朝作品在全世界都属于公有领域，[^\n]*\n+Public domainPublic domainfalsefalse\s*$/u;
const REPEATED_HEADING_PATTERN = /^第[^\n]{1,24}回\s+\S/u;

const usage = `Usage:
  node scripts/import-hongloumeng.mjs --source <path-to-hongloumeng-wiki-checkout>

The source checkout must be at commit ${UPSTREAM_COMMIT}. The importer reads
texts/traditional, validates all 120 chapters, and rewrites data/literature/hongloumeng.
`;

function fail(message) {
  console.error(`hongloumeng import failed: ${message}`);
  process.exit(1);
}

function parseArguments() {
  const arguments_ = process.argv.slice(2);
  const sourceIndex = arguments_.indexOf('--source');
  if (sourceIndex === -1 || !arguments_[sourceIndex + 1]) {
    console.error(usage);
    process.exit(2);
  }
  if (arguments_.length !== 2) fail(`unexpected arguments. ${usage}`);
  return path.resolve(arguments_[sourceIndex + 1]);
}

function readFrontMatter(source, fileName) {
  const match = source.match(/^---\n([\s\S]*?)\n---\n/u);
  if (!match) fail(`${fileName}: missing YAML front matter.`);
  return match[1];
}

function parseFrontMatterField(frontMatter, fileName, field) {
  const quoted = frontMatter.match(new RegExp(`^${field}: "(.*)"$`, 'mu'));
  if (!quoted) fail(`${fileName}: missing quoted "${field}" front matter field.`);
  return quoted[1];
}

function parseChapter(fileName, upstreamPath) {
  const descriptor = fileName.match(CHAPTER_FILE_PATTERN);
  if (!descriptor) fail(`${fileName}: expected 第NNN回.md.`);

  const number = Number(descriptor[1]);
  const raw = fs
    .readFileSync(upstreamPath, 'utf8')
    .replace(/^\uFEFF/u, '')
    .replace(/\r\n?/gu, '\n');
  const frontMatter = readFrontMatter(raw, fileName);
  const frontMatterTitle = parseFrontMatterField(frontMatter, fileName, 'title');
  const frontMatterNumber = parseFrontMatterField(frontMatter, fileName, 'chapter_number');
  const sourceLine = frontMatter.match(/^sources: (\[.*\])$/mu);
  if (!sourceLine) fail(`${fileName}: missing sources list.`);

  let sources;
  try {
    sources = JSON.parse(sourceLine[1]);
  } catch {
    fail(`${fileName}: sources is not valid JSON.`);
  }
  if (!Array.isArray(sources) || sources.length !== 1 || typeof sources[0] !== 'string') {
    fail(`${fileName}: expected exactly one source URL.`);
  }
  if (frontMatterNumber !== descriptor[1] || number !== Number(frontMatterNumber)) {
    fail(`${fileName}: chapter_number does not match the file name.`);
  }
  if (!/^script: traditional$/mu.test(frontMatter)) {
    fail(`${fileName}: expected script: traditional.`);
  }

  let body = raw.slice(raw.indexOf('\n---\n') + '\n---\n'.length).replace(/^\n+/u, '');
  const headingMatch = body.match(/^#\s+(.+?)\s*$/mu);
  if (!headingMatch) fail(`${fileName}: missing chapter heading.`);
  const title = headingMatch[1].trim();
  if (title !== frontMatterTitle) {
    fail(`${fileName}: front matter title and H1 heading differ.`);
  }
  body = body.replace(/^#\s+.+?\s*$\n?/mu, '');

  let lines = body.split('\n');
  let lineIndex = 0;
  while (lineIndex < lines.length && lines[lineIndex].trim() === '') lineIndex += 1;
  if (lines[lineIndex]?.startsWith('>')) {
    while (lineIndex < lines.length && (lines[lineIndex].startsWith('>') || lines[lineIndex].trim() === '')) {
      lineIndex += 1;
    }
    lines = lines.slice(lineIndex);
    body = lines.join('\n');
  }

  body = body.replace(TRAILING_NOTICE_PATTERN, '').trim();
  if (!body) fail(`${fileName}: empty prose after removing presentation wrapping.`);
  if (TRAILING_NOTICE_PATTERN.test(body)) fail(`${fileName}: trailing source notice was not fully removed.`);

  const paragraphs = body
    .split(/\n{2,}/u)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  if (paragraphs.length > 0 && REPEATED_HEADING_PATTERN.test(paragraphs[0])) {
    paragraphs.shift();
  }
  if (paragraphs.length === 0) fail(`${fileName}: no paragraphs after removing the repeated heading.`);
  if (paragraphs.some((paragraph) => paragraph.includes('[[') || paragraph.includes(']]'))) {
    fail(`${fileName}: wiki link syntax remains in the prose.`);
  }
  if (paragraphs.some((paragraph) => paragraph.includes('Public domainPublic domainfalsefalse'))) {
    fail(`${fileName}: source notice remains in the prose.`);
  }

  const text = paragraphs.join('\n\n');
  return {
    record: {
      id: `chapter-${descriptor[1]}`,
      number,
      title,
      script: 'Hant',
      language: 'zh-Hant',
      sourceId: 'source-wikisource-hongloumeng',
      sourceUrl: sources[0],
      paragraphs,
      characterCount: [...text.replace(/\s/gu, '')].length,
      sha256: createHash('sha256').update(text, 'utf8').digest('hex'),
    },
    upstreamPath: `texts/traditional/${fileName}`,
    text,
  };
}

function verifyUpstreamCommit(sourceRoot) {
  let head;
  try {
    head = execFileSync('git', ['-C', sourceRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    fail(`could not read git HEAD from ${sourceRoot}.`);
  }
  if (head !== UPSTREAM_COMMIT) {
    fail(`upstream checkout must be at ${UPSTREAM_COMMIT}, found ${head}.`);
  }
}

function main() {
  const sourceRoot = parseArguments();
  verifyUpstreamCommit(sourceRoot);
  const textDirectory = path.join(sourceRoot, UPSTREAM_TEXT_PATH);
  if (!fs.existsSync(textDirectory)) fail(`missing ${textDirectory}.`);

  const files = fs
    .readdirSync(textDirectory)
    .filter((name) => name.endsWith('.md'))
    .sort((left, right) => left.localeCompare(right, 'en'));
  if (files.length !== EXPECTED_CHAPTER_COUNT) {
    fail(`expected ${EXPECTED_CHAPTER_COUNT} chapter files, found ${files.length}.`);
  }

  const chapters = files.map((fileName, index) => {
    const parsed = parseChapter(fileName, path.join(textDirectory, fileName));
    if (parsed.record.number !== index + 1) {
      fail(`${fileName}: expected chapter number ${index + 1}, found ${parsed.record.number}.`);
    }
    return parsed;
  });

  fs.mkdirSync(CHAPTER_DIRECTORY, { recursive: true });
  for (const chapter of chapters) {
    const fileName = `${String(chapter.record.number).padStart(3, '0')}.json`;
    fs.writeFileSync(path.join(CHAPTER_DIRECTORY, fileName), `${JSON.stringify(chapter.record, null, 2)}\n`, 'utf8');
  }

  const allText = chapters.map((chapter) => chapter.text).join('\n\n');
  const manifest = {
    schemaVersion: 1,
    id: 'dream-of-the-red-chamber',
    title: '紅樓夢',
    language: 'zh-Hant',
    script: 'Hant',
    chapterCount: chapters.length,
    paragraphCount: chapters.reduce((total, chapter) => total + chapter.record.paragraphs.length, 0),
    characterCount: chapters.reduce((total, chapter) => total + chapter.record.characterCount, 0),
    textSha256: createHash('sha256').update(allText, 'utf8').digest('hex'),
    source: {
      kind: 'github',
      repository: UPSTREAM_REPOSITORY,
      commit: UPSTREAM_COMMIT,
      path: UPSTREAM_TEXT_PATH,
      originalSource: 'https://zh.wikisource.org/wiki/%E7%B4%85%E6%A8%93%E5%A4%A2',
      license: 'Public domain',
      upstreamRightsNote:
        'The upstream README states that the original text comes from Wikisource and is public domain; the wiki structure, compilation, and AI illustrations are CC BY 4.0. This import uses only the public-domain original text files under texts/traditional.',
    },
    editionNote:
      'The importer preserves the upstream traditional-script prose, including internal character variants and punctuation. It is a working transcription, not a newly collated critical edition.',
    transformations: [
      'Removed YAML front matter.',
      'Used the H1 chapter title as the canonical chapter title and removed the H1 from the prose.',
      'Removed the leading wiki navigation blockquote.',
      'Removed a repeated chapter-heading paragraph at the start of the prose when present.',
      'Removed the trailing Wikisource public-domain notice and its preceding note heading when present.',
      'Normalized blank lines into a paragraph array; preserved paragraph wording and punctuation.',
    ],
    metrics: {
      characterCount: 'Unicode code points after removing whitespace, including punctuation.',
      textSha256: 'SHA-256 of chapter prose joined with two newlines in chapter order; titles are excluded.',
      chapterSha256: 'SHA-256 of paragraphs joined with two newlines; titles are excluded.',
    },
    chapters: chapters.map((chapter) => ({
      id: chapter.record.id,
      number: chapter.record.number,
      title: chapter.record.title,
      path: `chapters/${String(chapter.record.number).padStart(3, '0')}.json`,
      upstreamPath: chapter.upstreamPath,
      sourceUrl: chapter.record.sourceUrl,
      paragraphCount: chapter.record.paragraphs.length,
      characterCount: chapter.record.characterCount,
      sha256: chapter.record.sha256,
    })),
  };

  fs.writeFileSync(path.join(OUTPUT_DIRECTORY, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(
    `Imported ${manifest.chapterCount} chapters, ${manifest.paragraphCount} paragraphs, ${manifest.characterCount} non-whitespace characters.`,
  );
  console.log(`Manifest: ${path.relative(REPOSITORY_ROOT, path.join(OUTPUT_DIRECTORY, 'manifest.json'))}`);
}

main();
