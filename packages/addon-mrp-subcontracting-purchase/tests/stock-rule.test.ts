import { describe, expect, test } from 'bun:test';

import { computeSubcontractLeadDays, computeSubcontractNotifiedPartnerIds } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting_purchase/models/stock_rule.py:7-61.
// Odoo case: test_mrp_subcontracting_purchase.py:750-777
// (test_subcontracting_lead_days: total_delay = 10 + 2, then 5 + 6 + 2).

const fallback = { delays: { total_delay: 0, purchase_delay: 0 }, delayDescription: [] };
const base = {
  hasProductBom: true,
  hasBuyRule: true,
  sellerInfo: { delay: 10 },
  hasSubcontractBom: true,
  produceDelay: 3,
  daysToPrepareMo: 4,
  baseDelays: { total_delay: 0, purchase_delay: 0 },
  baseDelayDescription: [],
  extraDelays: { total_delay: 2, purchase_delay: 2 },
  extraDelayDescription: [{ key: 'days_to_purchase', days: 2 }],
  fallback,
  bypassDelayDescription: false,
};

describe('computeSubcontractLeadDays (stock_rule.py:7-54)', () => {
  test('uses vendor lead time when it is at least manufacturing + DTPMO', () => {
    const result = computeSubcontractLeadDays(base);
    expect(result.delays).toEqual({ total_delay: 12, purchase_delay: 12 });
    expect(result.delayDescription).toEqual([
      { key: 'receipt_date', days: 10 },
      { key: 'vendor_lead_time', days: 10 },
      { key: 'days_to_purchase', days: 2 },
    ]);
  });

  test('uses manufacturing lead time plus DTPMO when larger than vendor lead time', () => {
    const result = computeSubcontractLeadDays({
      ...base,
      produceDelay: 5,
      daysToPrepareMo: 6,
    });
    expect(result.delays).toEqual({ total_delay: 13, purchase_delay: 13 });
    expect(result.delayDescription).toEqual([
      { key: 'receipt_date', days: 5 },
      { key: 'manufacturing_lead_time', days: 5 },
      { key: 'production_start_date', days: 6 },
      { key: 'days_to_supply_components', days: 6 },
      { key: 'days_to_purchase', days: 2 },
    ]);
  });

  test('merges all extra delays and keeps descriptions when bypassed', () => {
    const result = computeSubcontractLeadDays({
      ...base,
      extraDelays: { total_delay: 2, purchase_delay: 2, no_vendor_found_delay: 0 },
      bypassDelayDescription: true,
    });
    expect(result.delays).toEqual({
      total_delay: 12,
      purchase_delay: 12,
      no_vendor_found_delay: 0,
    });
    expect(result.delayDescription).toEqual([{ key: 'days_to_purchase', days: 2 }]);
  });

  test('falls back to super without a BoM, buy rule, seller or subcontract BoM', () => {
    for (const override of [
      { hasProductBom: false },
      { hasBuyRule: false },
      { sellerInfo: null },
      { hasSubcontractBom: false },
    ]) {
      expect(computeSubcontractLeadDays({ ...base, ...override })).toEqual(fallback);
    }
  });
});

describe('computeSubcontractNotifiedPartnerIds (stock_rule.py:56-61)', () => {
  test('unions responsible and PO user partners without duplicates', () => {
    expect(computeSubcontractNotifiedPartnerIds(1n, 2n)).toEqual([1n, 2n]);
    expect(computeSubcontractNotifiedPartnerIds(1n, 1n)).toEqual([1n]);
    expect(computeSubcontractNotifiedPartnerIds(null, 2n)).toEqual([2n]);
    expect(computeSubcontractNotifiedPartnerIds(null, null)).toEqual([]);
  });
});
