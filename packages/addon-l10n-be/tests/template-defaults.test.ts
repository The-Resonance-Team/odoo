import { describe, expect, test } from 'bun:test';

import {
  BeDataError,
  beAccountDefaults,
  beChartTemplateDefaults,
  beCompanyDefaults,
  beJournalDefaults,
  beTemplateAccounts,
  beTemplateMetadata,
  type BeTemplateDefaultValue,
} from '@odoo/addon-l10n-be';

const literal = (value: string | boolean | number): BeTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const account = (xmlid: string): BeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): BeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const position = (xmlid: string): BeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.fiscal.position',
  xmlid,
});
const country = (xmlid: string): BeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): BeDataError => {
  try {
    run();
  } catch (error) {
    return error as BeDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('beTemplateMetadata (template_be*.py)', () => {
  test('base template', () => {
    expect(beTemplateMetadata('be')).toEqual({
      name: { en_US: 'Base' },
      parent: null,
      codeDigits: '6',
      sequence: null,
      visible: false,
    });
  });

  test('company template', () => {
    // template_be_comp.py:30-37: sequence is set explicitly to 0.
    expect(beTemplateMetadata('be_comp')).toEqual({
      name: { en_US: 'Companies' },
      parent: 'be',
      codeDigits: '6',
      sequence: 0,
      visible: true,
    });
  });

  test('association template', () => {
    expect(beTemplateMetadata('be_asso')).toEqual({
      name: { en_US: 'Associations and Foundations' },
      parent: 'be',
      codeDigits: '6',
      sequence: null,
      visible: true,
    });
  });
});

describe('beCompanyDefaults (template_be.py:23-46)', () => {
  test('pins every base company default', () => {
    expect(beCompanyDefaults('be')).toEqual({
      account_fiscal_country_id: country('base.be'),
      bank_account_code_prefix: literal('550'),
      cash_account_code_prefix: literal('570'),
      transfer_account_code_prefix: literal('580'),
      account_default_pos_receivable_account_id: account('a4001'),
      income_currency_exchange_account_id: account('a754'),
      expense_currency_exchange_account_id: account('a654'),
      account_journal_suspense_account_id: account('a499'),
      account_journal_early_pay_discount_loss_account_id: account('a657000'),
      account_journal_early_pay_discount_gain_account_id: account('a757000'),
      account_sale_tax_id: tax('attn_VAT-OUT-21-L'),
      account_purchase_tax_id: tax('attn_VAT-IN-V81-21'),
      account_purchase_receipt_fiscal_position_id: position('fiscal_position_template_6'),
      default_cash_difference_income_account_id: account('a757100'),
      default_cash_difference_expense_account_id: account('a657100'),
      transfer_account_id: account('a58'),
      expense_account_id: account('a600'),
      income_account_id: account('a7000'),
      receivable_account_id: account('a400'),
      payable_account_id: account('a440'),
      downpayment_account_id: account('a46'),
      account_stock_valuation_id: account('a300'),
    });
  });

  test('child templates only set the fiscal country and prefixes', () => {
    // template_be_comp.py:39-49 and template_be_asso.py:38-48.
    const child = {
      account_fiscal_country_id: country('base.be'),
      bank_account_code_prefix: literal('550'),
      cash_account_code_prefix: literal('570'),
      transfer_account_code_prefix: literal('580'),
    };
    expect(beCompanyDefaults('be_comp')).toEqual(child);
    expect(beCompanyDefaults('be_asso')).toEqual(child);
  });
});

describe('beJournalDefaults (template_be.py:48-54)', () => {
  test('sale and purchase journals keep separate refund sequences', () => {
    expect(beJournalDefaults()).toEqual({
      sale: { refund_sequence: literal(true) },
      purchase: { refund_sequence: literal(true) },
    });
  });
});

describe('beAccountDefaults (template_be.py:100-124)', () => {
  test('pins the account count and the stock valuation links', () => {
    const defaults = beAccountDefaults();
    expect(Object.keys(defaults).length).toBe(22);
    expect(defaults['a215000']).toEqual({
      asset_depreciation_account_id: account('a215009'),
      asset_expense_account_id: account('a6301'),
    });
    expect(defaults['a241001']).toEqual({
      asset_depreciation_account_id: account('a241009'),
      asset_expense_account_id: account('a6302'),
    });
    expect(defaults['a300']).toEqual({
      account_stock_expense_id: account('a600'),
      account_stock_variation_id: account('a6090'),
    });
  });
});

describe('beChartTemplateDefaults', () => {
  test('every template resolves against the shipped bundle', () => {
    for (const template of ['be', 'be_comp', 'be_asso'] as const) {
      const defaults = beChartTemplateDefaults(template);
      expect(defaults.template).toEqual(beTemplateMetadata(template));
      if (template === 'be') {
        expect(Object.keys(defaults.journals).length).toBe(2);
        expect(Object.keys(defaults.accounts).length).toBe(22);
      } else {
        expect(defaults.journals).toEqual({});
        expect(defaults.accounts).toEqual({});
      }
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutA4001 = beTemplateAccounts('be').filter((row) => row.xmlid !== 'a4001');
    const error = thrown(() => beChartTemplateDefaults('be', withoutA4001));
    expect(error).toBeInstanceOf(BeDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_default_pos_receivable_account_id');
    expect(error.message).toContain('account.account a4001');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutPurchaseTax = beTemplateAccounts('be');
    const error = thrown(() => beChartTemplateDefaults('be', withoutPurchaseTax, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_sale_tax_id');
    expect(error.message).toContain('account.tax attn_VAT-OUT-21-L');
  });
});
