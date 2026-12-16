import { describe, expect, test } from 'bun:test';

import {
  buildAnalyticLineValues,
  computeAnalyticEntry,
  shouldRedistributeAnalyticLines,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_account/models/mrp_workorder.py:28-58.
// Odoo cases: test_mrp_account.py:828-843 (analytic distribution on a workcenter)
// and test_analytic_account.py:51-68.

describe('computeAnalyticEntry (mrp_workorder.py:45-51)', () => {
  test('hours are minutes over sixty and the value is negative', () => {
    expect(computeAnalyticEntry(30, 20)).toEqual({ hours: 0.5, value: -10 });
  });

  test('no duration gives no cost', () => {
    expect(computeAnalyticEntry(0, 20)).toEqual({ hours: 0, value: -0 });
  });
});

describe('buildAnalyticLineValues (mrp_workorder.py:28-43)', () => {
  const base = {
    displayName: 'WO/0001',
    amount: -10,
    unitAmount: 0.5,
    accountColumns: { account_id: 7n },
    productId: 3n,
    productUomId: 4n,
    companyId: 1n,
    productionName: 'MO/0001',
    productionState: 'confirmed',
    productionDateFinished: new Date('2026-01-02T03:04:05Z'),
    analyticDate: '2026-01-02',
  };

  test('the line carries the workorder, production and account values', () => {
    expect(buildAnalyticLineValues(base)).toEqual({
      name: '[WC] WO/0001',
      amount: -10,
      unitAmount: 0.5,
      accountColumns: { account_id: 7n },
      productId: 3n,
      productUomId: 4n,
      companyId: 1n,
      ref: 'MO/0001',
      category: 'manufacturing_order',
    });
  });

  test('a done production with a finish date gets the analytic date', () => {
    expect(buildAnalyticLineValues({ ...base, productionState: 'done' }).date).toBe('2026-01-02');
  });

  test('an unfinished production has no date', () => {
    expect(buildAnalyticLineValues(base).date).toBeUndefined();
  });

  test('a done production without a finish date has no date', () => {
    expect(
      buildAnalyticLineValues({
        ...base,
        productionState: 'done',
        productionDateFinished: null,
      }).date,
    ).toBeUndefined();
  });
});

describe('shouldRedistributeAnalyticLines (mrp_workorder.py:53-58)', () => {
  test('an empty distribution and no lines skip', () => {
    expect(shouldRedistributeAnalyticLines(null, [])).toBe(false);
    expect(shouldRedistributeAnalyticLines({}, [])).toBe(false);
  });

  test('a distribution or existing lines trigger', () => {
    expect(shouldRedistributeAnalyticLines({ '7': 100 }, [])).toBe(true);
    expect(shouldRedistributeAnalyticLines({}, [11n])).toBe(true);
  });
});
