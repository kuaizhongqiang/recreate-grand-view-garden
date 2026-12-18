import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const corpusDirectory = path.join(ROOT, 'data/literature/hongloumeng');
const manifest = JSON.parse(fs.readFileSync(path.join(corpusDirectory, 'manifest.json'), 'utf8'));

function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

test('the Hongloumeng corpus records a pinned, public-domain source and controlled transformations', () => {
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.id, 'dream-of-the-red-chamber');
  assert.equal(manifest.title, '紅樓夢');
  assert.equal(manifest.language, 'zh-Hant');
  assert.equal(manifest.script, 'Hant');
  assert.equal(manifest.chapterCount, 120);
  assert.equal(manifest.source.repository, 'https://github.com/franksong2702/hongloumeng-wiki');
  assert.equal(manifest.source.commit, '5f790680e11c06ac66b743cd832462464eda2733');
  assert.equal(manifest.source.path, 'texts/traditional');
  assert.equal(manifest.source.license, 'Public domain');
  assert.match(manifest.source.originalSource, /^https:\/\/zh\.wikisource\.org\//u);
  assert.ok(manifest.transformations.length >= 5);
  assert.ok(manifest.editionNote.length > 40);
});

test('all 120 chapters are contiguous, non-empty traditional-script prose with verified checksums', () => {
  const files = fs.readdirSync(path.join(corpusDirectory, 'chapters')).filter((name) => name.endsWith('.json')).sort();
  assert.equal(files.length, 120);
  assert.deepEqual(files, Array.from({ length: 120 }, (_, index) => `${String(index + 1).padStart(3, '0')}.json`));
  assert.equal(manifest.chapters.length, 120);

  const texts = [];
  let paragraphCount = 0;
  let characterCount = 0;
  for (const [index, file] of files.entries()) {
    const chapter = JSON.parse(fs.readFileSync(path.join(corpusDirectory, 'chapters', file), 'utf8'));
    const number = index + 1;
    const padded = String(number).padStart(3, '0');
    const descriptor = manifest.chapters[index];
    assert.equal(chapter.id, `chapter-${padded}`);
    assert.equal(chapter.number, number);
    assert.equal(chapter.script, 'Hant');
    assert.equal(chapter.language, 'zh-Hant');
    assert.equal(chapter.sourceId, 'source-wikisource-hongloumeng');
    assert.match(decodeURIComponent(chapter.sourceUrl), new RegExp(`/第${padded}回$`, 'u'));
    assert.ok(typeof chapter.title === 'string' && chapter.title.startsWith('第'));
    assert.ok(Array.isArray(chapter.paragraphs) && chapter.paragraphs.length > 0);
    assert.ok(chapter.paragraphs.every((paragraph) => typeof paragraph === 'string' && paragraph.trim().length > 0));
    assert.ok(!chapter.paragraphs.some((paragraph) => paragraph.includes('[[') || paragraph.includes(']]')));
    assert.ok(!chapter.paragraphs.some((paragraph) => paragraph.includes('Public domainPublic domainfalsefalse')));
    assert.equal(chapter.paragraphs[0].startsWith('---'), false);
    assert.equal(descriptor.id, chapter.id);
    assert.equal(descriptor.number, number);
    assert.equal(descriptor.title, chapter.title);
    assert.equal(descriptor.path, `chapters/${file}`);
    assert.equal(descriptor.sourceUrl, chapter.sourceUrl);
    assert.equal(descriptor.upstreamPath, `texts/traditional/第${padded}回.md`);
    assert.equal(descriptor.paragraphCount, chapter.paragraphs.length);
    assert.equal(descriptor.characterCount, chapter.characterCount);

    const text = chapter.paragraphs.join('\n\n');
    assert.equal(chapter.paragraphs.length, descriptor.paragraphCount);
    assert.equal([...text.replace(/\s/gu, '')].length, chapter.characterCount);
    assert.equal(sha256(text), chapter.sha256);
    assert.equal(descriptor.sha256, chapter.sha256);
    texts.push(text);
    paragraphCount += chapter.paragraphs.length;
    characterCount += chapter.characterCount;
  }
  assert.equal(manifest.paragraphCount, paragraphCount);
  assert.equal(manifest.characterCount, characterCount);
  assert.equal(manifest.textSha256, sha256(texts.join('\n\n')));
});

test('the narrative catalog schema covers the startup entities and ships an empty instance', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/schema/narrative-catalog.schema.json'), 'utf8'));
  const empty = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/schema/empty-catalog.json'), 'utf8'));
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.deepEqual(schema.required, [
    'schemaVersion',
    'work',
    'sources',
    'chapters',
    'characters',
    'relationships',
    'locations',
    'events',
    'scenes',
  ]);
  for (const definition of [
    'SourceRef',
    'Source',
    'Chapter',
    'Character',
    'Relationship',
    'Location',
    'Event',
    'StoryTime',
    'Scene',
    'SceneAnchor',
    'NameVariant',
  ]) {
    assert.ok(schema.$defs[definition], `missing schema definition: ${definition}`);
  }
  assert.equal(empty.schemaVersion, 1);
  assert.equal(empty.work.id, 'work-dream-of-the-red-chamber');
  for (const collection of ['sources', 'chapters', 'characters', 'relationships', 'locations', 'events', 'scenes']) {
    assert.ok(Array.isArray(empty[collection]), collection);
    assert.equal(empty[collection].length, 0, collection);
  }
  assert.equal(schema.$defs.Event.properties.timelinePosition.minimum, 1);
  assert.ok(schema.$defs.Event.required.includes('storyTime'));
  assert.ok(schema.$defs.SceneAnchor.properties.kind.enum.includes('interaction'));
  assert.ok(schema.$defs.SceneAnchor.properties.kind.enum.includes('trigger'));
});
