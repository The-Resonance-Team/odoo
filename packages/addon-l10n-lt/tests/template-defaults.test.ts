import { describe, expect, test } from 'bun:test';

import {
  LT_ACCOUNTS,
  LT_TAGS,
  LT_TAXES,
  LT_TAX_GROUPS,
  ltChartTemplateDefaults,
  ltLiquidityAccountTagXmlids,
  ltReferencedTagRows,
  ltUtilityBankAccountTags,
  type LtTemplateDefaultValue,
} from '@odoo/addon-l10n-lt';

const literal = (value: string | boolean): LtTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const account = (xmlid: string): LtTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): LtTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): LtTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): Error => {
  try {
    run();
  } catch (error) {
    return error as Error;
  }
  throw new Error('expected the mapping to throw');
};

describe('ltChartTemplateDefaults (l10n_lt template_lt.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(ltChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_lt_res_company, template_lt.py:19-43
        anglo_saxon_accounting: literal(true),
        account_fiscal_country_id: country('base.lt'),
        bank_account_code_prefix: literal('271'),
        cash_account_code_prefix: literal('272'),
        transfer_account_code_prefix: literal('273'),
        account_default_pos_receivable_account_id: account('account_account_template_2411'),
        income_currency_exchange_account_id: account('account_account_template_5803'),
        expense_currency_exchange_account_id: account('account_account_template_6803'),
        account_journal_early_pay_discount_loss_account_id: account('account_account_template_509'),
        account_journal_early_pay_discount_gain_account_id: account(
          'account_account_template_6209',
        ),
        account_sale_tax_id: tax('account_tax_template_sales_21'),
        account_purchase_tax_id: tax('account_tax_template_purchase_21'),
        expense_account_id: account('account_account_template_6000'),
        income_account_id: account('account_account_template_5000'),
        receivable_account_id: account('account_account_template_2410'),
        payable_account_id: account('account_account_template_4430'),
        account_stock_valuation_id: account('account_account_template_2010'),
      },
      accounts: {
        // _get_lt_account_account, template_lt.py:59-66
        account_account_template_2010: {
          account_stock_expense_id: account('account_account_template_6208'),
          account_stock_variation_id: account('account_account_template_6005'),
        },
      },
    });
  });

  test('every xmlid target is a record of the LT bundle', () => {
    const defaults = ltChartTemplateDefaults();
    const accountXmlids = new Set(LT_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(LT_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      LT_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    const rows = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of rows) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = LT_ACCOUNTS.filter(
      (row) => row.xmlid !== 'account_account_template_4430',
    );
    const error = thrown(() => ltChartTemplateDefaults(withoutPayable));
    expect(error.message).toContain('company.payable_account_id');
    expect(error.message).toContain('account.account account_account_template_4430');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = LT_TAXES.filter((row) => row.xmlid !== 'account_tax_template_sales_21');
    const error = thrown(() => ltChartTemplateDefaults(LT_ACCOUNTS, withoutSaleTax));
    expect(error.message).toContain('company.account_sale_tax_id');
    expect(error.message).toContain('account.tax account_tax_template_sales_21');
  });

  test('an account chart default target missing from the bundle fails closed', () => {
    const withoutStockExpense = LT_ACCOUNTS.filter(
      (row) => row.xmlid !== 'account_account_template_6208',
    );
    const error = thrown(() => ltChartTemplateDefaults(withoutStockExpense));
    expect(error.message).toContain(
      'account.account_account_template_2010.account_stock_expense_id',
    );
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => ltChartTemplateDefaults(LT_ACCOUNTS, LT_TAXES, []));
    expect(error.message).toContain('company.account_fiscal_country_id');
    expect(error.message).toContain('res.country base.lt');
  });
});

describe('liquidity and utility-bank account tags', () => {
  test('new liquidity accounts get the B.4 cash tag only in Lithuania', () => {
    expect(ltLiquidityAccountTagXmlids('LT')).toEqual(['l10n_lt.account_account_tag_b_4']);
    expect(ltLiquidityAccountTagXmlids('LV')).toEqual([]);
    expect(ltLiquidityAccountTagXmlids('')).toEqual([]);
    expect(ltLiquidityAccountTagXmlids(null)).toEqual([]);
  });

  test('template lt tags the four utility accounts, other templates nothing', () => {
    expect(ltUtilityBankAccountTags('lt')).toEqual({
      account_journal_suspense_account_id: ['l10n_lt.account_account_tag_b_4'],
      transfer_account_id: ['l10n_lt.account_account_tag_b_4'],
      default_cash_difference_income_account_id: [
        'l10n_lt.account_account_tag_6_other_operating_results',
      ],
      default_cash_difference_expense_account_id: [
        'l10n_lt.account_account_tag_6_other_operating_results',
      ],
    });
    expect(ltUtilityBankAccountTags('vn')).toBeNull();
    expect(ltUtilityBankAccountTags('')).toBeNull();
  });

  test('the referenced tags resolve in the bundle and fail closed when missing', () => {
    expect(ltReferencedTagRows().map((row) => row.xmlid)).toEqual([
      'account_account_tag_b_4',
      'account_account_tag_6_other_operating_results',
    ]);
    const withoutCashTag = LT_TAGS.filter((row) => row.xmlid !== 'account_account_tag_b_4');
    expect(thrown(() => ltReferencedTagRows(withoutCashTag)).message).toContain(
      'l10n_lt.account_account_tag_b_4',
    );
  });
});
