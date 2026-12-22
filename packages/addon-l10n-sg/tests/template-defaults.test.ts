import { describe, expect, test } from 'bun:test';

import {
  SG_ACCOUNTS,
  SG_TAX_GROUPS,
  SG_TAXES,
  SgError,
  sgAccountParentXmlid,
  sgChartTemplateDefaults,
  type SgTemplateDefaultValue,
} from '@odoo/addon-l10n-sg';

const literal = (value: string | boolean): SgTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): SgTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): SgTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): SgTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): SgError => {
  try {
    run();
  } catch (error) {
    return error as SgError;
  }
  throw new Error('expected the mapping to throw');
};

describe('sgChartTemplateDefaults (l10n_sg template_sg.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(sgChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_sg_res_company, template_sg.py:15-41
        angloSaxonAccounting: literal(true),
        accountFiscalCountryId: country('base.sg'),
        bankAccountCodePrefix: literal('2101'),
        cashAccountCodePrefix: literal('2103'),
        transferAccountCodePrefix: literal('2108'),
        accountDefaultPosReceivableAccountId: account('l10n_sg_220200'),
        incomeCurrencyExchangeAccountId: account('l10n_sg_520400'),
        expenseCurrencyExchangeAccountId: account('l10n_sg_660500'),
        accountJournalSuspenseAccountId: account('l10n_sg_210500'),
        transferAccountId: account('l10n_sg_210800'),
        accountJournalEarlyPayDiscountLossAccountId: account('l10n_sg_660900'),
        accountJournalEarlyPayDiscountGainAccountId: account('l10n_sg_521100'),
        defaultCashDifferenceIncomeAccountId: account('l10n_sg_999001'),
        defaultCashDifferenceExpenseAccountId: account('l10n_sg_999002'),
        accountSaleTaxId: tax('sg_sale_tax_sr_9'),
        accountPurchaseTaxId: tax('sg_purchase_tax_tx8_9'),
        expenseAccountId: account('l10n_sg_610500'),
        incomeAccountId: account('l10n_sg_510000'),
        receivableAccountId: account('l10n_sg_220100'),
        payableAccountId: account('l10n_sg_430100'),
        accountStockValuationId: account('l10n_sg_240400'),
      },
      accounts: {
        // _get_sg_account_account, template_sg.py:60-75
        l10n_sg_240400: { accountStockVariationId: account('l10n_sg_611200') },
        l10n_sg_110200: {
          assetDepreciationAccountId: account('l10n_sg_110210'),
          assetExpenseAccountId: account('l10n_sg_700100'),
        },
        l10n_sg_110300: {
          assetDepreciationAccountId: account('l10n_sg_110310'),
          assetExpenseAccountId: account('l10n_sg_700200'),
        },
        l10n_sg_110400: {
          assetDepreciationAccountId: account('l10n_sg_110410'),
          assetExpenseAccountId: account('l10n_sg_700300'),
        },
        l10n_sg_110500: {
          assetDepreciationAccountId: account('l10n_sg_110510'),
          assetExpenseAccountId: account('l10n_sg_700400'),
        },
        l10n_sg_110600: {
          assetDepreciationAccountId: account('l10n_sg_110610'),
          assetExpenseAccountId: account('l10n_sg_700500'),
        },
        l10n_sg_110700: {
          assetDepreciationAccountId: account('l10n_sg_110710'),
          assetExpenseAccountId: account('l10n_sg_700600'),
        },
        l10n_sg_110800: {
          assetDepreciationAccountId: account('l10n_sg_110810'),
          assetExpenseAccountId: account('l10n_sg_700700'),
        },
        l10n_sg_120100: {
          assetDepreciationAccountId: account('l10n_sg_120200'),
          assetExpenseAccountId: account('l10n_sg_700800'),
        },
        l10n_sg_120300: {
          assetDepreciationAccountId: account('l10n_sg_120400'),
          assetExpenseAccountId: account('l10n_sg_700900'),
        },
      },
      journals: {
        // _get_sg_account_journal, template_sg.py:52-58
        bank: { defaultAccountId: account('l10n_sg_210100') },
      },
    });
  });

  test('every xmlid target is a record of the SG bundle', () => {
    const defaults = sgChartTemplateDefaults();
    const accountXmlids = new Set(SG_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(SG_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      SG_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    const rows = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
      ...Object.values(defaults.journals).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of rows) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = SG_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_sg_430100');
    const error = thrown(() => sgChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(SgError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account l10n_sg_430100');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = SG_TAXES.filter((row) => row.xmlid !== 'sg_sale_tax_sr_9');
    const error = thrown(() => sgChartTemplateDefaults(SG_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
  });

  test('_get_account_parent_xmlid maps 2101/2103/2108 to the 210000 parent only', () => {
    expect(sgAccountParentXmlid('2101')).toBe('l10n_sg_210000');
    expect(sgAccountParentXmlid('2103')).toBe('l10n_sg_210000');
    expect(sgAccountParentXmlid('2108')).toBe('l10n_sg_210000');
    expect(sgAccountParentXmlid('1101')).toBeUndefined();
    expect(sgAccountParentXmlid('')).toBeUndefined();
  });
});
