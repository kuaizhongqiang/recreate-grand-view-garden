import process from 'node:process';
import { validateDataset } from './asset-data.mjs';

const errors = validateDataset();

if (errors.length > 0) {
  console.error(`Asset data check failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exitCode = 1;
} else {
  console.log(
    'Asset data check passed: catalog, code registry, collation candidates, placement seeds, evidence pointers, coordinates, and opening fit rules are valid.',
  );
}
