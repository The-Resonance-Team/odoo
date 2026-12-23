import { describe, expect, test } from 'bun:test';

import {
  consolidatedTaxGrouping,
  consolidatedTotalGrouping,
  posPayableAmount,
} from '@odoo/addon-l10n-my-edi-pos';

describe('posPayableAmount (account_edi_xml_ubl_my.py:25-39, 372-382)', () => {
  test('no prepaid payment and the tax-inclusive payable amount', () => {
    expect(posPayableAmount({ taxInclusiveAmount: 600, currencyDecimalPlaces: 2 })).toEqual({
      prepaidPayment: null,
      payableAmount: '600.00',
    });
  });

  test('the amount is formatted with the currency decimals', () => {
    expect(
      posPayableAmount({ taxInclusiveAmount: 1.005, currencyDecimalPlaces: 2 }).payableAmount,
    ).toBe('1.01');
    expect(
      posPayableAmount({ taxInclusiveAmount: 1, currencyDecimalPlaces: 3 }).payableAmount,
    ).toBe('1.000');
  });
});

describe('consolidatedTaxGrouping (account_edi_xml_ubl_my.py:202-224)', () => {
  test('without a tax the category defaults to 06 with a zero percent', () => {
    expect(consolidatedTaxGrouping({ fixedTaxesAsAllowanceCharges: false })).toEqual({
      taxCategoryCode: '06',
      taxExemptionReason: null,
      amount: 0,
      amountType: 'percent',
    });
  });

  test('a percent tax keeps its category, amount and type', () => {
    expect(
      consolidatedTaxGrouping({
        tax: { taxType: '01', amount: 10, amountType: 'percent' },
        fixedTaxesAsAllowanceCharges: false,
      }),
    ).toEqual({
      taxCategoryCode: '01',
      taxExemptionReason: null,
      amount: 10,
      amountType: 'percent',
    });
  });

  test('an exempt tax carries its exemption reason', () => {
    expect(
      consolidatedTaxGrouping({
        tax: { taxType: 'E', exemptionReason: 'Exempted', amount: 0, amountType: 'percent' },
        fixedTaxesAsAllowanceCharges: false,
      }),
    ).toEqual({
      taxCategoryCode: 'E',
      taxExemptionReason: 'Exempted',
      amount: 0,
      amountType: 'percent',
    });
  });

  test('a fixed tax is excluded when fixed taxes are allowance charges', () => {
    const tax = { taxType: '01', amount: 5, amountType: 'fixed' };
    expect(consolidatedTaxGrouping({ tax, fixedTaxesAsAllowanceCharges: true })).toBeNull();
    expect(consolidatedTaxGrouping({ tax, fixedTaxesAsAllowanceCharges: false })?.amountType).toBe(
      'fixed',
    );
  });

  test('a tax without a MyInvois type keeps null rather than 06', () => {
    expect(
      consolidatedTaxGrouping({
        tax: { taxType: null, amount: 10, amountType: 'percent' },
        fixedTaxesAsAllowanceCharges: false,
      })?.taxCategoryCode,
    ).toBeNull();
  });

  test('the total grouping keeps every tax', () => {
    expect(consolidatedTotalGrouping()).toBe(true);
  });
});
