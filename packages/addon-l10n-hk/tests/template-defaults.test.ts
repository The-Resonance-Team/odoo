import { describe, expect, test } from 'bun:test';

import {
  HK_ACCOUNTS,
  HK_ACCOUNT_PARENT_XMLIDS,
  HK_TAGS,
  HkPortError,
  hkAccountParentXmlid,
  hkChartTemplateDefaults,
  type HkTemplateDefaultValue,
} from '@odoo/addon-l10n-hk';

const literal = (value: string | boolean): HkTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): HkTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const country = (xmlid: string): HkTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): HkPortError => {
  try {
    run();
  } catch (error) {
    return error as HkPortError;
  }
  throw new Error('expected the mapping to throw');
};

describe('hkChartTemplateDefaults (l10n_hk template_hk.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(hkChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_hk_res_company, template_hk.py:15-41
        angloSaxonAccounting: literal(true),
        receivableAccountId: account('l10n_hk_120100'),
        payableAccountId: account('l10n_hk_220100'),
        accountFiscalCountryId: country('base.hk'),
        bankAccountCodePrefix: literal('11010'),
        cashAccountCodePrefix: literal('11020'),
        transferAccountCodePrefix: literal('11070'),
        accountDefaultPosReceivableAccountId: account('l10n_hk_120200'),
        incomeCurrencyExchangeAccountId: account('l10n_hk_420300'),
        expenseCurrencyExchangeAccountId: account('l10n_hk_529400'),
        accountJournalSuspenseAccountId: account('l10n_hk_110400'),
        accountJournalEarlyPayDiscountLossAccountId: account('l10n_hk_529500'),
        accountJournalEarlyPayDiscountGainAccountId: account('l10n_hk_420400'),
        incomeAccountId: account('l10n_hk_410100'),
        expenseAccountId: account('l10n_hk_510100'),
        transferAccountId: account('l10n_hk_110700'),
        accountStockValuationId: account('l10n_hk_130100'),
        defaultCashDifferenceExpenseAccountId: account('l10n_hk_999002'),
        defaultCashDifferenceIncomeAccountId: account('l10n_hk_999001'),
        deferredExpenseAccountId: account('l10n_hk_125300'),
        deferredRevenueAccountId: account('l10n_hk_210200'),
      },
      accounts: {
        // _get_hk_account_account, template_hk.py:60-79
        l10n_hk_130100: { accountStockVariationId: account('l10n_hk_511000') },
        l10n_hk_150100: {
          assetDepreciationAccountId: account('l10n_hk_150110'),
          assetExpenseAccountId: account('l10n_hk_650100'),
        },
        l10n_hk_150200: {
          assetDepreciationAccountId: account('l10n_hk_150210'),
          assetExpenseAccountId: account('l10n_hk_650200'),
        },
        l10n_hk_150300: {
          assetDepreciationAccountId: account('l10n_hk_150310'),
          assetExpenseAccountId: account('l10n_hk_650300'),
        },
        l10n_hk_150400: {
          assetDepreciationAccountId: account('l10n_hk_150410'),
          assetExpenseAccountId: account('l10n_hk_650400'),
        },
        l10n_hk_150500: {
          assetDepreciationAccountId: account('l10n_hk_150510'),
          assetExpenseAccountId: account('l10n_hk_650500'),
        },
        l10n_hk_150600: {
          assetDepreciationAccountId: account('l10n_hk_150610'),
          assetExpenseAccountId: account('l10n_hk_650600'),
        },
        l10n_hk_155100: {
          assetDepreciationAccountId: account('l10n_hk_155110'),
          assetExpenseAccountId: account('l10n_hk_650700'),
        },
        l10n_hk_155200: {
          assetDepreciationAccountId: account('l10n_hk_155210'),
          assetExpenseAccountId: account('l10n_hk_650800'),
        },
        l10n_hk_155300: {
          assetDepreciationAccountId: account('l10n_hk_155310'),
          assetExpenseAccountId: account('l10n_hk_650900'),
        },
        l10n_hk_160100: {
          assetDepreciationAccountId: account('l10n_hk_160110'),
          assetExpenseAccountId: account('l10n_hk_651000'),
        },
        l10n_hk_160200: {
          assetDepreciationAccountId: account('l10n_hk_160210'),
          assetExpenseAccountId: account('l10n_hk_651100'),
        },
        l10n_hk_160300: {
          assetDepreciationAccountId: account('l10n_hk_160310'),
          assetExpenseAccountId: account('l10n_hk_651200'),
        },
        l10n_hk_160400: {
          assetDepreciationAccountId: account('l10n_hk_160410'),
          assetExpenseAccountId: account('l10n_hk_651300'),
        },
      },
      journals: {
        // _get_hk_account_journal, template_hk.py:52-58
        bank: { defaultAccountId: account('l10n_hk_110100') },
      },
    });
  });

  test('every xmlid target is a record of the HK bundle', () => {
    const defaults = hkChartTemplateDefaults();
    const accountXmlids = new Set(HK_ACCOUNTS.map((row) => row.xmlid));
    const countryXmlids = new Set(HK_TAGS.map((row) => `base.${row.countryCode.toLowerCase()}`));
    const rows = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
      ...Object.values(defaults.journals).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of rows) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = HK_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_hk_220100');
    const error = thrown(() => hkChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(HkPortError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account l10n_hk_220100');
  });

  test('a journal account target missing from the bundle fails closed', () => {
    const withoutBank = HK_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_hk_110100');
    const error = thrown(() => hkChartTemplateDefaults(withoutBank));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('journal.bank.defaultAccountId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => hkChartTemplateDefaults(HK_ACCOUNTS, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.hk');
  });
});

describe('hkAccountParentXmlid (_get_account_parent_xmlid, template_hk.py:43-50)', () => {
  test('maps the HK bank, cash and transfer prefixes to the cash parent', () => {
    expect(HK_ACCOUNT_PARENT_XMLIDS).toEqual({
      '11010': 'l10n_hk_110000',
      '11020': 'l10n_hk_110000',
      '11070': 'l10n_hk_110000',
    });
    for (const prefix of ['11010', '11020', '11070']) {
      expect(hkAccountParentXmlid(prefix, 'hk')).toBe('l10n_hk_110000');
    }
  });

  test('other prefixes and templates fall back to the base method', () => {
    expect(hkAccountParentXmlid('11030', 'hk')).toBeUndefined();
    expect(hkAccountParentXmlid('11010', 'vn')).toBeUndefined();
  });
});
