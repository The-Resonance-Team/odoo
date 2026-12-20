import { describe, expect, test } from 'bun:test';

import {
  BjDataError,
  bjChart,
  bjChartTemplateDefaults,
  type BjChartBundle,
  type BjTemplateDefaultValue,
} from '@odoo/addon-l10n-bj';

const tax = (xmlid: string): BjTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): BjTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): BjDataError => {
  try {
    run();
  } catch (error) {
    return error as BjDataError;
  }
  throw new Error('expected the mapping to throw');
};

const replaceTax = (chart: BjChartBundle, xmlid: string): BjChartBundle => ({
  ...chart,
  taxes: chart.taxes.filter((row) => row.xmlid !== xmlid),
});

describe('bjChartTemplateDefaults (template_bj.py / template_bj_syscebnl.py)', () => {
  test('pins both template default sets', () => {
    expect(bjChartTemplateDefaults()).toEqual({
      bj: {
        // _get_bj_template_data, template_bj.py:8-14
        code: 'bj',
        name: { en_US: 'SYSCOHADA for Companies', fr_FR: 'SYSCOHADA pour Sociétés' },
        parent: 'syscohada',
        codeDigits: '6',
        // _get_bj_res_company, template_bj.py:16-26
        company: {
          accountFiscalCountryId: country('base.bj'),
          accountSaleTaxId: tax('tva_sale_18'),
          accountPurchaseTaxId: tax('tva_purchase_18'),
        },
      },
      bj_syscebnl: {
        // _get_bj_syscebnl_template_data, template_bj_syscebnl.py:8-14
        code: 'bj_syscebnl',
        name: { en_US: 'SYSCEBNL for Associations', fr_FR: 'SYSCEBNL pour Associations' },
        parent: 'syscebnl',
        codeDigits: '6',
        // _get_bj_syscebnl_res_company, template_bj_syscebnl.py:16-26
        company: {
          accountFiscalCountryId: country('base.bj'),
          accountSaleTaxId: tax('syscebnl_tva_sale_18'),
          accountPurchaseTaxId: tax('syscebnl_tva_purchase_18'),
        },
      },
    });
  });

  test('every reference resolves inside its own chart', () => {
    const defaults = bjChartTemplateDefaults();
    for (const template of Object.values(defaults)) {
      const chart = bjChart(template.code);
      const taxIds = new Set(chart.taxes.map((row) => row.xmlid));
      const countries = new Set(
        chart.taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`),
      );
      for (const value of Object.values(template.company)) {
        if (value.kind !== 'ref') continue;
        if (value.model === 'account.tax') expect(taxIds.has(value.xmlid)).toBe(true);
        if (value.model === 'res.country') expect(countries.has(value.xmlid)).toBe(true);
      }
    }
  });

  test('a tax target missing from the chart fails closed', () => {
    const error = thrown(() =>
      bjChartTemplateDefaults([replaceTax(bjChart('bj'), 'tva_sale_18'), bjChart('bj_syscebnl')]),
    );
    expect(error).toBeInstanceOf(BjDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('bj.company.accountSaleTaxId');
    expect(error.message).toContain('account.tax tva_sale_18');
  });

  test('a country the chart does not evidence fails closed', () => {
    const chart = bjChart('bj');
    const error = thrown(() =>
      bjChartTemplateDefaults([{ ...chart, taxGroups: [] }, bjChart('bj_syscebnl')]),
    );
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('bj.company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.bj');
  });

  test('a missing chart fails closed', () => {
    const error = thrown(() => bjChartTemplateDefaults([bjChart('bj')]));
    expect(error.code).toBe('unknown_chart');
    expect(error.message).toBe('unknown_chart: bj_syscebnl');
  });
});
