import { describe, expect, test } from 'bun:test';

import {
  BfDataError,
  bfChart,
  bfChartTemplateDefaults,
  type BfChartBundle,
  type BfTemplateDefaultValue,
} from '@odoo/addon-l10n-bf';

const tax = (xmlid: string): BfTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): BfTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): BfDataError => {
  try {
    run();
  } catch (error) {
    return error as BfDataError;
  }
  throw new Error('expected the mapping to throw');
};

const replaceTax = (chart: BfChartBundle, xmlid: string): BfChartBundle => ({
  ...chart,
  taxes: chart.taxes.filter((row) => row.xmlid !== xmlid),
});

describe('bfChartTemplateDefaults (template_bf.py / template_bf_syscebnl.py)', () => {
  test('pins both template default sets', () => {
    expect(bfChartTemplateDefaults()).toEqual({
      bf: {
        // _get_bf_template_data, template_bf.py:8-14
        code: 'bf',
        name: { en_US: 'SYSCOHADA for Companies', fr_FR: 'SYSCOHADA pour Sociétés' },
        parent: 'syscohada',
        codeDigits: '6',
        // _get_bf_res_company, template_bf.py:16-26
        company: {
          accountFiscalCountryId: country('base.bf'),
          accountSaleTaxId: tax('tva_sale_18'),
          accountPurchaseTaxId: tax('tva_purchase_18'),
        },
      },
      bf_syscebnl: {
        // _get_bf_syscebnl_template_data, template_bf_syscebnl.py:8-14
        code: 'bf_syscebnl',
        name: { en_US: 'SYSCEBNL for Associations', fr_FR: 'SYSCEBNL pour Associations' },
        parent: 'syscebnl',
        codeDigits: '6',
        // _get_bf_syscebnl_res_company, template_bf_syscebnl.py:16-26
        company: {
          accountFiscalCountryId: country('base.bf'),
          accountSaleTaxId: tax('syscebnl_tva_sale_18'),
          accountPurchaseTaxId: tax('syscebnl_tva_purchase_18'),
        },
      },
    });
  });

  test('every reference resolves inside its own chart', () => {
    const defaults = bfChartTemplateDefaults();
    for (const template of Object.values(defaults)) {
      const chart = bfChart(template.code);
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
      bfChartTemplateDefaults([replaceTax(bfChart('bf'), 'tva_sale_18'), bfChart('bf_syscebnl')]),
    );
    expect(error).toBeInstanceOf(BfDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('bf.company.accountSaleTaxId');
    expect(error.message).toContain('account.tax tva_sale_18');
  });

  test('a country the chart does not evidence fails closed', () => {
    const chart = bfChart('bf');
    const error = thrown(() =>
      bfChartTemplateDefaults([{ ...chart, taxGroups: [] }, bfChart('bf_syscebnl')]),
    );
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('bf.company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.bf');
  });

  test('a missing chart fails closed', () => {
    const error = thrown(() => bfChartTemplateDefaults([bfChart('bf')]));
    expect(error.code).toBe('unknown_chart');
    expect(error.message).toBe('unknown_chart: bf_syscebnl');
  });
});
