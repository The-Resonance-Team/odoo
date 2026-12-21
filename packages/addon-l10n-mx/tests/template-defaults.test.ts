import { describe, expect, test } from 'bun:test';

import {
  MX_ACCOUNTS,
  MX_ACCOUNT_PARENT_XMLIDS,
  MX_TAXES,
  MX_TAX_GROUPS,
  MxPortError,
  mxAccountParentXmlid,
  mxCashDifferenceAccountDefaults,
  mxChartTemplateDefaults,
  type MxTemplateDefaultValue,
  type MxTemplateFieldValues,
} from '@odoo/addon-l10n-mx';

const plain = (value: MxTemplateDefaultValue): string | boolean => {
  if (value.kind === 'literal') return value.value;
  if (value.kind === 'text') return 'text:' + (value.value.en_US ?? '');
  return value.model + ':' + value.xmlid;
};

const plainFields = (fields: MxTemplateFieldValues): Record<string, string | boolean> =>
  Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, plain(value)]));

describe('MX chart-template defaults', () => {
  test('_get_mx_template_data: nine code digits', () => {
    expect(mxChartTemplateDefaults().codeDigits).toBe('9');
  });

  test('_get_mx_res_company pins every company default', () => {
    expect(plainFields(mxChartTemplateDefaults().company)).toEqual({
      display_invoice_amount_total_words: true,
      anglo_saxon_accounting: true,
      account_fiscal_country_id: 'res.country:base.mx',
      bank_account_code_prefix: '102.01.0',
      cash_account_code_prefix: '101.01.0',
      transfer_account_code_prefix: '102.01.01',
      account_default_pos_receivable_account_id: 'account.account:cuenta105_02',
      income_currency_exchange_account_id: 'account.account:cuenta702_01',
      expense_currency_exchange_account_id: 'account.account:cuenta701_01',
      deferred_expense_account_id: 'account.account:cuenta173_01',
      account_journal_early_pay_discount_loss_account_id: 'account.account:cuenta402_01',
      account_journal_early_pay_discount_gain_account_id: 'account.account:cuenta503_01',
      tax_cash_basis_journal_id: 'account.journal:cbmx',
      account_sale_tax_id: 'account.tax:tax12',
      account_purchase_tax_id: 'account.tax:tax14',
      expense_account_id: 'account.account:cuenta601_84',
      income_account_id: 'account.account:cuenta401_01',
      receivable_account_id: 'account.account:cuenta105_01',
      payable_account_id: 'account.account:cuenta201_01',
      account_cash_basis_base_account_id: 'account.account:cuenta801_01_99',
      l10n_mx_income_return_discount_account_id: 'account.account:cuenta402_01',
      l10n_mx_income_re_invoicing_account_id: 'account.account:cuenta402_04',
      account_stock_valuation_id: 'account.account:cuenta115_01',
    });
  });

  test('_get_mx_account_journal pins both journals', () => {
    const journals = mxChartTemplateDefaults().journals;
    expect(Object.keys(journals)).toEqual(['cbmx', 'cash']);
    expect(plainFields(journals['cbmx'] as MxTemplateFieldValues)).toEqual({
      type: 'general',
      name: 'text:Effectively Paid',
      code: 'CBMX',
      default_account_id: 'account.account:cuenta118_01',
      show_on_dashboard: true,
    });
    expect(plainFields(journals['cash'] as MxTemplateFieldValues)).toEqual({
      name: 'text:Cash',
      type: 'cash',
    });
  });

  test('_get_mx_account_account pins every account default', () => {
    const accounts = mxChartTemplateDefaults().accounts;
    expect(Object.keys(accounts)).toHaveLength(10);
    expect(plainFields(accounts['cuenta115_01'] as MxTemplateFieldValues)).toEqual({
      account_stock_variation_id: 'account.account:cuenta501_02',
    });
    expect(plainFields(accounts['cuenta153_01_01'] as MxTemplateFieldValues)).toEqual({
      asset_depreciation_account_id: 'account.account:cuenta171_02_01',
      asset_expense_account_id: 'account.account:cuenta613_02_01',
    });
    expect(plainFields(accounts['cuenta179_01_01'] as MxTemplateFieldValues)).toEqual({
      asset_depreciation_account_id: 'account.account:cuenta183_07_01',
      asset_expense_account_id: 'account.account:cuenta614_07_01',
    });
  });

  test('every shipped default target resolves in the bundle', () => {
    const defaults = mxChartTemplateDefaults();
    const known = {
      'account.account': new Set(MX_ACCOUNTS.map((row) => row.xmlid)),
      'account.tax': new Set(MX_TAXES.map((row) => row.xmlid)),
      'account.journal': new Set(Object.keys(defaults.journals)),
    };
    const visit = (fields: MxTemplateFieldValues): number => {
      let refs = 0;
      for (const value of Object.values(fields)) {
        if (value.kind !== 'ref') continue;
        refs += 1;
        if (value.model === 'res.country') {
          expect(value.xmlid).toBe('base.mx');
        } else {
          expect(known[value.model].has(value.xmlid)).toBe(true);
        }
      }
      return refs;
    };
    let refs = visit(defaults.company);
    for (const fields of Object.values(defaults.journals)) refs += visit(fields);
    for (const fields of Object.values(defaults.accounts)) refs += visit(fields);
    expect(refs).toBe(18 + 1 + 19);
  });

  test('_get_account_parent_xmlid maps five MX prefixes only', () => {
    expect(Object.keys(MX_ACCOUNT_PARENT_XMLIDS)).toHaveLength(5);
    const accounts = new Set(MX_ACCOUNTS.map((row) => row.xmlid));
    for (const [prefix, xmlid] of Object.entries(MX_ACCOUNT_PARENT_XMLIDS)) {
      expect(mxAccountParentXmlid(prefix)).toBe(xmlid);
      expect(accounts.has(xmlid)).toBe(true);
    }
    expect(mxAccountParentXmlid('101.01.0', 'us')).toBeNull();
    expect(mxAccountParentXmlid('999')).toBeNull();
  });

  test('_get_accounts_data_values adds cash differences only for MX', () => {
    expect(mxCashDifferenceAccountDefaults('MX')).toEqual([
      {
        field: 'default_cash_difference_income_account_id',
        name: { en_US: 'Other Income' },
        parentXmlid: 'account_subgroup_otros_ingresos_1',
        code: '403.01.01',
      },
      {
        field: 'default_cash_difference_expense_account_id',
        name: { en_US: 'Cash Difference Loss' },
        parentXmlid: 'account_subgroup_otros_gastos_generales',
        code: '601.84.02',
      },
    ]);
    expect(mxCashDifferenceAccountDefaults('US')).toEqual([]);
    expect(mxCashDifferenceAccountDefaults(null)).toEqual([]);
  });

  test('fails closed when a target is missing from the bundle', () => {
    expect(() =>
      mxChartTemplateDefaults(MX_ACCOUNTS.filter((row) => row.xmlid !== 'cuenta105_02')),
    ).toThrow(MxPortError);
    try {
      mxChartTemplateDefaults(MX_ACCOUNTS.filter((row) => row.xmlid !== 'cuenta105_02'));
    } catch (error) {
      expect((error as MxPortError).code).toBe('unknown_template_default_target');
      expect((error as MxPortError).message).toContain(
        'company.account_default_pos_receivable_account_id',
      );
    }
    expect(() =>
      mxChartTemplateDefaults(
        MX_ACCOUNTS,
        MX_TAXES.filter((row) => row.xmlid !== 'tax12'),
      ),
    ).toThrow(MxPortError);
    expect(() => mxChartTemplateDefaults(MX_ACCOUNTS, MX_TAXES, [])).toThrow(MxPortError);
    expect(MX_TAX_GROUPS).toHaveLength(14);
  });
});
