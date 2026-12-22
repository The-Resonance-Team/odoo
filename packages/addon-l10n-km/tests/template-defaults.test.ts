import { describe, expect, test } from 'bun:test';

import {
  KM_ACCOUNT_SOURCE,
  KM_COMPANY_OVERRIDES,
  KM_SYSCEBNL_ACCOUNT_SOURCE,
  KM_SYSCEBNL_COMPANY_OVERRIDES,
  KM_SYSCEBNL_TAXES,
  KM_SYSCEBNL_TEMPLATE_LAYER,
  KM_TAXES,
  KM_TEMPLATE_LAYER,
  SYSCOHADA_COMPANY_DEFAULTS,
  SYSCOHADA_TEMPLATE_LAYER,
  SYSCEBNL_COMPANY_DEFAULTS,
  SYSCEBNL_TEMPLATE_LAYER,
  kmCompanyDefaults,
  kmEffectiveTemplateData,
  kmSyscebnlCompanyDefaults,
  kmSyscebnlEffectiveTemplateData,
  mergeTemplateLayers,
  type KmTemplateDefaultValue,
} from '@odoo/addon-l10n-km';

const literal = (value: string | boolean): KmTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): KmTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): KmTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): KmTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

describe('template layers (template_km.py, template_km_syscebnl.py)', () => {
  test('pins the km layer', () => {
    expect(KM_TEMPLATE_LAYER).toEqual({
      name: { en_US: 'SYSCOHADA for Companies' },
      parent: 'syscohada',
      codeDigits: '6',
    });
  });

  test('pins the km_syscebnl layer', () => {
    expect(KM_SYSCEBNL_TEMPLATE_LAYER).toEqual({
      name: { en_US: 'SYSCEBNL for Associations' },
      parent: 'syscebnl',
      codeDigits: '6',
    });
  });

  test('applies the parent layer last, so the parent name wins', () => {
    // _get_chart_template_data iterates [None] + child-first parent chain
    // (chart_template.py:855-887, :1280-1287); dict.update replaces the name.
    expect(kmEffectiveTemplateData()).toEqual({
      name: { en_US: 'SYSCOHADA - Revised' },
      parent: 'syscohada',
      codeDigits: '6',
    });
    expect(kmSyscebnlEffectiveTemplateData()).toEqual({
      name: { en_US: 'SYSCEBNL' },
      parent: 'syscebnl',
      codeDigits: '6',
    });
  });

  test('keeps keys a later layer does not set', () => {
    expect(mergeTemplateLayers([KM_TEMPLATE_LAYER, SYSCOHADA_TEMPLATE_LAYER])).toEqual(
      kmEffectiveTemplateData(),
    );
    expect(mergeTemplateLayers([KM_TEMPLATE_LAYER])).toEqual({
      name: { en_US: 'SYSCOHADA for Companies' },
      parent: 'syscohada',
      codeDigits: '6',
    });
    expect(mergeTemplateLayers([KM_TEMPLATE_LAYER, { codeDigits: '4' }])).toEqual({
      name: { en_US: 'SYSCOHADA for Companies' },
      parent: 'syscohada',
      codeDigits: '4',
    });
  });

  test('pins the parent layers transcribed from l10n_syscohada', () => {
    expect(SYSCOHADA_TEMPLATE_LAYER).toEqual({
      name: { en_US: 'SYSCOHADA - Revised' },
      codeDigits: '6',
    });
    expect(SYSCEBNL_TEMPLATE_LAYER).toEqual({ name: { en_US: 'SYSCEBNL' }, codeDigits: '6' });
  });
});

