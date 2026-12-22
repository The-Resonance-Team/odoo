import { describe, expect, test } from 'bun:test';

import {
  CF_CHART_CODES,
  CfDataError,
  cfChartBundle,
  cfChartTemplateDefaults,
  type CfTemplateDefaultValue,
} from '@odoo/addon-l10n-cf';
import { SYSCOHADA_ACCOUNTS, SYSCEBNL_ACCOUNTS } from '@odoo/addon-l10n-syscohada';

const account = (xmlid: string): CfTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): CfTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): CfTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): CfDataError => {
  try {
    run();
  } catch (error) {
    return error as CfDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('cfChartTemplateDefaults (template_cf.py, template_cf_syscebnl.py)', () => {
  test('pins the CF overlay of both chart templates', () => {
    expect(CF_CHART_CODES.map((code) => cfChartTemplateDefaults(code).companyOverrides)).toEqual([
      {
        // template_cf.py:21-23
        accountFiscalCountryId: country('base.cf'),
        accountSaleTaxId: tax('tva_sale_19'),
        accountPurchaseTaxId: tax('tva_purchase_19'),
      },
      {
        // template_cf_syscebnl.py:21-23
        accountFiscalCountryId: country('base.cf'),
        accountSaleTaxId: tax('syscebnl_tva_sale_19'),
        accountPurchaseTaxId: tax('syscebnl_tva_purchase_19'),
      },
    ]);
    expect(CF_CHART_CODES.map((code) => cfChartTemplateDefaults(code).codeDigits)).toEqual([
      '6',
      '6',
    ]);
  });

  test('pins the template header and account source', () => {
    const cf = cfChartTemplateDefaults('cf');
    expect(cf.code).toBe('cf');
    // template_cf.py:11, i18n/fr.po:69-70
    expect(cf.name).toEqual({ en_US: 'SYSCOHADA for Companies', fr: 'SYSCOHADA pour Sociétés' });
    // template_cf.py:12-13
    expect(cf.parent).toBe('syscohada');
    // template_cf.py:29-30
    expect(cf.accountSource).toEqual({
      module: 'l10n_syscohada',
      template: 'cf',
      model: 'account.account',
    });
    expect(cf.accounts).toBe(SYSCOHADA_ACCOUNTS);

    const syscebnl = cfChartTemplateDefaults('cf_syscebnl');
    // template_cf_syscebnl.py:11, i18n/fr.po:63-64
    expect(syscebnl.name).toEqual({
      en_US: 'SYSCEBNL for Associations',
      fr: 'SYSCEBNL pour Associations',
    });
    expect(syscebnl.parent).toBe('syscebnl');
    expect(syscebnl.accounts).toBe(SYSCEBNL_ACCOUNTS);
  });

  test('the company mapping is the parent chart values updated with the overrides', () => {
    const cf = cfChartTemplateDefaults('cf');
    // Parent values survive (l10n_syscohada template_syscohada.py:16-32).
    expect(cf.company.bankAccountCodePrefix).toEqual({ kind: 'literal', value: '521' });
    expect(cf.company.receivableAccountId).toEqual(account('pcg_4111'));
    // The three CF overrides win.
    expect(cf.company.accountFiscalCountryId).toEqual(country('base.cf'));
    expect(cf.company.accountSaleTaxId).toEqual(tax('tva_sale_19'));
    expect(cf.company.accountPurchaseTaxId).toEqual(tax('tva_purchase_19'));

    const syscebnl = cfChartTemplateDefaults('cf_syscebnl');
    // The SYSCEBNL parent also sets the cash-difference accounts.
    expect(syscebnl.company.defaultCashDifferenceExpenseAccountId).toEqual(account('syscebnl_658'));
    expect(syscebnl.company.accountSaleTaxId).toEqual(tax('syscebnl_tva_sale_19'));
    // Python dict.update appends new keys after the parent ones.
    expect(Object.keys(syscebnl.company).slice(-3)).toEqual([
      'accountFiscalCountryId',
      'accountSaleTaxId',
      'accountPurchaseTaxId',
    ]);
  });

  test('every reference resolves against the parent accounts and own taxes', () => {
    for (const code of CF_CHART_CODES) {
      const template = cfChartTemplateDefaults(code);
      const accounts = new Set(template.accounts.map((row) => row.xmlid));
      const taxes = new Set(cfChartBundle(code).taxes.map((row) => row.xmlid));
      for (const value of Object.values(template.company)) {
        if (value.kind !== 'ref') continue;
        if (value.model === 'account.account') expect(accounts.has(value.xmlid)).toBe(true);
        if (value.model === 'account.tax') expect(taxes.has(value.xmlid)).toBe(true);
        if (value.model === 'res.country') expect(value.xmlid).toBe('base.cf');
      }
    }
  });

  test('a tax target missing from the chart fails closed', () => {
    const chart = cfChartBundle('cf');
    const withoutSaleTax = {
      ...chart,
      taxes: chart.taxes.filter((row) => row.xmlid !== 'tva_sale_19'),
    };
    const error = thrown(() => cfChartTemplateDefaults('cf', { bundle: withoutSaleTax }));
    expect(error).toBeInstanceOf(CfDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('cf.company.accountSaleTaxId');
    expect(error.message).toContain('account.tax tva_sale_19');
  });

  test('an unknown chart fails closed', () => {
    const error = thrown(() => cfChartTemplateDefaults('missing' as unknown as 'cf'));
    expect(error.code).toBe('unknown_chart');
  });
});
