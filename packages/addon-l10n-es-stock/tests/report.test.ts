import { describe, expect, test } from 'bun:test';

import { pickingConsigneeId, planDecaReport, type DecaReportPicking } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_es_stock/report/report_picking_deca.py
// :11-24 (_get_report_values and _get_destination_key). The per-group
// _get_pickings_data call is inherited from report.stock_fleet.report_cmr.
// l10n_es_stock ships no Odoo tests.

function picking(overrides: Partial<DecaReportPicking> & { id: bigint }): DecaReportPicking {
  return {
    pickingTypeCode: 'outgoing',
    partnerId: 10n,
    sale: null,
    ...overrides,
  };
}

describe('pickingConsigneeId (_get_destination_key, :16-18)', () => {
  test('without a sale the consignee is the picking partner', () => {
    expect(pickingConsigneeId(picking({ id: 1n, partnerId: 10n }))).toBe(10n);
  });

  test('with a sale the consignee is the sale partner', () => {
    expect(pickingConsigneeId(picking({ id: 1n, partnerId: 10n, sale: { partnerId: 20n } }))).toBe(
      20n,
    );
  });

  test('a sale without a partner is not the picking partner fallback', () => {
    expect(
      pickingConsigneeId(picking({ id: 1n, partnerId: 10n, sale: { partnerId: null } })),
    ).toBeNull();
  });
});

describe('planDecaReport (_get_report_values, :11-24)', () => {
  test('only outgoing pickings are documented', () => {
    const plan = planDecaReport([
      picking({ id: 1n }),
      picking({ id: 2n, pickingTypeCode: 'incoming' }),
      picking({ id: 3n, pickingTypeCode: 'internal' }),
    ]);
    expect(plan.docs).toEqual([1n]);
    expect(plan.destinations).toEqual([{ partnerId: 10n, consigneeId: 10n, pickingIds: [1n] }]);
  });

  test('pickings sharing the destination key are grouped in first-seen order', () => {
    const plan = planDecaReport([
      picking({ id: 3n, partnerId: 10n }),
      picking({ id: 1n, partnerId: 20n }),
      picking({ id: 2n, partnerId: 10n }),
    ]);
    expect(plan.destinations).toEqual([
      { partnerId: 10n, consigneeId: 10n, pickingIds: [3n, 2n] },
      { partnerId: 20n, consigneeId: 20n, pickingIds: [1n] },
    ]);
  });

  test('the same partner with different consignees makes separate groups', () => {
    const plan = planDecaReport([
      picking({ id: 1n, partnerId: 10n, sale: { partnerId: 20n } }),
      picking({ id: 2n, partnerId: 10n }),
      picking({ id: 3n, partnerId: 10n, sale: { partnerId: 20n } }),
    ]);
    expect(plan.destinations).toEqual([
      { partnerId: 10n, consigneeId: 20n, pickingIds: [1n, 3n] },
      { partnerId: 10n, consigneeId: 10n, pickingIds: [2n] },
    ]);
  });

  test('a no-partner picking groups on its null key', () => {
    const plan = planDecaReport([picking({ id: 1n, partnerId: null })]);
    expect(plan.destinations).toEqual([{ partnerId: null, consigneeId: null, pickingIds: [1n] }]);
  });

  test('browse(docids) deduplicates and keeps the id order', () => {
    const plan = planDecaReport([picking({ id: 2n }), picking({ id: 1n }), picking({ id: 2n })]);
    expect(plan.docs).toEqual([2n, 1n]);
    expect(plan.destinations).toEqual([{ partnerId: 10n, consigneeId: 10n, pickingIds: [2n, 1n] }]);
  });
});
