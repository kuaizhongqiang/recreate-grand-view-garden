import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {
  listMarkdownFiles,
  REPOSITORY_ROOT,
  validateBilingualMarkdown,
} from './bilingual-docs.mjs';

const files = listMarkdownFiles(REPOSITORY_ROOT);
const failures = [];

if (files.length === 0) {
  failures.push('No Markdown documentation files were found.');
}

for (const file of files) {
  const source = fs.readFileSync(path.join(REPOSITORY_ROOT, file), 'utf8');
  failures.push(...validateBilingualMarkdown(source, file));
}

if (failures.length > 0) {
  console.error(`Bilingual documentation check failed with ${failures.length} error(s):`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`Bilingual documentation check passed for ${files.length} Markdown file(s).`);
}
