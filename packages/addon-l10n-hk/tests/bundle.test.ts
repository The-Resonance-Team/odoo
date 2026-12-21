import { describe, expect, test } from 'bun:test';

import {
  HK_ACCOUNTS,
  HK_COUNTS,
  HK_DEPRECIATION_MODELS,
  HK_PROVENANCE,
  HK_TAGS,
} from '@odoo/addon-l10n-hk';

describe('HK chart bundle (odoo-old/addons/l10n_hk data)', () => {
  test('counts match the pinned CSV sources', () => {
    expect(HK_COUNTS).toEqual({
      accounts: 217,
      parentAccounts: 58,
      activeAccounts: 177,
      accountsWithDepreciationModel: 14,
      tags: 3,
      depreciationModels: 7,
    });
    expect(HK_ACCOUNTS).toHaveLength(217);
    expect(HK_TAGS).toHaveLength(3);
    expect(HK_DEPRECIATION_MODELS).toHaveLength(7);
  });

  test('provenance names the pinned source', () => {
    expect(HK_PROVENANCE).toEqual({
      source: 'odoo-old/addons/l10n_hk',
      commit: '67611077d3ee',
      files: [
        'data/template/account.account-hk.csv',
        'data/account.account.tag.csv',
        'data/template/account.depreciation.model-hk.csv',
      ],
    });
  });

  test('every parent, tag and depreciation model reference resolves', () => {
    const accountXmlids = new Set(HK_ACCOUNTS.map((row) => row.xmlid));
    const tagXmlids = new Set(HK_TAGS.map((row) => row.xmlid));
    const depreciationXmlids = new Set(HK_DEPRECIATION_MODELS.map((row) => row.xmlid));
    for (const row of HK_ACCOUNTS) {
      if (row.parentXmlid) expect(accountXmlids.has(row.parentXmlid)).toBe(true);
      if (row.depreciationModelXmlid) {
        expect(depreciationXmlids.has(row.depreciationModelXmlid)).toBe(true);
      }
      for (const tag of row.tagXmlids) {
        if (tag.startsWith('l10n_hk.')) expect(tagXmlids.has(tag)).toBe(true);
      }
    }
  });

  test('account codes are unique six-digit strings', () => {
    const codes = HK_ACCOUNTS.map((row) => row.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) expect(code).toMatch(/^\d{6}$/);
  });

  test('transcribes representative account rows', () => {
    expect(HK_ACCOUNTS.find((row) => row.xmlid === 'l10n_hk_110000')).toEqual({
      xmlid: 'l10n_hk_110000',
      code: '110000',
      name: { en_US: 'Cash and cash equivalents', zh_HK: '現金及現金等價物' },
      description: {
        en_US: 'Parent account for all cash equivalents',
        zh_HK: '所有現金等價物的母賬戶',
      },
      tagXmlids: [],
      accountType: 'asset_cash',
      reconcile: false,
      nonTrade: false,
      active: false,
      parentXmlid: null,
      depreciationModelXmlid: null,
    });
    expect(HK_ACCOUNTS.find((row) => row.xmlid === 'l10n_hk_120100')).toEqual({
      xmlid: 'l10n_hk_120100',
      code: '120100',
      name: { en_US: 'Account Receivable', zh_HK: '應收款項' },
      description: { en_US: 'Trade receivables from customers', zh_HK: '客戶未付的貿易應收款項' },
      tagXmlids: ['account.account_tag_operating'],
      accountType: 'asset_receivable',
      reconcile: true,
      nonTrade: false,
      active: true,
      parentXmlid: 'l10n_hk_120000',
      depreciationModelXmlid: null,
    });
    expect(HK_ACCOUNTS.find((row) => row.xmlid === 'l10n_hk_150100')).toMatchObject({
      accountType: 'asset_fixed',
      depreciationModelXmlid: 'asset_50_year_linear',
    });
    expect(HK_ACCOUNTS.find((row) => row.xmlid === 'l10n_hk_530000')).toMatchObject({
      tagXmlids: ['l10n_hk.account_tag_finance_costs'],
      accountType: 'expense',
    });
    expect(HK_ACCOUNTS.find((row) => row.xmlid === 'l10n_hk_999999')).toMatchObject({
      code: '999999',
      accountType: 'equity_unaffected',
      active: true,
    });
  });

  test('tags are the three base.hk account tags', () => {
    expect(HK_TAGS).toEqual([
      {
        xmlid: 'l10n_hk.account_tag_income_tax_expense',
        name: { en_US: 'Income Tax Expense' },
        applicability: 'accounts',
        countryCode: 'HK',
      },
      {
        xmlid: 'l10n_hk.account_tag_finance_costs',
        name: { en_US: 'Finance Costs' },
        applicability: 'accounts',
        countryCode: 'HK',
      },
      {
        xmlid: 'l10n_hk.account_tag_other_comprehensive_income',
        name: { en_US: 'Other Comprehensive Income' },
        applicability: 'accounts',
        countryCode: 'HK',
      },
    ]);
  });

  test('depreciation models are the seven HK asset methods', () => {
    expect(HK_DEPRECIATION_MODELS).toEqual([
      {
        xmlid: 'asset_no_depreciation',
        method: 'no_depreciation',
        methodNumber: 0,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_3_year_linear',
        method: 'linear',
        methodNumber: 3,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_4_year_linear',
        method: 'linear',
        methodNumber: 4,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_5_year_linear',
        method: 'linear',
        methodNumber: 5,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_10_year_linear',
        method: 'linear',
        methodNumber: 10,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_25_year_linear',
        method: 'linear',
        methodNumber: 25,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_50_year_linear',
        method: 'linear',
        methodNumber: 50,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
    ]);
  });
});
