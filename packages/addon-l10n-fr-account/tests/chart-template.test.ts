import { describe, expect, test } from 'bun:test';

import {
  BANK_FEES_RECO_ACCOUNT_DOMAIN,
  BANK_FEES_RECO_ACCOUNT_LIMIT,
  derefAccountTagsTemplateCode,
  FR_ACCOUNT_DEFAULTS,
  FR_ASSO_COMPANY_DEFAULTS,
  FR_ASSO_TEMPLATE,
  FR_CHILD_TEMPLATE_CODES,
  FR_CHILD_TEMPLATES,
  FR_COMPANY_DEFAULTS,
  FR_COMPANY_DEFAULTS_BY_TEMPLATE,
  FR_COMP_COMPANY_DEFAULTS,
  FR_COMP_TEMPLATE,
  FR_JOURNAL_DEFAULTS,
  FR_TEMPLATE,
  type FrTemplateRefModel,
  type FrTemplateValue,
} from '@odoo/addon-l10n-fr-account';

/** odoo-old/addons/l10n_fr_account/models/template_fr*.py and the child templates. */
const ref = (model: FrTemplateRefModel, xmlid: string): FrTemplateValue => ({
  kind: 'ref',
  model,
  xmlid,
});
const literal = (value: string | number | boolean): FrTemplateValue => ({ kind: 'literal', value });
const account = (xmlid: string) => ref('account.account', xmlid);
const tax = (xmlid: string) => ref('account.tax', xmlid);
const country = (xmlid: string) => ref('res.country', xmlid);

describe('French chart templates', () => {
  test('the three French templates keep the source header values', () => {
    expect(FR_TEMPLATE).toEqual({
      code: 'fr',
      name: 'General accounting plan',
      parent: null,
      visible: false,
      sequence: null,
      codeDigits: 6,
    });
    expect(FR_ASSO_TEMPLATE).toEqual({
      code: 'fr_asso',
      name: 'Associations accounting plan',
      parent: 'fr',
      visible: null,
      sequence: null,
      codeDigits: 6,
    });
    expect(FR_COMP_TEMPLATE).toEqual({
      code: 'fr_comp',
      name: 'Companies accounting plan',
      parent: 'fr',
      visible: null,
      sequence: 0,
      codeDigits: 6,
    });
  });

  test('the six child templates delegate to fr_comp with 6 digits', () => {
    expect(FR_CHILD_TEMPLATE_CODES).toEqual(['mc', 'gf', 'gp', 'mq', 're', 'yt']);
    for (const code of FR_CHILD_TEMPLATE_CODES) {
      const template = FR_CHILD_TEMPLATES[code];
      expect(template.code).toBe(code);
      expect(template.parent).toBe('fr_comp');
      expect(template.codeDigits).toBe('6');
      expect(derefAccountTagsTemplateCode(code)).toBe('fr_comp');
    }
    for (const code of ['fr', 'fr_asso', 'fr_comp', 'de']) {
      expect(derefAccountTagsTemplateCode(code)).toBe(code);
    }
  });

  test('journals only force refund sequences', () => {
    expect(FR_JOURNAL_DEFAULTS).toEqual({
      sale: { refund_sequence: literal(true) },
      purchase: { refund_sequence: literal(true) },
    });
  });

  test('the fr account defaults map stock accounts', () => {
    expect(FR_ACCOUNT_DEFAULTS).toEqual({
      pcg_31_account: {
        account_stock_expense_id: account('pcg_601_account'),
        account_stock_variation_id: account('pcg_6031'),
      },
    });
  });

  test('the bank fees reconciliation search is exact and limited to one', () => {
    expect(BANK_FEES_RECO_ACCOUNT_DOMAIN).toEqual([
      ['code', '=', '627800'],
      ['account_type', '=', 'expense'],
      ['name', '=', 'Other expenses and commissions on services supplied'],
    ]);
    expect(BANK_FEES_RECO_ACCOUNT_LIMIT).toBe(1);
  });

  test('the fr company defaults are every field of _get_fr_res_company', () => {
    expect(FR_COMPANY_DEFAULTS).toEqual({
      account_fiscal_country_id: country('base.fr'),
      bank_account_code_prefix: literal('512'),
      cash_account_code_prefix: literal('53'),
      transfer_account_code_prefix: literal('58'),
      income_currency_exchange_account_id: account('pcg_766'),
      expense_currency_exchange_account_id: account('pcg_666'),
      account_journal_suspense_account_id: account('pcg_471'),
      account_journal_early_pay_discount_loss_account_id: account('pcg_665'),
      account_journal_early_pay_discount_gain_account_id: account('pcg_765'),
      deferred_expense_account_id: account('pcg_486'),
      deferred_revenue_account_id: account('pcg_487'),
      l10n_fr_rounding_difference_loss_account_id: account('pcg_658'),
      l10n_fr_rounding_difference_profit_account_id: account('pcg_758'),
      account_sale_tax_id: tax('tva_normale'),
      account_purchase_tax_id: tax('tva_acq_normale'),
    });
    expect(Object.keys(FR_COMPANY_DEFAULTS)).toHaveLength(15);
  });

  test('the fr_asso company defaults add the association account set', () => {
    expect(FR_ASSO_COMPANY_DEFAULTS).toEqual({
      ...FR_COMPANY_DEFAULTS,
      expense_account_id: account('pcg_607_account'),
      income_account_id: account('pcg_707_account'),
      receivable_account_id: account('pcg_411_account'),
      payable_account_id: account('pcg_401_account'),
      downpayment_account_id: account('pcg_4191'),
      account_stock_valuation_id: account('pcg_31_account'),
    });
    expect(Object.keys(FR_ASSO_COMPANY_DEFAULTS)).toHaveLength(21);
  });

  test('the fr_comp company defaults use the companies plan accounts', () => {
    expect(FR_COMP_COMPANY_DEFAULTS).toEqual({
      ...FR_COMPANY_DEFAULTS,
      account_default_pos_receivable_account_id: account('fr_pcg_recv_pos'),
      l10n_fr_rounding_difference_loss_account_id: account('pcg_4768'),
      l10n_fr_rounding_difference_profit_account_id: account('pcg_4778'),
      receivable_account_id: account('fr_pcg_recv'),
      payable_account_id: account('fr_pcg_pay'),
      expense_account_id: account('pcg_607_account'),
      income_account_id: account('pcg_707_account'),
      downpayment_account_id: account('pcg_4191'),
      account_stock_valuation_id: account('pcg_31_account'),
    });
    expect(Object.keys(FR_COMP_COMPANY_DEFAULTS)).toHaveLength(22);
  });

  test('the company defaults are indexed by template code', () => {
    expect(Object.keys(FR_COMPANY_DEFAULTS_BY_TEMPLATE)).toEqual(['fr', 'fr_asso', 'fr_comp']);
    expect(FR_COMPANY_DEFAULTS_BY_TEMPLATE.fr).toBe(FR_COMPANY_DEFAULTS);
    expect(FR_COMPANY_DEFAULTS_BY_TEMPLATE.fr_asso).toBe(FR_ASSO_COMPANY_DEFAULTS);
    expect(FR_COMPANY_DEFAULTS_BY_TEMPLATE.fr_comp).toBe(FR_COMP_COMPANY_DEFAULTS);
  });
});
