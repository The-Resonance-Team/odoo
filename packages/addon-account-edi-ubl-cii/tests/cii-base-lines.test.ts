import { describe, expect, test } from 'bun:test';

import {
  ciiExtractCashRoundingLines,
  ciiExtractEarlyPayDiscountLines,
  ciiGetDefaultApplicableTradeTaxGroupingKey,
  ciiGetDefaultTaxGroupingKey,
  ciiIsVatVoid,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_cii.py.

const context = { customer: { countryCode: 'FR' }, supplier: { countryCode: 'FR' } };

describe('CII grouping keys and extraction (account_edi_cii.py:71-175,476-479)', () => {
  test('the CII scheme is always VAT', () => {
    expect(ciiGetDefaultTaxGroupingKey({}, null, context)?.schemeId).toBe('VAT');
  });

  test('the applicable trade tax key drops withholding', () => {
    expect(
      ciiGetDefaultApplicableTradeTaxGroupingKey(
        {},
        { tax: { amountType: 'percent', amount: -5 } },
        context,
      ),
    ).toBeUndefined();
    expect(
      ciiGetDefaultApplicableTradeTaxGroupingKey(
        {},
        { tax: { amountType: 'percent', amount: 21 } },
        context,
      ),
    ).toBeDefined();
  });

  test('cash rounding and early payment lines are extracted', () => {
    const lines = [
      { specialType: 'cash_rounding' as const },
      { specialType: 'early_payment' as const },
      { specialType: null },
    ];
    expect(ciiExtractCashRoundingLines(lines).cashRoundingBaseLines).toEqual([
      { specialType: 'cash_rounding' },
    ]);
    expect(ciiExtractCashRoundingLines(lines).baseLines).toHaveLength(2);
    expect(ciiExtractEarlyPayDiscountLines(lines).earlyPaymentDiscountLines).toEqual([
      { specialType: 'early_payment' },
    ]);
    expect(ciiExtractEarlyPayDiscountLines(lines).baseLines).toHaveLength(2);
  });

  test('void VAT placeholders', () => {
    expect(ciiIsVatVoid('/')).toBe(true);
    expect(ciiIsVatVoid(null)).toBe(true);
    expect(ciiIsVatVoid('FR23334175221')).toBe(false);
  });
});
