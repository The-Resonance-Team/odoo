import { describe, expect, test } from 'bun:test';

import {
  foreignTaxCopyName,
  foreignTaxName,
  formatTaxRate,
  ossTaxDescription,
  ossTaxGroupName,
  ossTaxGroupXmlId,
  ossTaxPlan,
} from '../index';

// Odoo source: odoo-old/addons/l10n_eu_oss/models/res_company.py:104-146.
describe('formatTaxRate', () => {
  test('matches Python str(float) for the Odoo rates', () => {
    expect(formatTaxRate(20)).toBe('20.0');
    expect(formatTaxRate(20.0)).toBe('20.0');
    expect(formatTaxRate(5.5)).toBe('5.5');
    expect(formatTaxRate(0)).toBe('0.0');
    expect(formatTaxRate(9.5)).toBe('9.5');
    expect(formatTaxRate(25.5)).toBe('25.5');
    expect(formatTaxRate(8.1)).toBe('8.1');
  });
});

describe('OSS tax names and xml ids', () => {
  test('the tax group xml id embeds company, rate and fiscal country', () => {
    expect(ossTaxGroupXmlId(1, 20, 'BE')).toBe('1_oss_tax_group_20_0_BE');
    expect(ossTaxGroupXmlId(1, 5.5, 'DE')).toBe('1_oss_tax_group_5_5_DE');
    expect(ossTaxGroupXmlId(7, 0, 'AT')).toBe('7_oss_tax_group_0_0_AT');
  });

  test('the group name and description carry the Python float', () => {
    expect(ossTaxGroupName(20)).toBe('OSS 20.0%');
    expect(ossTaxDescription(20)).toBe('20.0%');
    expect(ossTaxDescription(5.5)).toBe('5.5%');
  });

  test('the foreign tax name is rate, destination code and VAT label', () => {
    expect(foreignTaxName(20, 'BE', 'VAT')).toBe('20.0% BE VAT');
    expect(foreignTaxName(5.5, 'DE', '')).toBe('5.5% DE ');
  });

  test('an existing tax name gets the Copy suffix', () => {
    expect(foreignTaxCopyName('20.0% BE VAT')).toBe('20.0% BE VAT (Copy)');
  });
});

describe('ossTaxPlan', () => {
  const input = {
    domesticTaxId: 10,
    domesticCountryCode: 'AT',
    domesticTaxRate: 20,
    destinationCountryCode: 'DE',
    destinationVatLabel: 'VAT',
    fiscalPositionOriginalTaxIds: [] as number[],
    fiscalPositionTaxRates: [] as number[],
    companyId: 1,
    companyFiscalCountryCode: 'AT',
  };

  test('plans the foreign tax with the mapped rate', () => {
    expect(ossTaxPlan(input)).toEqual({
      amount: 19,
      taxGroupXmlId: '1_oss_tax_group_19_0_AT',
      taxGroupName: 'OSS 19.0%',
      name: '19.0% DE VAT',
      description: '19.0%',
      typeTaxUse: 'sale',
      sequence: 1000,
      originalTaxId: 10,
    });
  });

  test('reuses an existing foreign tax name with (Copy)', () => {
    expect(ossTaxPlan({ ...input, existingForeignTaxName: '19.0% DE VAT' })?.name).toBe(
      '19.0% DE VAT (Copy)',
    );
  });

  test('skips a mapped 0% rate, like Odoo truthiness', () => {
    expect(ossTaxPlan({ ...input, domesticTaxRate: 4.9, destinationCountryCode: 'IE' })).toBeNull();
  });

  test('skips an unmapped rate', () => {
    expect(ossTaxPlan({ ...input, domesticTaxRate: 99 })).toBeNull();
  });

  test('skips a domestic tax already linked as original', () => {
    expect(ossTaxPlan({ ...input, fiscalPositionOriginalTaxIds: [10] })).toBeNull();
  });

  test('skips a rate the position already has', () => {
    expect(ossTaxPlan({ ...input, fiscalPositionTaxRates: [19] })).toBeNull();
    expect(ossTaxPlan({ ...input, fiscalPositionTaxRates: [18] })).not.toBeNull();
  });
});
