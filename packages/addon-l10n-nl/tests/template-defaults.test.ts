import { describe, expect, test } from 'bun:test';

import {
  NL_ACCOUNTS,
  NlDataError,
  NL_TAXES,
  NL_TAX_GROUPS,
  nlChartTemplateDefaults,
  type NlTemplateDefaultValue,
} from '@odoo/addon-l10n-nl';

const literal = (value: string | boolean): NlTemplateDefaultValue => ({ kind: 'literal', value });
const account = (key: string): NlTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  key,
});
const tax = (key: string): NlTemplateDefaultValue => ({ kind: 'ref', model: 'account.tax', key });
const country = (key: string): NlTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  key,
});

const thrown = (run: () => unknown): NlDataError => {
  try {
    run();
  } catch (error) {
    return error as NlDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('nlChartTemplateDefaults (l10n_nl template_nl.py)', () => {
  test('pins every default of the source with its target', () => {
    expect(nlChartTemplateDefaults()).toEqual({
      templateCode: 'nl',
      codeDigits: '6',
      company: {
        // _get_nl_res_company, template_nl.py:15-41
        anglo_saxon_accounting: literal(true),
        account_fiscal_country_id: country('base.nl'),
        bank_account_code_prefix: literal('103'),
        cash_account_code_prefix: literal('101'),
        transfer_account_code_prefix: literal('1060'),
        account_default_pos_receivable_account_id: account('recv_pos'),
        income_currency_exchange_account_id: account('8920'),
        expense_currency_exchange_account_id: account('4920'),
        account_journal_early_pay_discount_loss_account_id: account('7065'),
        account_journal_early_pay_discount_gain_account_id: account('8065'),
        l10n_nl_rounding_difference_loss_account_id: account('4960'),
        l10n_nl_rounding_difference_profit_account_id: account('4950'),
        account_sale_tax_id: tax('btw_21'),
        account_purchase_tax_id: tax('btw_21_buy'),
        expense_account_id: account('7001'),
        income_account_id: account('8001'),
        receivable_account_id: account('recv'),
        payable_account_id: account('pay'),
        deferred_expense_account_id: account('1205'),
        deferred_revenue_account_id: account('1405'),
        account_stock_valuation_id: account('3001'),
      },
      accounts: {
        // _get_nl_account_account, template_nl.py:43-50
        '3001': {
          account_stock_expense_id: account('7000'),
          account_stock_variation_id: account('7090'),
        },
      },
    });
  });

  test('counts the source mappings', () => {
    const defaults = nlChartTemplateDefaults();
    expect(Object.keys(defaults.company)).toHaveLength(21);
    expect(Object.keys(defaults.accounts)).toEqual(['3001']);
    expect(Object.keys(defaults.accounts['3001'] ?? {})).toHaveLength(2);
  });

  test('fails closed on a missing account, tax or country', () => {
    const noAccounts = thrown(() => nlChartTemplateDefaults([]));
    expect(noAccounts).toBeInstanceOf(NlDataError);
    expect(noAccounts.code).toBe('unknown_template_default_target');
    expect(noAccounts.message).toContain('account.account recv_pos');

    const noTaxes = thrown(() => nlChartTemplateDefaults(NL_ACCOUNTS, []));
    expect(noTaxes.code).toBe('unknown_template_default_target');
    expect(noTaxes.message).toContain('account.tax btw_21');

    const noCountry = thrown(() => nlChartTemplateDefaults(NL_ACCOUNTS, NL_TAXES, []));
    expect(noCountry.code).toBe('unknown_template_default_target');
    expect(noCountry.message).toContain('res.country base.nl');
  });

  test('every shipped target resolves', () => {
    expect(() => nlChartTemplateDefaults(NL_ACCOUNTS, NL_TAXES, NL_TAX_GROUPS)).not.toThrow();
  });
});
