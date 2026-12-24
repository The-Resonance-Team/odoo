import { describe, expect, test } from 'bun:test';

import { computeSubcontractExtraCost } from '../index';

describe('computeSubcontractExtraCost (mrp_production.py:10-25)', () => {
  test('non-subcontract reception returns null (no override)', () => {
    expect(
      computeSubcontractExtraCost({
        isSubcontract: false,
        quantity: 1,
        billValue: 0,
        poValue: 0,
        supplierPrice: null,
        priceUnit: 30,
      }),
    ).toBeNull();
  });

  test('subcontract with no bill/po value uses supplier price', () => {
    expect(
      computeSubcontractExtraCost({
        isSubcontract: true,
        quantity: 1,
        billValue: 0,
        poValue: 0,
        supplierPrice: 30,
        priceUnit: 99,
      }),
    ).toBe(30);
  });

  test('subcontract with no bill/po value and no supplier price falls back to price unit', () => {
    expect(
      computeSubcontractExtraCost({
        isSubcontract: true,
        quantity: 1,
        billValue: 0,
        poValue: 0,
        supplierPrice: null,
        priceUnit: 30,
      }),
    ).toBe(30);
  });

  test('subcontract with no bill/po value and falsy supplier price falls back to price unit', () => {
    expect(
      computeSubcontractExtraCost({
        isSubcontract: true,
        quantity: 1,
        billValue: 0,
        poValue: 0,
        supplierPrice: 0,
        priceUnit: 30,
      }),
    ).toBe(30);
  });

  test('subcontract with bill/po values divides their sum by quantity', () => {
    expect(
      computeSubcontractExtraCost({
        isSubcontract: true,
        quantity: 2,
        billValue: 60,
        poValue: 0,
        supplierPrice: null,
        priceUnit: 0,
      }),
    ).toBe(30);
  });

  test('subcontract with both bill and po values sums them', () => {
    expect(
      computeSubcontractExtraCost({
        isSubcontract: true,
        quantity: 4,
        billValue: 160,
        poValue: 40,
        supplierPrice: null,
        priceUnit: 0,
      }),
    ).toBe(50);
  });

  test('zero quantity with bill/po values throws', () => {
    expect(() =>
      computeSubcontractExtraCost({
        isSubcontract: true,
        quantity: 0,
        billValue: 60,
        poValue: 0,
        supplierPrice: null,
        priceUnit: 0,
      }),
    ).toThrow();
  });
});
