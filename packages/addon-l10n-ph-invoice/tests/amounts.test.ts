import { describe, expect, test } from 'bun:test';

import { computeMoveLineTotals } from '@odoo/addon-account';
import {
  computeDiscountAmounts,
  discountPriceDetails,
  previewDiscountAmount,
  skipDiscountAmounts,
} from '@odoo/addon-l10n-ph-invoice';

import { COMPANY, exemptTax, includedTax, makeProductLine } from './helpers';

// Ported from odoo-old/addons/l10n_ph_invoice/models/account_move_line.py,
// models/l10n_ph_discount_privilege_line_mixin.py and the l10n_ph_invoice tests.

describe('_l10n_ph_skip_discount_amounts (account_move_line.py:17-19)', () => {
  test('only product lines of a sale document receive amounts', () => {
    expect(skipDiscountAmounts({ displayType: 'product', moveIsSaleDocument: true })).toBe(false);
    expect(skipDiscountAmounts({ displayType: 'product', moveIsSaleDocument: false })).toBe(true);
    expect(skipDiscountAmounts({ displayType: 'line_section', moveIsSaleDocument: true })).toBe(
      true,
    );
  });
});

describe('_compute_l10n_ph_discount_amounts (mixin:81-105)', () => {
  test('a skipped line reports nothing', () => {
    // test_skip_discount_amounts_on_section_lines (test file:686-716).
    expect(
      computeDiscountAmounts({ skip: true, subtotalPriceDiscount: 20, hasPrivilege: true }),
    ).toEqual({ regularDiscountAmount: 0, specialDiscountAmount: 0 });
  });

  test('a privileged line reports the subtotal discount as special', () => {
    expect(
      computeDiscountAmounts({ skip: false, subtotalPriceDiscount: 20, hasPrivilege: true }),
    ).toEqual({ regularDiscountAmount: 0, specialDiscountAmount: 20 });
  });

  test('a regular line reports it as the regular discount', () => {
    expect(
      computeDiscountAmounts({ skip: false, subtotalPriceDiscount: 20, hasPrivilege: false }),
    ).toEqual({ regularDiscountAmount: 20, specialDiscountAmount: 0 });
  });
});

describe('_l10n_ph_get_preview_discount_amount (mixin:153-164)', () => {
  test('an empty privilege yields zero', () => {
    expect(previewDiscountAmount({ privilegeDiscountAmount: null, grossPriceSubtotal: 100 })).toBe(
      0,
    );
  });

  test('the gross subtotal times the privilege fraction', () => {
    // test_special_privilege_on_tax_excluded_line (test file:560-590).
    expect(previewDiscountAmount({ privilegeDiscountAmount: 0.2, grossPriceSubtotal: 1000 })).toBe(
      200,
    );
    expect(previewDiscountAmount({ privilegeDiscountAmount: 0.05, grossPriceSubtotal: 500 })).toBe(
      25,
    );
  });
});

describe('_l10n_ph_get_discount_price_details (account_move_line.py:21-43)', () => {
  const detailsOf = (
    line: ReturnType<typeof makeProductLine>,
  ): ReturnType<typeof discountPriceDetails> => {
    const totals = computeMoveLineTotals(
      { ...line, displayType: 'product', hasMove: true },
      COMPANY,
    );
    return discountPriceDetails({
      baseLine: line,
      company: COMPANY,
      priceSubtotal: totals.priceSubtotal as number,
      priceTotal: totals.priceTotal as number,
    });
  };

  test('tax-inclusive line at 20%: the gross is 625 and the special discount 125', () => {
    // test_special_discount_amount_on_tax_inclusive_line (test file:472-486):
    // after the fiscal position mapped 12% included to 0% exempt and the unit
    // was adapted to 625, discount 20%.
    const details = detailsOf(
      makeProductLine({ priceUnit: 625, discount: 20, taxes: [exemptTax(0)] }),
    );
    expect(details.grossPriceSubtotal).toBeCloseTo(625, 6);
    expect(details.subtotalPriceDiscount).toBeCloseTo(125, 6);
    expect(details.grossPriceTotal).toBeCloseTo(625, 6);
    expect(details.totalPriceDiscount).toBeCloseTo(125, 6);
  });

  test('tax-included 12% line: 20% gives 89.29 and 5% gives 22.32', () => {
    // test_special_privilege_on_tax_included_line (test file:438-470).
    expect(
      detailsOf(makeProductLine({ priceUnit: 500, discount: 20, taxes: [includedTax()] }))
        .subtotalPriceDiscount,
    ).toBeCloseTo(89.29, 2);
    expect(
      detailsOf(makeProductLine({ priceUnit: 500, discount: 5, taxes: [includedTax()] }))
        .subtotalPriceDiscount,
    ).toBeCloseTo(22.32, 2);
  });

  test('at 100% the stored subtotal is zero but the gross is not', () => {
    // test_apply_full_discount_100_percent (test file:867-920).
    const details = detailsOf(
      makeProductLine({ priceUnit: 500, discount: 100, taxes: [includedTax()] }),
    );
    expect(details.subtotalPriceDiscount).toBeCloseTo(446.43, 2);
  });

  test('quantity multiplies the discount', () => {
    // test_apply_with_quantity_greater_than_one (test file:780-786).
    const details = detailsOf(makeProductLine({ priceUnit: 100, quantity: 3, discount: 20 }));
    expect(details.grossPriceSubtotal).toBe(300);
    expect(details.subtotalPriceDiscount).toBe(60);
  });
});
