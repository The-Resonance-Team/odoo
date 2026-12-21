import { describe, expect, test } from 'bun:test';

import {
  RO_ACCOUNTS,
  RO_TAXES,
  RoLoadError,
  roAccountCode,
  roChartTemplateDefaults,
} from '@odoo/addon-l10n-ro';

describe('RO chart-template defaults (template_ro.py)', () => {
  test('code_digits is 6 and account codes are zero-padded on the right', () => {
    expect(roChartTemplateDefaults().codeDigits).toBe('6');
    // f'{code:<06}': left-aligned, fill '0', width 6 (chart_template.py:548-553).
    expect(roAccountCode('1011')).toBe('101100');
    expect(roAccountCode('121')).toBe('121000');
    expect(roAccountCode('401100')).toBe('401100');
    expect(roAccountCode('4427100')).toBe('4427100');
    expect(roAccountCode('1011', '4')).toBe('1011');
    expect(roAccountCode('12', '4')).toBe('1200');
    expect(() => roAccountCode('1011', '0')).toThrow(RoLoadError);
    expect(() => roAccountCode('1011', 'six')).toThrow(RoLoadError);
  });

  test('company defaults mirror _get_ro_res_company', () => {
    const { company } = roChartTemplateDefaults();
    expect(company['accountFiscalCountryId']).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.ro',
    });
    expect(company['bankAccountCodePrefix']).toEqual({ kind: 'literal', value: '5121' });
    expect(company['cashAccountCodePrefix']).toEqual({ kind: 'literal', value: '5311' });
    expect(company['transferAccountCodePrefix']).toEqual({ kind: 'literal', value: '581' });
    expect(company['accountSaleTaxId']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'tvac_21',
    });
    expect(company['accountPurchaseTaxId']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'tvad_21',
    });
    expect(company['accountStockValuationId']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'pcg_301',
    });
    expect(Object.keys(company)).toHaveLength(17);
  });

  test('account defaults mirror _get_ro_account_account', () => {
    expect(roChartTemplateDefaults().accounts).toEqual({
      pcg_301: {
        accountStockExpenseId: { kind: 'ref', model: 'account.account', xmlid: 'pcg_601' },
        accountStockVariationId: { kind: 'ref', model: 'account.account', xmlid: 'pcg_603' },
      },
    });
  });

  test('reconcile models mirror _get_ro_reconcile_model', () => {
    const models = roChartTemplateDefaults().reconcileModels;
    expect(Object.keys(models)).toEqual([
      'suppadvance_template',
      'custadvance_template',
      'bankcomm_template',
      'interest_template',
      'inttransfer_template',
      'payroll_template',
      'pendsettl_template',
    ]);
    expect(models['suppadvance_template']).toEqual({
      name: 'Avans Furnizor - Imobilizări Necorporale',
      lines: [
        {
          accountXmlid: 'pcg_4094',
          amountType: 'percentage',
          amountString: '100',
          label: 'Supplier Advance - Intangible Assets',
        },
      ],
    });
    expect(models['pendsettl_template']).toEqual({
      name: 'Operations being clarified',
      lines: [
        {
          accountXmlid: 'pcg_473',
          amountType: 'percentage',
          amountString: '100',
          label: 'Operations being clarified',
        },
      ],
    });
    for (const model of Object.values(models)) expect(model.lines).toHaveLength(1);
  });

  test('a bundle missing a target fails closed', () => {
    const withoutGain = RO_ACCOUNTS.filter((account) => account.xmlid !== 'pcg_709');
    expect(() => roChartTemplateDefaults(withoutGain)).toThrow(RoLoadError);
    try {
      roChartTemplateDefaults(withoutGain);
    } catch (error) {
      expect((error as RoLoadError).code).toBe('unknown_template_default_target');
      expect((error as RoLoadError).message).toContain(
        'accountJournalEarlyPayDiscountGainAccountId',
      );
    }
    const withoutTax = RO_TAXES.filter((tax) => tax.xmlid !== 'tvac_21');
    expect(() => roChartTemplateDefaults(RO_ACCOUNTS, withoutTax)).toThrow(RoLoadError);
    // An unrelated removal changes nothing.
    expect(() =>
      roChartTemplateDefaults(RO_ACCOUNTS.filter((account) => account.xmlid !== 'pcg_1011')),
    ).not.toThrow();
  });
});
