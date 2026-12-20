import { describe, expect, test } from 'bun:test';

import { AU_ACCOUNTS, AU_TAXES, AuDataError, auChartTemplateDefaults } from '@odoo/addon-l10n-au';

describe('AU chart template defaults (template_au.py)', () => {
  test('code_digits is 5', () => {
    expect(auChartTemplateDefaults().codeDigits).toBe('5');
  });

  test('the company mapping has the 20 template fields', () => {
    const company = auChartTemplateDefaults().company;
    expect(Object.keys(company)).toHaveLength(20);
    expect(company['angloSaxonAccounting']).toEqual({ kind: 'literal', value: true });
    expect(company['accountFiscalCountryId']).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.au',
    });
    expect(company['bankAccountCodePrefix']).toEqual({ kind: 'literal', value: '1111' });
    expect(company['cashAccountCodePrefix']).toEqual({ kind: 'literal', value: '1113' });
    expect(company['transferAccountCodePrefix']).toEqual({ kind: 'literal', value: '11170' });
    expect(company['fiscalyearLastMonth']).toEqual({ kind: 'literal', value: '6' });
    expect(company['fiscalyearLastDay']).toEqual({ kind: 'literal', value: 30 });
    expect(company['accountSaleTaxId']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'au_tax_sale_10',
    });
    expect(company['accountPurchaseTaxId']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'au_tax_purchase_10_service',
    });
  });

  test('every company account default points at a real account', () => {
    const accounts = new Set(AU_ACCOUNTS.map((account) => account.xmlid));
    const taxes = new Set(AU_TAXES.map((tax) => tax.xmlid));
    for (const value of Object.values(auChartTemplateDefaults().company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accounts.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxes.has(value.xmlid)).toBe(true);
    }
  });

  test('ten accounts get depreciation and stock defaults', () => {
    const defaults = auChartTemplateDefaults().accounts;
    expect(Object.keys(defaults)).toHaveLength(10);
    expect(defaults['au_11310']).toEqual({
      accountStockVariationId: { kind: 'ref', model: 'account.account', xmlid: 'au_51110' },
    });
    expect(defaults['au_13120']).toEqual({
      assetDepreciationAccountId: { kind: 'ref', model: 'account.account', xmlid: 'au_13130' },
      assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'au_61500' },
    });
    expect(defaults['au_13470']).toEqual({
      assetDepreciationAccountId: { kind: 'ref', model: 'account.account', xmlid: 'au_13480' },
      assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'au_61500' },
    });
  });

  test('a bundle missing a referenced target fails closed', () => {
    const withoutPos = AU_ACCOUNTS.filter((account) => account.xmlid !== 'au_11201');
    expect(() => auChartTemplateDefaults(withoutPos)).toThrow(AuDataError);
    expect(() => auChartTemplateDefaults(withoutPos)).toThrow(/au_11201/);
    const withoutTax = AU_TAXES.filter((tax) => tax.xmlid !== 'au_tax_sale_10');
    expect(() => auChartTemplateDefaults(undefined, withoutTax)).toThrow(AuDataError);
  });
});
