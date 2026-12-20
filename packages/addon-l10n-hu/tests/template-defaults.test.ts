import { describe, expect, test } from 'bun:test';

import {
  HU_ACCOUNTS,
  HU_TAXES,
  HU_TAX_GROUPS,
  huChartTemplateDefaults,
  type HuTemplateDefaultValue,
  type HuTemplateRefModel,
} from '@odoo/addon-l10n-hu';

const ref = (model: HuTemplateRefModel, xmlid: string): HuTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});
const literal = (value: string | boolean): HuTemplateDefaultValue => ({ kind: 'literal', value });

describe('HU chart-template defaults (template_hu.py)', () => {
  const defaults = huChartTemplateDefaults();

  test('code_digits is 6', () => {
    expect(defaults.codeDigits).toBe('6');
  });

  test('res.company defaults are exactly the 13 fields of template_hu.py', () => {
    expect(defaults.company).toEqual({
      accountFiscalCountryId: ref('res.country', 'base.hu'),
      bankAccountCodePrefix: literal('384'),
      cashAccountCodePrefix: literal('381'),
      transferAccountCodePrefix: literal('389'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_hu_976'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_hu_876'),
      accountSaleTaxId: ref('account.tax', 'F27'),
      accountPurchaseTaxId: ref('account.tax', 'V27'),
      expenseAccountId: ref('account.account', 'l10n_hu_811'),
      incomeAccountId: ref('account.account', 'l10n_hu_911'),
      receivableAccountId: ref('account.account', 'l10n_hu_311'),
      payableAccountId: ref('account.account', 'l10n_hu_454'),
      accountStockValuationId: ref('account.account', 'l10n_hu_211'),
    });
    expect(Object.keys(defaults.company)).toHaveLength(13);
  });

  test('account.account defaults are the stock accounts of l10n_hu_211', () => {
    expect(defaults.accounts).toEqual({
      l10n_hu_211: {
        accountStockExpenseId: ref('account.account', 'l10n_hu_5111'),
        accountStockVariationId: ref('account.account', 'l10n_hu_581'),
      },
    });
  });

  test('the Odoo file defines no journal template', () => {
    expect(defaults).not.toHaveProperty('journals');
  });

  test('fails closed when a referenced account is missing', () => {
    expect(() =>
      huChartTemplateDefaults(HU_ACCOUNTS.filter((account) => account.xmlid !== 'l10n_hu_976')),
    ).toThrow('unknown_template_default_target: company.incomeCurrencyExchangeAccountId');
  });

  test('fails closed when a referenced tax or country is missing', () => {
    expect(() =>
      huChartTemplateDefaults(
        HU_ACCOUNTS,
        HU_TAXES.filter((t) => t.xmlid !== 'V27'),
      ),
    ).toThrow('unknown_template_default_target: company.accountPurchaseTaxId');
    expect(() => huChartTemplateDefaults(HU_ACCOUNTS, HU_TAXES, [])).toThrow(
      'unknown_template_default_target: company.accountFiscalCountryId',
    );
    expect(huChartTemplateDefaults(HU_ACCOUNTS, HU_TAXES, HU_TAX_GROUPS).codeDigits).toBe('6');
  });
});
