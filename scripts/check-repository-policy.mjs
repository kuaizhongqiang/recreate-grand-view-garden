import process from 'node:process';
import { validateRepository } from './repository-policy.mjs';

const failures = validateRepository();

if (failures.length > 0) {
  console.error(`Repository policy check failed with ${failures.length} error(s):`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exitCode = 1;
} else {
  console.log('Repository policy check passed: governance files, skills, license, and workflow pins are valid.');
}
