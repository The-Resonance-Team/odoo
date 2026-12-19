import { describe, expect, test } from 'bun:test';

import { computeMergeIapEnrichDone } from '../index';

// Odoo 20 source: odoo-old/addons/crm_iap_enrich/models/crm_lead.py:209-213,
// with tests/test_crm_lead_merge.py.

describe('computeMergeIapEnrichDone', () => {
  test('is true when at least one merged lead is enriched', () => {
    expect(
      computeMergeIapEnrichDone([
        { iapEnrichDone: false },
        { iapEnrichDone: true },
        { iapEnrichDone: false },
      ]),
    ).toBe(true);
  });

  test('is false when none is enriched', () => {
    expect(computeMergeIapEnrichDone([{ iapEnrichDone: false }, { iapEnrichDone: false }])).toBe(
      false,
    );
  });

  test('empty any is false', () => {
    expect(computeMergeIapEnrichDone([])).toBe(false);
  });
});
