import { describe, expect, test } from 'bun:test';

import { computeConfirmContext, computeDescriptiveFields } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_product_expiry/wizard/confirm_expiry.py
// (pinned 67611077d3ee), lines cited per describe.

describe('computeDescriptiveFields (_compute_descriptive_fields, :14-33)', () => {
  test('without a production and a workorder the base compute runs', () => {
    expect(
      computeDescriptiveFields({
        productionIds: [],
        workorderId: null,
        lotIds: [11n, 12n],
        lotProductDisplayName: null,
        lotName: null,
      }),
    ).toBeNull();
  });

  test('several lots on a production are listed', () => {
    expect(
      computeDescriptiveFields({
        productionIds: [3n],
        workorderId: null,
        lotIds: [11n, 12n],
        lotProductDisplayName: 'Apple',
        lotName: 'expired-apple-lot-01',
      }),
    ).toEqual({ showLots: true, description: { kind: 'multiple-lots' } });
  });

  test('one lot writes its product and lot name', () => {
    expect(
      computeDescriptiveFields({
        productionIds: [3n],
        workorderId: null,
        lotIds: [11n],
        lotProductDisplayName: 'Apple',
        lotName: 'expired-apple-lot-01',
      }),
    ).toEqual({
      showLots: false,
      description: {
        kind: 'single-lot',
        productName: 'Apple',
        lotName: 'expired-apple-lot-01',
      },
    });
  });

  test('a workorder alone selects the same branch', () => {
    expect(
      computeDescriptiveFields({
        productionIds: [],
        workorderId: 5n,
        lotIds: [11n, 12n],
        lotProductDisplayName: null,
        lotName: null,
      }),
    ).toEqual({ showLots: true, description: { kind: 'multiple-lots' } });
  });

  test('no lot leaves the single-lot names empty', () => {
    expect(
      computeDescriptiveFields({
        productionIds: [3n],
        workorderId: null,
        lotIds: [],
        lotProductDisplayName: null,
        lotName: null,
      }),
    ).toEqual({
      showLots: false,
      description: { kind: 'single-lot', productName: null, lotName: null },
    });
  });
});

describe('computeConfirmContext (confirm_produce :35-38, confirm_workorder :40-43)', () => {
  test('skip_expired is set and default_lot_ids is removed', () => {
    expect(
      computeConfirmContext({
        active_id: 7,
        default_lot_ids: [[6, 0, [11n]]],
        default_production_ids: [3n],
      }),
    ).toEqual({ active_id: 7, skip_expired: true, default_production_ids: [3n] });
  });

  test('the input context is not mutated', () => {
    const context = { default_lot_ids: [[6, 0, [11n]]] };
    computeConfirmContext(context);
    expect(context).toEqual({ default_lot_ids: [[6, 0, [11n]]] });
  });

  // Odoo's dict.pop would raise a KeyError here; the port removes only when present.
  test('a context without default_lot_ids is accepted', () => {
    expect(computeConfirmContext({ active_id: 7 })).toEqual({ active_id: 7, skip_expired: true });
  });
});
