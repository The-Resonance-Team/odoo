import { describe, expect, test } from 'bun:test';

import {
  KE_ACCOUNTS,
  KE_TAXES,
  KE_TAX_GROUPS,
  KeTemplateError,
  keChartTemplateDefaults,
  type KeTemplateDefaultValue,
} from '@odoo/addon-l10n-ke';

const literal = (value: string | boolean): KeTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): KeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): KeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): KeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): KeTemplateError => {
  try {
    run();
  } catch (error) {
    return error as KeTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('keChartTemplateDefaults (l10n_ke/models/template_ke.py:9-49)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(keChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        anglo_saxon_accounting: literal(true),
        account_fiscal_country_id: country('base.ke'),
        bank_account_code_prefix: literal('12000'),
        cash_account_code_prefix: literal('12500'),
        transfer_account_code_prefix: literal('12100'),
        account_default_pos_receivable_account_id: account('ke110010'),
        income_currency_exchange_account_id: account('ke5144'),
        expense_currency_exchange_account_id: account('ke5144'),
        account_journal_early_pay_discount_loss_account_id: account('ke5147'),
        account_journal_early_pay_discount_gain_account_id: account('ke400710'),
        default_cash_difference_income_account_id: account('ke5146'),
        default_cash_difference_expense_account_id: account('ke5146'),
        account_sale_tax_id: tax('ST16'),
        account_purchase_tax_id: tax('PT16'),
        tax_exigibility: literal('True'),
        expense_account_id: account('ke5001'),
        income_account_id: account('ke4001'),
        receivable_account_id: account('ke1100'),
        payable_account_id: account('ke2100'),
        account_stock_valuation_id: account('ke1001'),
      },
      accounts: {
        ke1001: {
          account_stock_expense_id: account('ke5001'),
          account_stock_variation_id: account('ke500105'),
        },
      },
    });
  });

  test('every target resolves in the shipped bundle', () => {
    const defaults = keChartTemplateDefaults();
    const accounts = new Set(KE_ACCOUNTS.map((row) => row.xmlid));
    const taxes = new Set(KE_TAXES.map((row) => row.xmlid));
    const countries = new Set(
      KE_TAX_GROUPS.map((row) => `base.${String(row.countryCode).toLowerCase()}`),
    );
    const values = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of values) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accounts.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxes.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countries.has(value.xmlid)).toBe(true);
    }
  });

  test('a missing account target fails closed', () => {
    const without = KE_ACCOUNTS.filter((row) => row.xmlid !== 'ke5147');
    const error = thrown(() => keChartTemplateDefaults(without));
    expect(error).toBeInstanceOf(KeTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_journal_early_pay_discount_loss_account_id');
    expect(error.message).toContain('account.account ke5147');
  });

  test('a missing tax target fails closed', () => {
    const without = KE_TAXES.filter((row) => row.xmlid !== 'PT16');
    const error = thrown(() => keChartTemplateDefaults(KE_ACCOUNTS, without));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_purchase_tax_id');
    expect(error.message).toContain('account.tax PT16');
  });

  test('a missing country target fails closed', () => {
    const error = thrown(() => keChartTemplateDefaults(KE_ACCOUNTS, KE_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_fiscal_country_id');
    expect(error.message).toContain('res.country base.ke');
  });
});
