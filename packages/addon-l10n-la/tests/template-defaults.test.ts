import { describe, expect, test } from 'bun:test';

import {
  LA_ACCOUNTS,
  LA_TAXES,
  LA_TAX_GROUPS,
  laAccountParentXmlid,
  laChartTemplateDefaults,
  type LaTemplateDefaultValue,
} from '@odoo/addon-l10n-la';

const literal = (value: string | boolean): LaTemplateDefaultValue => ({ kind: 'literal', value });
const text = (value: { en_US?: string; lo_LA?: string }): LaTemplateDefaultValue => ({
  kind: 'text',
  value,
});
const account = (xmlid: string): LaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): LaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): LaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

describe('laChartTemplateDefaults (l10n_la template_la.py)', () => {
  test('code_digits is 3: official codes are kept, nothing is padded', () => {
    // _get_la_template_data, template_la.py:9-14.
    expect(laChartTemplateDefaults().codeDigits).toBe('3');
  });

  test('pins the res.company defaults with their xmlid targets', () => {
    // _get_la_res_company, template_la.py:16-45 (keyed in Odoo by company id).
    expect(laChartTemplateDefaults().company).toEqual({
      accountFiscalCountryId: country('base.la'),
      bankAccountCodePrefix: literal('102'),
      cashAccountCodePrefix: literal('101'),
      transferAccountCodePrefix: literal('58'),
      receivableAccountId: account('l10n_la_account_1211'),
      payableAccountId: account('l10n_la_account_401'),
      accountDefaultPosReceivableAccountId: account('l10n_la_account_1211'),
      incomeAccountId: account('l10n_la_account_707'),
      expenseAccountId: account('l10n_la_account_607'),
      incomeCurrencyExchangeAccountId: account('l10n_la_account_763'),
      expenseCurrencyExchangeAccountId: account('l10n_la_account_663'),
      accountJournalSuspenseAccountId: account('l10n_la_account_518'),
      transferAccountId: account('l10n_la_account_583'),
      defaultCashDifferenceIncomeAccountId: account('l10n_la_account_758'),
      defaultCashDifferenceExpenseAccountId: account('l10n_la_account_658'),
      accountJournalEarlyPayDiscountGainAccountId: account('l10n_la_account_762'),
      accountJournalEarlyPayDiscountLossAccountId: account('l10n_la_account_662'),
      deferredExpenseAccountId: account('l10n_la_account_146'),
      deferredRevenueAccountId: account('l10n_la_account_447'),
      accountStockValuationId: account('l10n_la_account_137'),
      accountProductionWipAccountId: account('l10n_la_account_1331'),
      accountSaleTaxId: tax('l10n_la_tax_sale_vat_10'),
      accountPurchaseTaxId: tax('l10n_la_tax_purchase_vat_10'),
      // The source value is the string 'True'; Odoo's Boolean conversion applies.
      taxExigibility: literal('True'),
    });
  });

  test('pins the journal defaults', () => {
    // _get_la_account_journal, template_la.py:56-65.
    expect(laChartTemplateDefaults().journals).toEqual({
      bank: { defaultAccountId: account('l10n_la_account_1021') },
      cash: {
        name: text({ en_US: 'Cash' }),
        type: literal('cash'),
        defaultAccountId: account('l10n_la_account_1011'),
      },
    });
  });

  test('pins the 23 account defaults of _get_la_account_account', () => {
    // template_la.py:67-93, keyed by the account xmlid.
    const accounts = laChartTemplateDefaults().accounts;
    expect(Object.keys(accounts)).toHaveLength(23);
    expect(accounts.l10n_la_account_137).toEqual({
      accountStockVariationId: account('l10n_la_account_607'),
    });
    expect(accounts.l10n_la_account_222).toEqual({
      assetDepreciationAccountId: account('l10n_la_account_2822'),
      assetExpenseAccountId: account('l10n_la_account_68222'),
    });
    // The expense side is not a typo in Odoo: some pairs differ in the third digit.
    expect(accounts.l10n_la_account_2421).toEqual({
      assetDepreciationAccountId: account('l10n_la_account_28421'),
      assetExpenseAccountId: account('l10n_la_account_68321'),
    });
    expect(accounts.l10n_la_account_258).toEqual({
      assetDepreciationAccountId: account('l10n_la_account_2858'),
      assetExpenseAccountId: account('l10n_la_account_68258'),
    });
  });

  test('every xmlid target is a record of the LA bundle', () => {
    const defaults = laChartTemplateDefaults();
    const accountXmlids = new Set(LA_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(LA_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      LA_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    const values = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
      ...Object.values(defaults.journals).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of values) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });
});

describe('laAccountParentXmlid (_get_account_parent_xmlid)', () => {
  test('maps the bank, cash and transfer prefixes for the LA template', () => {
    // template_la.py:47-54.
    expect(laAccountParentXmlid('101', 'la')).toBe('l10n_la_account_101');
    expect(laAccountParentXmlid('102', 'la')).toBe('l10n_la_account_102');
    expect(laAccountParentXmlid('58', 'la')).toBe('l10n_la_account_58');
  });

  test('other prefixes have no LA mapping', () => {
    expect(laAccountParentXmlid('103', 'la')).toBeNull();
    expect(laAccountParentXmlid('', 'la')).toBeNull();
  });

  test('another template falls back to super, whose base returns None', () => {
    // chart_template.py:889-890.
    expect(laAccountParentXmlid('101', 'vn')).toBeNull();
    expect(laAccountParentXmlid('58', 'us')).toBeNull();
  });

  test('the mapped roots exist in the account bundle', () => {
    const xmlids = new Set(LA_ACCOUNTS.map((row) => row.xmlid));
    for (const prefix of ['101', '102', '58']) {
      const xmlid = laAccountParentXmlid(prefix, 'la');
      expect(xmlid).not.toBeNull();
      expect(xmlids.has(xmlid!)).toBe(true);
    }
  });
});
