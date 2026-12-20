// Node 22.18+ — also usable for manual resubmission after a D1 edit.
import { submitChanges } from '../src/indexnow.ts';

const ids = process.argv.slice(2).map(Number);
if (!ids.length || ids.some(id => !Number.isSafeInteger(id) || id <= 0)) {
  throw new Error('Usage: node tools/indexnow.mjs <published-id> [...]');
}
await submitChanges(ids);
