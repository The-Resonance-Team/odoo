import { describe, expect, test } from 'bun:test';

import {
  computeSubcontractExtraCostValuation,
  isPurchaseReturnWithSubcontractReturn,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting_purchase/models/stock_move.py:10-42.

const receipt = {
  id: 1n,
  state: 'done',
  isSubcontract: true,
  hasPurchaseLine: true,
  createDate: new Date(0),
};
const base = {
  superValuation: { value: 100, quantity: 1, description: 'super' },
  hasProduction: true,
  lastReceipt: receipt as typeof receipt | null,
  billValuation: { value: 60, quantity: 1 },
  quotationValuation: { value: 0, quantity: 0 },
  oldExtraCost: 0,
  quantity: 1,
  costMethod: 'fifo' as const,
  standardPrice: 100,
};

describe('isPurchaseReturnWithSubcontractReturn (stock_move.py:10-12)', () => {
  test('returns true for a subcontract return even when super is false', () => {
    expect(isPurchaseReturnWithSubcontractReturn(false, true)).toBe(true);
    expect(isPurchaseReturnWithSubcontractReturn(true, false)).toBe(true);
    expect(isPurchaseReturnWithSubcontractReturn(false, false)).toBe(false);
  });
});

describe('computeSubcontractExtraCostValuation (stock_move.py:14-42)', () => {
  test('keeps super valuation without a production or a subcontract receipt', () => {
    expect(computeSubcontractExtraCostValuation({ ...base, hasProduction: false })).toEqual(
      base.superValuation,
    );
    expect(computeSubcontractExtraCostValuation({ ...base, lastReceipt: null })).toEqual(
      base.superValuation,
    );
  });

  test('keeps super valuation when the bill and quotation both have zero value', () => {
    expect(
      computeSubcontractExtraCostValuation({
        ...base,
        billValuation: { value: 0, quantity: 0 },
        quotationValuation: { value: 0, quantity: 0 },
      }),
    ).toEqual(base.superValuation);
  });

  test('values only the subcontracting cost difference for FIFO/AVCO', () => {
    expect(computeSubcontractExtraCostValuation(base)).toEqual({ value: 60, quantity: 0 });
    expect(computeSubcontractExtraCostValuation({ ...base, oldExtraCost: 50 })).toEqual({
      value: 10,
      quantity: 0,
    });
  });

  test('adds the standard price and full valued quantity for standard cost', () => {
    expect(computeSubcontractExtraCostValuation({ ...base, costMethod: 'standard' })).toEqual({
      value: 160,
      quantity: 1,
    });
  });

  test('splits bill and quotation values and lets the caller build the description', () => {
    const result = computeSubcontractExtraCostValuation({
      ...base,
      quantity: 2,
      billValuation: { value: 100, quantity: 1 },
      quotationValuation: { value: 60, quantity: 1 },
      oldExtraCost: 10,
      unitName: 'Units',
      productionDisplayName: 'MO001',
      describe: ({ value, quantity, unitName, productionDisplayName }) =>
        `${value} for ${quantity} ${unitName} from ${productionDisplayName}`,
    });
    expect(result).toEqual({ value: 140, quantity: 0, description: '140 for 2 Units from MO001' });
  });
});
