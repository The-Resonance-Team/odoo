import { describe, expect, test } from 'bun:test';

import {
  discountPriceDetails,
  invoiceLinePrivilegeValues,
  isProductLine,
  skipDiscountAmounts,
} from '@odoo/addon-l10n-ph-sale';

/**
 * Mirrors l10n_ph_sale/tests/test_discount_privilege_wizard.py
 * (test_apply_privilege_adapts_price_and_restores,
 * test_special_privilege_reports_on_gross_subtotal, test_invoice_propagation)
 * and models/sale_order_line.py. Odoo compares floats with a tolerance; the
 * expected amounts are its recorded values.
 */

const productLine = {
  displayType: '',
  isDelivery: false,
  isDownpayment: false,
  isDiscountLine: false,
};

describe('isProductLine (sale_order_line.py:2251-2283)', () => {
  test('a plain product line is a product line', () => {
    expect(isProductLine(productLine)).toBe(true);
  });

  test('sections and notes are not product lines', () => {
    expect(isProductLine({ ...productLine, displayType: 'line_section' })).toBe(false);
    expect(isProductLine({ ...productLine, displayType: 'line_note' })).toBe(false);
  });

  test('delivery, down-payment and global-discount lines are excluded', () => {
    expect(isProductLine({ ...productLine, isDelivery: true })).toBe(false);
    expect(isProductLine({ ...productLine, isDownpayment: true })).toBe(false);
    expect(isProductLine({ ...productLine, isDiscountLine: true })).toBe(false);
  });

  test('a down-payment flag on a section line is still not a product line', () => {
    expect(
      isProductLine({ ...productLine, displayType: 'line_section', isDownpayment: true }),
    ).toBe(false);
  });
});

describe('skipDiscountAmounts (sale_order_line.py:17-19)', () => {
  test('product lines receive the amounts', () => {
    expect(skipDiscountAmounts('')).toBe(false);
  });

  test('sections and notes skip them', () => {
    expect(skipDiscountAmounts('line_section')).toBe(true);
    expect(skipDiscountAmounts('line_note')).toBe(true);
  });
});

describe('discountPriceDetails (sale_order_line.py:21-42)', () => {
  function expectDetails(
    details: ReturnType<typeof discountPriceDetails>,
    expected: ReturnType<typeof discountPriceDetails>,
  ): void {
    expect(details.grossPriceSubtotal).toBeCloseTo(expected.grossPriceSubtotal, 2);
    expect(details.subtotalPriceDiscount).toBeCloseTo(expected.subtotalPriceDiscount, 2);
    expect(details.grossPriceTotal).toBeCloseTo(expected.grossPriceTotal, 2);
    expect(details.totalPriceDiscount).toBeCloseTo(expected.totalPriceDiscount, 2);
  }

  test('the adapted price reports the privilege discount on the gross subtotal', () => {
    // 750.0 tax-included at 12%: gross 669.64; after the 20% privilege the
    // stored subtotal is 535.71, so the special discount is 133.93. The total
    // discount is 750.0 - 600.0 = 150.0.
    expectDetails(
      discountPriceDetails({
        grossPriceSubtotal: 669.64,
        grossPriceTotal: 750.0,
        priceSubtotal: 535.71,
        priceTotal: 600.0,
      }),
      {
        grossPriceSubtotal: 669.64,
        subtotalPriceDiscount: 133.93,
        grossPriceTotal: 750.0,
        totalPriceDiscount: 150.0,
      },
    );
  });

  test('a special privilege without fiscal position reports 20 on a 100 gross line', () => {
    // test_special_privilege_reports_on_gross_subtotal: 100.0 at 12%,
    // price_subtotal 80.0, price_total 89.6, special discount 20.0.
    expectDetails(
      discountPriceDetails({
        grossPriceSubtotal: 100.0,
        grossPriceTotal: 112.0,
        priceSubtotal: 80.0,
        priceTotal: 89.6,
      }),
      {
        grossPriceSubtotal: 100.0,
        subtotalPriceDiscount: 20.0,
        grossPriceTotal: 112.0,
        totalPriceDiscount: 22.4,
      },
    );
  });

  test('a full discount reports the whole gross amount even when the subtotal is zero', () => {
    expectDetails(
      discountPriceDetails({
        grossPriceSubtotal: 100.0,
        grossPriceTotal: 112.0,
        priceSubtotal: 0.0,
        priceTotal: 0.0,
      }),
      {
        grossPriceSubtotal: 100.0,
        subtotalPriceDiscount: 100.0,
        grossPriceTotal: 112.0,
        totalPriceDiscount: 112.0,
      },
    );
  });

  test('without a discount the gross and stored amounts are equal', () => {
    expectDetails(
      discountPriceDetails({
        grossPriceSubtotal: 100.0,
        grossPriceTotal: 112.0,
        priceSubtotal: 100.0,
        priceTotal: 112.0,
      }),
      {
        grossPriceSubtotal: 100.0,
        subtotalPriceDiscount: 0.0,
        grossPriceTotal: 112.0,
        totalPriceDiscount: 0.0,
      },
    );
  });
});

describe('invoiceLinePrivilegeValues (sale_order_line.py:57-70)', () => {
  test('a privileged line propagates the privilege and its original values', () => {
    // test_invoice_propagation: privilege applied on a line with price 100
    // and discount 10 before the privilege.
    expect(
      invoiceLinePrivilegeValues({
        privilegeId: 5,
        originalTaxIds: [1, 3],
        originalPriceUnit: 100.0,
        originalDiscount: 10.0,
      }),
    ).toEqual({
      l10n_ph_discount_privilege_id: 5,
      l10n_ph_original_tax_ids: [[6, 0, [1, 3]]],
      l10n_ph_original_price_unit: 100.0,
      l10n_ph_original_discount: 10.0,
    });
  });

  test('an empty original tax recordset still propagates a set command', () => {
    expect(
      invoiceLinePrivilegeValues({
        privilegeId: 5,
        originalTaxIds: [],
        originalPriceUnit: 100.0,
        originalDiscount: 0.0,
      })?.l10n_ph_original_tax_ids,
    ).toEqual([[6, 0, []]]);
  });

  test('a line without a privilege leaves the prepared values untouched', () => {
    expect(
      invoiceLinePrivilegeValues({
        privilegeId: null,
        originalTaxIds: [],
        originalPriceUnit: 0.0,
        originalDiscount: 0.0,
      }),
    ).toBeNull();
  });
});
