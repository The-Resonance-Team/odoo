import { expect, test } from 'bun:test';

import * as entry from '../index';

// Pinned Odoo 20 source: odoo-old/addons/mrp_subcontracting_repair/ at
// commit 67611077d3ee (i18n files only; no Python/JS or tests).
test('pinned addon has no pure behavior to export', () => {
  expect(Object.keys(entry)).toEqual([]);
});
