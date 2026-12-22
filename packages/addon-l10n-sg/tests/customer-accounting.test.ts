import { describe, expect, test } from 'bun:test';

import { customerAccountingGstAmount, isCustomerAccountingLine } from '@odoo/addon-l10n-sg';
import type { BaseLineInput, TaxInput } from '@odoo/pkg-tax';

const sgd = { id: 1, rounding: 0.01, decimalPlaces: 2 };
const company = { currency: sgd, taxCalculationRoundingMethod: 'round_per_line' as const };
const gstGroup = {
  id: 9,
  name: '9% GST',
  sequence: 1,
  precedingSubtotal: null,
  posReceiptLabel: null,
};

const saleTax: TaxInput = {
  id: 10,
  sequence: 1,
  amount: 9,
  amountType: 'percent',
  includeBaseAmount: false,
  taxGroup: gstGroup,
};

const srcaSTax: TaxInput = {
  id: 11,
  sequence: 1,
  amount: 0,
  amountType: 'percent',
  includeBaseAmount: false,
  taxGroup: gstGroup,
};

const line = (id: number, priceUnit: number): BaseLineInput => ({
  id,
  priceUnit,
  quantity: 1,
  discount: 0,
  taxes: [srcaSTax],
  currency: sgd,
  rate: 1,
});

describe('customer accounting GST (l10n_sg account_move.py:25-61)', () => {
  test('a product line carrying SRCA-S is a customer-accounting line', () => {
    expect(isCustomerAccountingLine({ displayType: 'product', taxCategoryCodes: ['SRCA-S'] })).toBe(
      true,
    );
    expect(
      isCustomerAccountingLine({ displayType: 'line_section', taxCategoryCodes: ['SRCA-S'] }),
    ).toBe(false);
    expect(isCustomerAccountingLine({ displayType: 'product', taxCategoryCodes: ['SR'] })).toBe(
      false,
    );
  });

  test('two SRCA-S lines of 1000 are charged 9%: 180 (Odoo test)', () => {
    expect(
      customerAccountingGstAmount({
        moveType: 'out_invoice',
        srcaSLines: [line(1, 1000), line(2, 1000)],
        saleTax,
        currency: sgd,
        company,
      }),
    ).toBe(180);
  });

  test('a credit note line of 1000 is charged 9%: 90 (Odoo test)', () => {
    expect(
      customerAccountingGstAmount({
        moveType: 'out_refund',
        srcaSLines: [line(1, 1000)],
        saleTax,
        currency: sgd,
        company,
      }),
    ).toBe(90);
  });

  test('zero without SRCA-S lines, without a sales tax, or for another move type', () => {
    expect(
      customerAccountingGstAmount({
        moveType: 'out_invoice',
        srcaSLines: [],
        saleTax,
        currency: sgd,
        company,
      }),
    ).toBe(0);
    expect(
      customerAccountingGstAmount({
        moveType: 'out_invoice',
        srcaSLines: [line(1, 1000)],
        saleTax: null,
        currency: sgd,
        company,
      }),
    ).toBe(0);
    expect(
      customerAccountingGstAmount({
        moveType: 'in_invoice',
        srcaSLines: [line(1, 1000)],
        saleTax,
        currency: sgd,
        company,
      }),
    ).toBe(0);
  });
});
