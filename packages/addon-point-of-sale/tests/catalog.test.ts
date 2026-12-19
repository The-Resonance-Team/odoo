// Odoo 20 source: odoo-old/addons/point_of_sale/models/
//   pos_category.py:61-125 (complete name, descendants, parents, hours)
//   pos_preset.py:33-57 (service fee, attendance slots)
//   product_template.py:70-74,190-222,274-289 (color, tax filter, onchanges,
//   combo inclusion)
import { describe, expect, test } from 'bun:test';

import {
  checkAttendanceSlots,
  checkCategoryHour,
  checkComboInclusions,
  checkServiceFee,
  computeAvailableInPosOnSaleOk,
  computeColorFromCategories,
  computeCompleteName,
  computeSaleOkOnAvailableInPos,
  filterTaxesOnCompany,
  getDescendantIds,
  getParentIds,
} from '../index';

describe('pos.category (pos_category.py:61-125)', () => {
  test('the complete name is the parent path and the name', () => {
    expect(computeCompleteName({ name: 'Desk', parentCompleteName: 'Furniture' })).toBe(
      'Furniture / Desk',
    );
    expect(computeCompleteName({ name: 'Furniture' })).toBe('Furniture');
  });

  test('descendants are depth first in child order', () => {
    const children = new Map<number | string, readonly (number | string)[]>([
      [1, [2, 3]],
      [2, [4]],
    ]);
    expect(getDescendantIds([1], children)).toEqual([1, 2, 4, 3]);
    expect(getDescendantIds([2], children)).toEqual([2, 4]);
  });

  test('parents walk up to the root', () => {
    const parents = new Map<number | string, number | string>([
      [4, 2],
      [2, 1],
      [3, 1],
    ]);
    expect(getParentIds([4], parents)).toEqual([4, 2, 1]);
    expect(getParentIds([3, 4], parents)).toEqual([3, 1, 4, 2]);
  });

  test('availability hours stay in 00:00-24:00 and until is after after', () => {
    expect(checkCategoryHour({ hourUntil: 20, hourAfter: 8 })).toEqual({ ok: true });
    expect(checkCategoryHour({ hourUntil: 0, hourAfter: 0 })).toEqual({ ok: true });
    expect(checkCategoryHour({ hourUntil: 25, hourAfter: 0 })).toEqual({
      ok: false,
      reason: 'until-range',
    });
    expect(checkCategoryHour({ hourUntil: 0, hourAfter: -1 })).toEqual({
      ok: false,
      reason: 'after-range',
    });
    expect(checkCategoryHour({ hourUntil: 5, hourAfter: 10 })).toEqual({
      ok: false,
      reason: 'until-before-after',
    });
  });
});

describe('pos.preset (pos_preset.py:33-57)', () => {
  test('a service fee needs a product, a 0..1 percentage and a non-negative amount', () => {
    expect(
      checkServiceFee({
        serviceFee: false,
        serviceFeeProductId: null,
        serviceFeeType: 'percent',
        serviceFeeAmount: 2,
      }),
    ).toEqual({ ok: true });
    expect(
      checkServiceFee({
        serviceFee: true,
        serviceFeeProductId: null,
        serviceFeeType: 'fixed',
        serviceFeeAmount: 1,
      }),
    ).toEqual({ ok: false, reason: 'missing-product' });
    expect(
      checkServiceFee({
        serviceFee: true,
        serviceFeeProductId: 1,
        serviceFeeType: 'percent',
        serviceFeeAmount: 1.5,
      }),
    ).toEqual({ ok: false, reason: 'percent-range' });
    expect(
      checkServiceFee({
        serviceFee: true,
        serviceFeeProductId: 1,
        serviceFeeType: 'fixed',
        serviceFeeAmount: -1,
      }),
    ).toEqual({ ok: false, reason: 'negative-amount' });
    expect(
      checkServiceFee({
        serviceFee: true,
        serviceFeeProductId: 1,
        serviceFeeType: 'percent',
        serviceFeeAmount: 0.5,
      }),
    ).toEqual({ ok: true });
  });

  test('an attendance interval starts before it ends on the 24h clock', () => {
    expect(checkAttendanceSlots([{ hourFrom: 9, hourTo: 17 }])).toEqual({ ok: true });
    expect(checkAttendanceSlots([{ hourFrom: 10, hourTo: 9 }])).toEqual({
      ok: false,
      reason: 'start-after-end',
    });
    expect(checkAttendanceSlots([{ hourFrom: 22, hourTo: 2 }])).toEqual({
      ok: false,
      reason: 'start-after-end',
    });
  });
});

describe('product extensions (product_template.py:70-289)', () => {
  test('the color is the first category color, undefined without one', () => {
    expect(computeColorFromCategories([3, 4])).toBe(3);
    expect(computeColorFromCategories([])).toBeUndefined();
  });

  test('the sale_ok and available_in_pos onchanges keep each other consistent', () => {
    expect(computeAvailableInPosOnSaleOk({ saleOk: false, availableInPos: true })).toBe(false);
    expect(computeAvailableInPosOnSaleOk({ saleOk: true, availableInPos: true })).toBe(true);
    expect(computeSaleOkOnAvailableInPos({ availableInPos: true, saleOk: false })).toBe(true);
    expect(computeSaleOkOnAvailableInPos({ availableInPos: false, saleOk: false })).toBe(false);
    expect(computeSaleOkOnAvailableInPos({ availableInPos: true, saleOk: true })).toBe(true);
  });

  test('an unavailable product cannot stay in a combo', () => {
    expect(checkComboInclusions({ availableInPos: false, comboName: 'Menu' })).toEqual({
      ok: false,
      reason: 'in-combo',
    });
    expect(checkComboInclusions({ availableInPos: false, comboName: null })).toEqual({ ok: true });
    expect(checkComboInclusions({ availableInPos: true, comboName: 'Menu' })).toEqual({ ok: true });
  });

  test('taxes are filtered on the closest company that has one', () => {
    const taxes = new Map<number, readonly number[]>([
      [2, [2]],
      [1, [1, 3]],
    ]);
    expect(
      filterTaxesOnCompany({
        productTaxIds: [1, 2, 3],
        taxIdsByCompanyId: taxes,
        companyChain: [2, 1],
      }),
    ).toEqual([2]);
    expect(
      filterTaxesOnCompany({
        productTaxIds: [1, 3],
        taxIdsByCompanyId: taxes,
        companyChain: [2, 1],
      }),
    ).toEqual([1, 3]);
    expect(
      filterTaxesOnCompany({ productTaxIds: [9], taxIdsByCompanyId: taxes, companyChain: [2, 1] }),
    ).toEqual([]);
  });
});
