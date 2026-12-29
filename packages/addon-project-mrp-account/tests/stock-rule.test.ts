import { describe, expect, test } from 'bun:test';

import { prepareMoValsProjectPatch } from '../index';

// Odoo 20 source: odoo-old/addons/project_mrp_account/models/stock_rule.py
// (pinned 67611077d3ee). Pure decision extracted from the source.

describe('prepareMoValsProjectPatch (stock_rule.py:11-15)', () => {
  test('propagates the project id when present', () => {
    expect(prepareMoValsProjectPatch(7n)).toEqual({ project_id: 7n });
    expect(prepareMoValsProjectPatch('p1')).toEqual({ project_id: 'p1' });
  });

  test('omits the project when missing or falsy', () => {
    expect(prepareMoValsProjectPatch(undefined)).toEqual({});
    expect(prepareMoValsProjectPatch(null)).toEqual({});
    expect(prepareMoValsProjectPatch(false)).toEqual({});
  });
});
