import { describe, expect, test } from 'bun:test';

import {
  isCashRoundingBaseLine,
  isEarlyPaymentBaseLine,
  isExciseTax,
  isGlobalDiscountBaseLine,
  isRecyclingContributionTax,
  isReverseChargeTax,
  ublDefaultAllowanceChargeEarlyPaymentGroupingKey,
  ublDefaultAllowanceChargeGlobalDiscountGroupingKey,
  ublDefaultBaseLineItemClassifiedTaxCategoryGroupingKey,
  ublDefaultPayableAmountTaxWithholdingGroupingKey,
  ublDefaultTaxCategoryGroupingKey,
  ublDefaultTaxSubtotalGroupingKey,
  ublDefaultTaxSubtotalTaxCategoryGroupingKey,
  ublDefaultTaxTotalGroupingKey,
  ublShouldExportAsLine,
  ublTurnBaseLinesPriceUnitAsAlwaysPositive,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_ubl.py,
// account_edi_cii.py and account_edi_common.py.

const FR = { countryCode: 'FR' };
const AU = { countryCode: 'AU' };
const context = { customer: FR, supplier: FR };

describe('base-line tax predicates (account_edi_ubl.py:52-110, account_edi_cii.py:129-151)', () => {
  test('recycling contribution: fixed tax included in the base', () => {
    expect(
      isRecyclingContributionTax({ tax: { amountType: 'fixed', includeBaseAmount: true } }),
    ).toBe(true);
    expect(isRecyclingContributionTax({ tax: { amountType: 'fixed' } })).toBe(false);
    expect(isRecyclingContributionTax(null)).toBe(false);
  });

  test('excise: code tax included in the base', () => {
    expect(isExciseTax({ tax: { amountType: 'code', includeBaseAmount: true } })).toBe(true);
    expect(isExciseTax({ tax: { amountType: 'code' } })).toBe(false);
    expect(isExciseTax(undefined)).toBe(false);
  });

  test('reverse charge: percentage tax with a negative factor', () => {
    expect(isReverseChargeTax({ tax: { amountType: 'percent', hasNegativeFactor: true } })).toBe(
      true,
    );
    expect(isReverseChargeTax({ tax: { amountType: 'percent' } })).toBe(false);
    expect(isReverseChargeTax(null)).toBe(false);
  });

  test('special line types', () => {
    expect(isEarlyPaymentBaseLine({ specialType: 'early_payment' })).toBe(true);
    expect(isGlobalDiscountBaseLine({ specialType: 'global_discount' })).toBe(true);
    expect(isCashRoundingBaseLine({ specialType: 'cash_rounding' })).toBe(true);
    expect(isEarlyPaymentBaseLine({})).toBe(false);
  });
});

describe('UBL tax category grouping key (account_edi_ubl.py:136-201)', () => {
  test('non-percentage taxes have no key', () => {
    expect(
      ublDefaultTaxCategoryGroupingKey({}, { tax: { amountType: 'fixed', amount: 1 } }, context),
    ).toBeUndefined();
  });

  test('no tax data describes a 0% exempt tax', () => {
    expect(ublDefaultTaxCategoryGroupingKey({}, null, context)).toEqual({
      taxCategoryCode: 'E',
      taxExemptionReasonCode: null,
      taxExemptionReason: 'Exempt from tax',
      percent: 0,
      schemeId: 'VAT',
      isWithholding: false,
      currency: undefined,
    });
  });

  test('GST countries use the GST scheme', () => {
    const key = ublDefaultTaxCategoryGroupingKey({}, null, { customer: AU, supplier: AU });
    expect(key?.schemeId).toBe('GST');
  });

  test('a reverse-charge tax is a 0% non-withholding tax', () => {
    const key = ublDefaultTaxCategoryGroupingKey(
      {},
      { tax: { amountType: 'percent', amount: 20, hasNegativeFactor: true } },
      context,
    );
    expect(key?.percent).toBe(0);
    expect(key?.isWithholding).toBe(false);
    expect(key?.taxCategoryCode).toBe('AE');
  });

  test('a standard tax keeps its percentage, a negative one is a withholding', () => {
    const standard = ublDefaultTaxCategoryGroupingKey(
      {},
      { tax: { amountType: 'percent', amount: 21 } },
      context,
    );
    expect(standard?.percent).toBe(21);
    expect(standard?.isWithholding).toBe(false);
    const negative = ublDefaultTaxCategoryGroupingKey(
      {},
      { tax: { amountType: 'percent', amount: -5 } },
      context,
    );
    expect(negative?.percent).toBe(-5);
    expect(negative?.isWithholding).toBe(true);
  });

  test('category O drops the percentage and a negative factor is 0', () => {
    expect(
      ublDefaultTaxCategoryGroupingKey(
        {},
        { tax: { amountType: 'percent', amount: 21, ublCiiTaxCategoryCode: 'O' } },
        context,
      )?.percent,
    ).toBeNull();
    expect(
      ublDefaultTaxCategoryGroupingKey(
        {},
        { tax: { amountType: 'percent', amount: 21, hasNegativeFactor: true } },
        { customer: FR, supplier: { countryCode: 'FR', hasVat: true } },
      )?.percent,
    ).toBe(0);
  });

  test('the subtotal and total keys derive from the category key', () => {
    const key = ublDefaultTaxCategoryGroupingKey({}, null, context);
    expect(key).toBeDefined();
    if (!key) {
      return;
    }
    expect(ublDefaultTaxSubtotalTaxCategoryGroupingKey(key)).toEqual(key);
    expect(ublDefaultTaxSubtotalGroupingKey(key)).toEqual(key);
    expect(ublDefaultTaxTotalGroupingKey(key)).toEqual({
      isWithholding: key.isWithholding,
      currency: key.currency,
    });
  });
});

describe('UBL allowance and withholding grouping keys (account_edi_ubl.py:236-304)', () => {
  test('early payment key only for early payment lines', () => {
    expect(ublDefaultAllowanceChargeEarlyPaymentGroupingKey({}, null, context)).toBeUndefined();
    expect(
      ublDefaultAllowanceChargeEarlyPaymentGroupingKey(
        { specialType: 'early_payment' },
        null,
        context,
      ),
    ).toBeDefined();
  });

  test('an exempt early payment key with a real tax loses its reason', () => {
    const key = ublDefaultAllowanceChargeEarlyPaymentGroupingKey(
      { specialType: 'early_payment' },
      { tax: { amountType: 'percent', amount: 0 } },
      context,
    );
    expect(key?.taxCategoryCode).toBe('E');
    expect(key?.taxExemptionReason).toBeNull();
  });

  test('withholding keys are dropped', () => {
    const withholding = { tax: { amountType: 'percent', amount: -5 } };
    expect(
      ublDefaultAllowanceChargeEarlyPaymentGroupingKey(
        { specialType: 'early_payment' },
        withholding,
        context,
      ),
    ).toBeUndefined();
    expect(
      ublDefaultAllowanceChargeGlobalDiscountGroupingKey(
        { specialType: 'global_discount' },
        withholding,
        context,
      ),
    ).toBeUndefined();
    expect(
      ublDefaultBaseLineItemClassifiedTaxCategoryGroupingKey({}, withholding, context),
    ).toBeUndefined();
  });

  test('global discount key only for global discount lines', () => {
    expect(ublDefaultAllowanceChargeGlobalDiscountGroupingKey({}, null, context)).toBeUndefined();
    expect(
      ublDefaultAllowanceChargeGlobalDiscountGroupingKey(
        { specialType: 'global_discount' },
        null,
        context,
      ),
    ).toBeDefined();
  });

  test('payable withholding key needs tax data and returns the flag', () => {
    expect(ublDefaultPayableAmountTaxWithholdingGroupingKey({}, null, context)).toBeUndefined();
    expect(
      ublDefaultPayableAmountTaxWithholdingGroupingKey(
        {},
        { tax: { amountType: 'percent', amount: 21 } },
        context,
      ),
    ).toBe(false);
    expect(
      ublDefaultPayableAmountTaxWithholdingGroupingKey(
        {},
        { tax: { amountType: 'percent', amount: -5 } },
        context,
      ),
    ).toBe(true);
  });
});

describe('export-as-line flags (account_edi_ubl.py:112-134 and overrides)', () => {
  test('the base UBL builder exports every special line', () => {
    for (const kind of ['early_payment', 'global_discount', 'cash_rounding'] as const) {
      expect(ublShouldExportAsLine(kind, 'ubl')).toBe(true);
      expect(ublShouldExportAsLine(kind, 'pint')).toBe(false);
      expect(ublShouldExportAsLine(kind, 'cen_en16931')).toBe(false);
    }
  });
});

describe('price unit positivity (account_edi_ubl.py:306-314)', () => {
  test('negative lines are flipped without mutating the input', () => {
    const input = [
      { quantity: 2, priceUnit: -5 },
      { quantity: 3, priceUnit: 4 },
    ] as const;
    const result = ublTurnBaseLinesPriceUnitAsAlwaysPositive(input);
    expect(result).toEqual([
      { quantity: -2, priceUnit: 5 },
      { quantity: 3, priceUnit: 4 },
    ]);
    expect(input[0]).toEqual({ quantity: 2, priceUnit: -5 });
  });
});
