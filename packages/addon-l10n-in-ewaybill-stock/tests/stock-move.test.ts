import { describe, expect, test } from 'bun:test';

import {
  computeEwaybillPriceUnit,
  computeEwaybillTaxIds,
  shouldComputeEwaybillValues,
  type EwaybillTaxRef,
} from '@odoo/addon-l10n-in-ewaybill-stock';

const IN_PENDING = { ewaybillState: 'pending', countryCode: 'IN' };
const taxes: readonly EwaybillTaxRef[] = [
  { id: 1, companyId: 7 },
  { id: 2, companyId: null },
  { id: 3, companyId: 8 },
];

describe('shouldComputeEwaybillValues', () => {
  test('only a pending e-waybill in India computes', () => {
    expect(shouldComputeEwaybillValues(IN_PENDING)).toBe(true);
    expect(shouldComputeEwaybillValues({ ...IN_PENDING, ewaybillState: 'generated' })).toBe(false);
    expect(shouldComputeEwaybillValues({ ...IN_PENDING, ewaybillState: null })).toBe(false);
    expect(shouldComputeEwaybillValues({ ...IN_PENDING, countryCode: 'VN' })).toBe(false);
  });
});

describe('computeEwaybillPriceUnit', () => {
  test('the product price unit is stored when the guard holds', () => {
    expect(computeEwaybillPriceUnit({ ...IN_PENDING, productPriceUnit: 500 })).toBe(500);
  });

  test('no write (null) when the guard fails', () => {
    expect(
      computeEwaybillPriceUnit({
        ewaybillState: 'generated',
        countryCode: 'IN',
        productPriceUnit: 500,
      }),
    ).toBeNull();
  });
});

describe('computeEwaybillTaxIds', () => {
  const base = {
    ...IN_PENDING,
    taxes,
    companyId: 7,
  };

  test('taxes from a sale or purchase order are kept as-is', () => {
    expect(
      computeEwaybillTaxIds({
        ...base,
        isFromOrder: true,
        mapTaxes: () => [{ id: 9, companyId: 99 }],
      }),
    ).toEqual([1, 2, 3]);
  });

  test('otherwise the fiscal position maps them and the company filter applies', () => {
    expect(
      computeEwaybillTaxIds({
        ...base,
        isFromOrder: false,
        mapTaxes: () => [
          { id: 4, companyId: 7 },
          { id: 5, companyId: null },
          { id: 6, companyId: 8 },
        ],
      }),
    ).toEqual([4, 5]);
  });

  test('without a fiscal position the product taxes are filtered', () => {
    expect(computeEwaybillTaxIds({ ...base, isFromOrder: false, mapTaxes: null })).toEqual([1, 2]);
  });

  test('no computation when the guard fails', () => {
    expect(
      computeEwaybillTaxIds({
        ...base,
        countryCode: 'VN',
        isFromOrder: false,
        mapTaxes: null,
      }),
    ).toBeNull();
  });
});
