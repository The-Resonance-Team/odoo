import { describe, expect, test } from 'bun:test';

import {
  MA_ACCOUNTS,
  MA_TAXES,
  MaTemplateError,
  maChartTemplateDefaults,
  type MaChartTemplateDefaults,
  type MaTemplateFieldValues,
} from '@odoo/addon-l10n-ma';

const defaults = maChartTemplateDefaults();

function eachField(
  value: MaChartTemplateDefaults,
  visit: (where: string, fields: MaTemplateFieldValues) => void,
): void {
  visit('company', value.company);
  for (const [xmlid, fields] of Object.entries(value.accounts)) visit(`account.${xmlid}`, fields);
}

describe('chart-template defaults of template_ma.py', () => {
  test('code_digits is 6', () => {
    expect(defaults.codeDigits).toBe('6');
  });

  test('company defaults keep every literal and reference', () => {
    expect(defaults.company['displayInvoiceAmountTotalWords']).toEqual({
      kind: 'literal',
      value: true,
    });
    expect(defaults.company['bankAccountCodePrefix']).toEqual({ kind: 'literal', value: '5141' });
    expect(defaults.company['cashAccountCodePrefix']).toEqual({ kind: 'literal', value: '51611' });
    expect(defaults.company['transferAccountCodePrefix']).toEqual({
      kind: 'literal',
      value: '5115',
    });
    // template_ma.py:38 writes the string 'True' to a Boolean company field.
    expect(defaults.company['taxExigibility']).toEqual({ kind: 'literal', value: true });
    expect(defaults.company['accountFiscalCountryId']).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.ma',
    });
    expect(defaults.company['accountSaleTaxId']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'vat_out_20_80',
    });
    expect(defaults.company['accountPurchaseTaxId']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'vat_in_20_146',
    });
  });

  test('account defaults cover 24 accounts, including the stock pair', () => {
    expect(Object.keys(defaults.accounts)).toHaveLength(24);
    expect(defaults.accounts['pcg_2313']).toEqual({
      assetDepreciationAccountId: { kind: 'ref', model: 'account.account', xmlid: 'pcg_28313' },
      assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'pcg_61931' },
    });
    expect(defaults.accounts['pcg_23211']).toEqual({
      assetDepreciationAccountId: { kind: 'ref', model: 'account.account', xmlid: 'pcg_28321' },
      assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'pcg_61932' },
    });
    expect(defaults.accounts['pcg_31211']).toEqual({
      accountStockExpenseId: { kind: 'ref', model: 'account.account', xmlid: 'pcg_61211' },
      accountStockVariationId: { kind: 'ref', model: 'account.account', xmlid: 'pcg_61241' },
    });
  });

  test('every reference target exists in the shipped bundle', () => {
    const known = {
      'account.account': new Set(MA_ACCOUNTS.map((row) => row.xmlid)),
      'account.tax': new Set(MA_TAXES.map((row) => row.xmlid)),
      'res.country': new Set(['base.ma']),
    };
    eachField(defaults, (where, fields) => {
      for (const [field, value] of Object.entries(fields)) {
        if (value.kind !== 'ref') continue;
        expect([where, field, known[value.model].has(value.xmlid)]).toEqual([where, field, true]);
      }
    });
  });

  test('the default sale/purchase taxes have the matching Odoo type', () => {
    const byXmlid = new Map(MA_TAXES.map((row) => [row.xmlid, row]));
    expect(byXmlid.get('vat_out_20_80')?.typeTaxUse).toBe('sale');
    expect(byXmlid.get('vat_in_20_146')?.typeTaxUse).toBe('purchase');
  });

  test('a bundle missing a target fails closed with a typed error', () => {
    const missing = MA_ACCOUNTS.filter((row) => row.xmlid !== 'pcg_34218');
    expect(() => maChartTemplateDefaults(missing)).toThrow(MaTemplateError);
    try {
      maChartTemplateDefaults(missing);
    } catch (error) {
      expect((error as MaTemplateError).code).toBe('unknown_template_default_target');
      expect((error as MaTemplateError).message).toContain(
        'unknown_template_default_target: company.accountDefaultPosReceivableAccountId -> account.account pcg_34218',
      );
    }
  });
});
