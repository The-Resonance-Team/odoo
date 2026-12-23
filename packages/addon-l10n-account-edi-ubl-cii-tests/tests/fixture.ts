import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Read one XML fixture copied from the Odoo 20 addon's tests/test_files. */
export function readFixture(path: string): string {
  return readFileSync(join(import.meta.dir, 'fixtures', path), 'utf8');
}
