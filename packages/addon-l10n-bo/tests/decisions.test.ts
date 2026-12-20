import { describe, expect, test } from 'bun:test';

import {
  BO_TAXES,
  BO_TAX_GROUPS,
  BoTemplateError,
  assertBoDefaultTaxTypes,
  boExpectedTaxGroupXmlid,
  boTaxPriceInclude,
  boUseInTaxClosing,
  internalGroupOf,
  type BoRepartitionBundleRow,
  type BoTaxBundleRow,
} from '@odoo/addon-l10n-bo';

const tax = (xmlid: string): BoTaxBundleRow => {
  const found = BO_TAXES.find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

const line = (overrides: Partial<BoRepartitionBundleRow>): BoRepartitionBundleRow => ({
  repartitionType: 'tax',
  documentType: 'invoice',
  factorPercent: '100',
  useInTaxClosing: null,
  tagNames: [],
  accountXmlid: null,
  ...overrides,
});

describe('BO chart decisions', () => {
  test('internal groups keep the segment before the first underscore', () => {
    expect(internalGroupOf('asset_receivable')).toBe('asset');
    expect(internalGroupOf('liability_current')).toBe('liability');
    expect(internalGroupOf('income')).toBe('income');
    expect(internalGroupOf('expense_depreciation')).toBe('expense');
    expect(internalGroupOf('off_balance')).toBe('off');
  });

  test('tax lines on non income/expense accounts are used in tax closing', () => {
    const saleTax = tax('l10n_bo_iva_13_sale').repartitionLines[1] as BoRepartitionBundleRow;
    // l10n_bo_2135 is liability_current.
    expect(boUseInTaxClosing(saleTax, 'liability_current')).toBe(true);
    // l10n_bo_52091 is expense.
    const itLine = tax('l10n_bo_it_3_sale_expense').repartitionLines[1] as BoRepartitionBundleRow;
    expect(boUseInTaxClosing(itLine, 'expense')).toBe(false);
    // A base line is never used, even with an account.
    expect(boUseInTaxClosing(line({ repartitionType: 'base' }), 'liability_current')).toBe(false);
    // A missing account is unusable.
    expect(boUseInTaxClosing(line({}), null)).toBe(false);
    // An explicit CSV value wins over the compute.
    expect(boUseInTaxClosing(line({ useInTaxClosing: false }), 'liability_current')).toBe(false);
    expect(boUseInTaxClosing(line({ useInTaxClosing: true }), 'expense')).toBe(true);
  });

  test('price inclusion: the override wins over the company default', () => {
    expect(boTaxPriceInclude(tax('l10n_bo_iva_13_sale'))).toBe(true);
    expect(boTaxPriceInclude(tax('l10n_bo_iva_13_sale'), 'tax_excluded')).toBe(true);
    expect(boTaxPriceInclude(tax('l10n_bo_iva_13_purchase'))).toBe(false);
    expect(boTaxPriceInclude(tax('l10n_bo_iva_13_purchase'), 'tax_included')).toBe(true);
    expect(boTaxPriceInclude(tax('l10n_bo_it_3_sale_expense'), 'tax_included')).toBe(false);
  });

  test('a tax keeps its CSV group, else the first group of its country', () => {
    expect(boExpectedTaxGroupXmlid(tax('l10n_bo_iva_13_sale'))).toBe('tax_group_iva_13');
    const ungrouped = { ...tax('l10n_bo_iva_13_sale'), taxGroupXmlid: null };
    expect(boExpectedTaxGroupXmlid(ungrouped)).toBe('tax_group_iva_13');
    const noCountry = [{ xmlid: 'no_country', name: {}, countryCode: '' }];
    expect(boExpectedTaxGroupXmlid(ungrouped, noCountry, 'BO')).toBe('no_country');
    expect(boExpectedTaxGroupXmlid(ungrouped, [], 'BO')).toBeNull();
    expect(BO_TAX_GROUPS[0]?.xmlid).toBe('tax_group_iva_13');
  });

  test('checks the default sale/purchase tax types', () => {
    expect(() =>
      assertBoDefaultTaxTypes(tax('l10n_bo_iva_13_sale'), tax('l10n_bo_iva_13_purchase')),
    ).not.toThrow();
    expect(() => assertBoDefaultTaxTypes(null, null)).not.toThrow();
    expect(() =>
      assertBoDefaultTaxTypes(tax('l10n_bo_iva_13_purchase'), tax('l10n_bo_iva_13_sale')),
    ).toThrow(BoTemplateError);
    try {
      assertBoDefaultTaxTypes(tax('l10n_bo_iva_13_purchase'), null);
    } catch (error) {
      expect((error as BoTemplateError).code).toBe('default_tax_type_mismatch');
    }
  });
});
