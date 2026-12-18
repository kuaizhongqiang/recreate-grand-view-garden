import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {
  REPOSITORY_ROOT,
  collectInScopeSources,
  recordPairs,
  translationPairPaths,
  validateBilingualCorpus,
  validateBilingualPair,
} from './bilingual-docs.mjs';

const arguments_ = process.argv.slice(2);
const help = `Usage:
  node scripts/check-bilingual-docs.mjs
      Validate all in-scope English/Chinese pairs and their consistency records.
  node scripts/check-bilingual-docs.mjs --list
      Report ok, out-of-sync, or missing for every in-scope pair.
  node scripts/check-bilingual-docs.mjs --write <file...>
      Re-record named pairs. Accepts the English .md, Chinese .zh.md, .i18n.yaml, or a bare stem.
  node scripts/check-bilingual-docs.mjs --write --all
      Re-record every complete in-scope pair.`;

if (arguments_.includes('--help') || arguments_.includes('-h')) {
  console.log(help);
  process.exit(0);
}

if (arguments_.includes('--write')) {
  const recordArguments = arguments_.filter((argument) => argument !== '--write');
  const result = recordPairs(REPOSITORY_ROOT, recordArguments);
  if (result.errors.length > 0) {
    console.error('Bilingual pairing record failed:');
    for (const error of result.errors) console.error(`  - ${error}`);
    process.exitCode = 1;
  } else {
    for (const file of result.written) console.log(`recorded  ${file}`);
    for (const file of result.unchanged) console.log(`unchanged ${file}`);
    for (const file of result.skipped) console.log(`skipped   ${file} (missing counterpart)`);
    console.log(
      `Bilingual pairing records: ${result.written.length} written, ${result.unchanged.length} unchanged, ${result.skipped.length} skipped. Run npm run check:docs to validate.`,
    );
  }
} else if (arguments_.includes('--list')) {
  const sources = collectInScopeSources(REPOSITORY_ROOT);
  const counts = { ok: 0, 'out-of-sync': 0, missing: 0 };
  for (const source of sources) {
    const { zh, meta } = translationPairPaths(source);
    let status = 'ok';
    if (
      !fs.existsSync(path.join(REPOSITORY_ROOT, zh)) ||
      !fs.existsSync(path.join(REPOSITORY_ROOT, meta))
    ) {
      status = 'missing';
    } else if (validateBilingualPair(REPOSITORY_ROOT, source).length > 0) {
      status = 'out-of-sync';
    }
    counts[status] += 1;
    console.log(`${status.padEnd(11)} ${source}`);
  }
  console.log(
    `Bilingual pairing status: ${counts.ok} ok, ${counts['out-of-sync']} out-of-sync, ${counts.missing} missing (of ${sources.length} in scope).`,
  );
} else if (arguments_.length > 0) {
  console.error(`Unknown argument(s): ${arguments_.join(' ')}\n\n${help}`);
  process.exitCode = 2;
} else {
  const { sources, errors } = validateBilingualCorpus(REPOSITORY_ROOT);
  if (errors.length > 0) {
    console.error(`Bilingual pairing check failed with ${errors.length} error(s):`);
    for (const error of errors) console.error(`  - ${error}`);
    process.exitCode = 1;
  } else {
    console.log(
      `Bilingual pairing check passed for ${sources.length} pair(s); each pair has .md, .zh.md, and .i18n.yaml.`,
    );
  }
}
