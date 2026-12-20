import { describe, expect, test } from 'bun:test';

import {
  CD_CHARTS,
  CdDataError,
  cdChartTemplate,
  type CdChartBundle,
  type CdChartCode,
  type CdTemplateDefaultValue,
} from '@odoo/addon-l10n-cd';

const ref = (
  model: 'res.country' | 'account.tax' | 'account.account',
  xmlid: string,
): CdTemplateDefaultValue => ({ kind: 'ref', model, xmlid });

const thrown = (run: () => unknown): CdDataError => {
  try {
    run();
  } catch (error) {
    return error as CdDataError;
  }
  throw new Error('expected the mapping to throw');
};

const chartsWithout = (
  code: CdChartCode,
  taxXmlid: string,
): Record<CdChartCode, CdChartBundle> => ({
  ...CD_CHARTS,
  [code]: {
    ...CD_CHARTS[code],
    taxes: CD_CHARTS[code].taxes.filter((tax) => tax.xmlid !== taxXmlid),
  },
});

describe('cdChartTemplate (l10n_cd template_cd.py)', () => {
  test('pins the SYSCOHADA template and its company defaults', () => {
    expect(cdChartTemplate('cd')).toEqual({
      code: 'cd',
      name: { en_US: 'SYSCOHADA for Companies', fr: 'SYSCOHADA pour Sociétés' },
      parent: 'syscohada',
      codeDigits: '6',
      accountTemplateSource: 'l10n_syscohada',
      company: {
        // template_cd.py:21-24, on top of _get_syscohada_res_company.
        accountFiscalCountryId: ref('res.country', 'base.cd'),
        accountSaleTaxId: ref('account.tax', 'tva_sale_16'),
        accountPurchaseTaxId: ref('account.tax', 'tva_purchase_good_16'),
        accountStockValuationId: ref('account.account', 'pcg_382'),
      },
      accounts: {
        // template_cd.py:32-35, overriding the parsed l10n_syscohada account.
        pcg_382: {
          accountStockExpenseId: ref('account.account', 'pcg_6021'),
          accountStockVariationId: ref('account.account', 'pcg_6032'),
        },
      },
    });
  });

  test('pins the SYSCEBNL template and its company defaults', () => {
    expect(cdChartTemplate('cd_syscebnl')).toEqual({
      code: 'cd_syscebnl',
      name: { en_US: 'SYSCEBNL for Associations', fr: 'SYSCEBNL pour Associations' },
      parent: 'syscebnl',
      codeDigits: '6',
      accountTemplateSource: 'l10n_syscohada',
      company: {
        // template_cd_syscebnl.py:21-23, on top of _get_syscebnl_res_company.
        accountFiscalCountryId: ref('res.country', 'base.cd'),
        accountSaleTaxId: ref('account.tax', 'syscebnl_tva_sale_16'),
        accountPurchaseTaxId: ref('account.tax', 'syscebnl_tva_purchase_good_16'),
      },
      accounts: {},
    });
  });

  test('every tax target is a tax of its own chart', () => {
    for (const code of ['cd', 'cd_syscebnl'] as const) {
      const taxXmlids = new Set(CD_CHARTS[code].taxes.map((tax) => tax.xmlid));
      const template = cdChartTemplate(code);
      const values = [
        ...Object.values(template.company),
        ...Object.values(template.accounts).flatMap((fields) => Object.values(fields)),
      ];
      for (const value of values) {
        if (value.kind === 'ref' && value.model === 'account.tax') {
          expect(taxXmlids.has(value.xmlid)).toBe(true);
        }
      }
    }
  });

  test('an unknown template code fails closed', () => {
    const error = thrown(() => cdChartTemplate('vn'));
    expect(error).toBeInstanceOf(CdDataError);
    expect(error.code).toBe('unknown_chart_template');
  });

  test('a tax target missing from the chart fails closed', () => {
    const error = thrown(() => cdChartTemplate('cd', chartsWithout('cd', 'tva_sale_16')));
    expect(error).toBeInstanceOf(CdDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax tva_sale_16');
  });

  test('a SYSCEBNL tax target is checked against the SYSCEBNL chart', () => {
    const error = thrown(() =>
      cdChartTemplate('cd_syscebnl', chartsWithout('cd_syscebnl', 'syscebnl_tva_purchase_good_16')),
    );
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountPurchaseTaxId');
  });
});
