import { describe, expect, test } from 'bun:test';

import {
  MY_ACCOUNTS,
  MY_TAXES,
  MyDataError,
  myAccountParentXmlid,
  myChartTemplateDefaults,
} from '@odoo/addon-l10n-my';

// Expected values transcribed from l10n_my/models/template_my.py:9-80.
describe('myChartTemplateDefaults (template_my.py)', () => {
  const defaults = myChartTemplateDefaults();

  test('code_digits is 6 (template_my.py:10-13)', () => {
    expect(defaults.codeDigits).toBe('6');
  });

  test('the company mapping has every _get_my_res_company default (16-44)', () => {
    expect(Object.keys(defaults.company)).toHaveLength(23);
    expect(defaults.company['angloSaxonAccounting']).toEqual({ kind: 'literal', value: true });
    expect(defaults.company['accountFiscalCountryId']).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.my',
    });
    expect(defaults.company['bankAccountCodePrefix']).toEqual({ kind: 'literal', value: '21010' });
    expect(defaults.company['cashAccountCodePrefix']).toEqual({ kind: 'literal', value: '21020' });
    expect(defaults.company['transferAccountCodePrefix']).toEqual({
      kind: 'literal',
      value: '21070',
    });
    expect(defaults.company['accountSaleTaxId']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'l10n_my_tax_sale_10',
    });
    expect(defaults.company['taxCalculationRoundingMethod']).toEqual({
      kind: 'literal',
      value: 'round_per_line',
    });
    expect(defaults.company['deferredExpenseAccountId']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'l10n_my_230600',
    });
    expect(defaults.company['deferredRevenueAccountId']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'l10n_my_410400',
    });
  });

  test('the bank journal default is account 210100 (46-51)', () => {
    expect(defaults.journals).toEqual({
      bank: {
        defaultAccountId: { kind: 'ref', model: 'account.account', xmlid: 'l10n_my_210100' },
      },
    });
  });

  test('the account mapping has one entry per _get_my_account_account key (63-80)', () => {
    expect(Object.keys(defaults.accounts)).toHaveLength(15);
    expect(defaults.accounts['l10n_my_260400']).toEqual({
      accountStockVariationId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'l10n_my_611100',
      },
    });
    expect(defaults.accounts['l10n_my_110100']).toEqual({
      assetDepreciationAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'l10n_my_110110',
      },
      assetExpenseAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'l10n_my_700100',
      },
    });
    expect(defaults.accounts['l10n_my_120400']).toEqual({
      assetDepreciationAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'l10n_my_120410',
      },
      assetExpenseAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'l10n_my_701400',
      },
    });
  });

  test('a bundle missing an account target fails closed', () => {
    try {
      myChartTemplateDefaults([]);
      throw new Error('expected a throw');
    } catch (error) {
      expect(error).toBeInstanceOf(MyDataError);
      expect((error as MyDataError).code).toBe('unknown_template_default_target');
      expect((error as MyDataError).message).toContain('l10n_my_220300');
    }
  });

  test('a bundle missing the country target fails closed', () => {
    try {
      myChartTemplateDefaults(MY_ACCOUNTS, MY_TAXES, []);
      throw new Error('expected a throw');
    } catch (error) {
      expect(error).toBeInstanceOf(MyDataError);
      expect((error as MyDataError).code).toBe('unknown_template_default_target');
      expect((error as MyDataError).message).toContain('base.my');
    }
  });
});

describe('myAccountParentXmlid (template_my.py:53-60)', () => {
  test('the three MY journal prefixes point at the cash parent', () => {
    for (const prefix of ['21010', '21020', '21070']) {
      expect(myAccountParentXmlid(prefix, 'my')).toEqual({
        kind: 'parent',
        xmlid: 'l10n_my_210000',
      });
    }
  });

  test('another prefix of the MY template has no parent', () => {
    expect(myAccountParentXmlid('99999', 'my')).toEqual({ kind: 'none' });
  });

  test('another template defers to the base method', () => {
    expect(myAccountParentXmlid('21010', 'vn')).toEqual({ kind: 'super' });
  });
});