describe('company defaults (template_km.py:16-26)', () => {
  test('merges the km overrides over the SYSCOHADA mapping', () => {
    expect(kmCompanyDefaults()).toEqual({
      bankAccountCodePrefix: literal('521'),
      cashAccountCodePrefix: literal('571'),
      transferAccountCodePrefix: literal('585'),
      accountDefaultPosReceivableAccountId: account('pcg_4113'),
      incomeCurrencyExchangeAccountId: account('pcg_776'),
      expenseCurrencyExchangeAccountId: account('pcg_676'),
      accountJournalEarlyPayDiscountLossAccountId: account('pcg_6019'),
      accountJournalEarlyPayDiscountGainAccountId: account('pcg_7019'),
      expenseAccountId: account('pcg_6011'),
      incomeAccountId: account('pcg_7011'),
      receivableAccountId: account('pcg_4111'),
      payableAccountId: account('pcg_4011'),
      accountFiscalCountryId: country('base.km'),
      accountSaleTaxId: tax('tva_sale_10'),
      accountPurchaseTaxId: tax('tva_purchase'),
    });
  });

  test('merges the km_syscebnl overrides over the SYSCEBNL mapping', () => {
    expect(kmSyscebnlCompanyDefaults()).toEqual({
      bankAccountCodePrefix: literal('521'),
      cashAccountCodePrefix: literal('571'),
      transferAccountCodePrefix: literal('585'),
      accountDefaultPosReceivableAccountId: account('syscebnl_412'),
      incomeCurrencyExchangeAccountId: account('syscebnl_776'),
      expenseCurrencyExchangeAccountId: account('syscebnl_676'),
      accountJournalEarlyPayDiscountLossAccountId: account('syscebnl_601'),
      accountJournalEarlyPayDiscountGainAccountId: account('syscebnl_773'),
      defaultCashDifferenceExpenseAccountId: account('syscebnl_658'),
      defaultCashDifferenceIncomeAccountId: account('syscebnl_758'),
      expenseAccountId: account('syscebnl_601'),
      incomeAccountId: account('syscebnl_7051'),
      receivableAccountId: account('syscebnl_409'),
      payableAccountId: account('syscebnl_419'),
      accountFiscalCountryId: country('base.km'),
      accountSaleTaxId: tax('syscebnl_tva_sale_10'),
      accountPurchaseTaxId: tax('syscebnl_tva_purchase'),
    });
  });

  test('overrides exactly three fields and keeps a caller parent mapping intact', () => {
    expect(Object.keys(KM_COMPANY_OVERRIDES).sort()).toEqual([
      'accountFiscalCountryId',
      'accountPurchaseTaxId',
      'accountSaleTaxId',
    ]);
    expect(Object.keys(KM_SYSCEBNL_COMPANY_OVERRIDES).sort()).toEqual([
      'accountFiscalCountryId',
      'accountPurchaseTaxId',
      'accountSaleTaxId',
    ]);
    const parent = { bankAccountCodePrefix: literal('999') };
    expect(kmCompanyDefaults(parent)).toEqual({
      bankAccountCodePrefix: literal('999'),
      ...KM_COMPANY_OVERRIDES,
    });
    expect(SYSCOHADA_COMPANY_DEFAULTS.bankAccountCodePrefix).toEqual(literal('521'));
    expect(SYSCEBNL_COMPANY_DEFAULTS.bankAccountCodePrefix).toEqual(literal('521'));
  });

  test('the default sale and purchase taxes exist in the matching tax bundle', () => {
    const kmTaxIds = new Set(KM_TAXES.map((row) => row.xmlid));
    expect(kmTaxIds.has('tva_sale_10')).toBe(true);
    expect(kmTaxIds.has('tva_purchase')).toBe(true);
    const syscebnlTaxIds = new Set(KM_SYSCEBNL_TAXES.map((row) => row.xmlid));
    expect(syscebnlTaxIds.has('syscebnl_tva_sale_10')).toBe(true);
    expect(syscebnlTaxIds.has('syscebnl_tva_purchase')).toBe(true);
  });
});

describe('account template sources (template_km.py:28-30)', () => {
  test('both charts parse the parent module CSV, parent-first', () => {
    expect(KM_ACCOUNT_SOURCE).toEqual({
      templateCode: 'km',
      module: 'l10n_syscohada',
      templateCsvFiles: ['account.account-syscohada.csv'],
    });
    expect(KM_SYSCEBNL_ACCOUNT_SOURCE).toEqual({
      templateCode: 'km_syscebnl',
      module: 'l10n_syscohada',
      templateCsvFiles: ['account.account-syscebnl.csv'],
    });
  });
});
