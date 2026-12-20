import { describe, expect, test } from 'bun:test';

import {
  CI_CHARTS,
  CiDataError,
  ciChartTemplateDefaults,
  type CiChartBundle,
  type CiTemplateDefaultValue,
} from '@odoo/addon-l10n-ci';

const country = (xmlid: string): CiTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});
const tax = (xmlid: string): CiTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});

const thrown = (run: () => unknown): CiDataError => {
  try {
    run();
  } catch (error) {
    return error as CiDataError;
  }
  throw new Error('expected the mapping to throw');
};

const withoutTax = (code: string, xmlid: string): CiChartBundle[] =>
  CI_CHARTS.map((chart) =>
    chart.code === code
      ? { ...chart, taxes: chart.taxes.filter((row) => row.xmlid !== xmlid) }
      : chart,
  );

describe('ciChartTemplateDefaults (l10n_ci template_ci*.py)', () => {
  test('pins every default of both templates with its xmlid target', () => {
    expect(ciChartTemplateDefaults()).toEqual({
      ci: {
        code: 'ci',
        name: { en_US: 'SYSCOHADA for Companies', fr_FR: 'SYSCOHADA pour Sociétés' },
        parent: 'syscohada',
        codeDigits: '6',
        company: {
          // _get_ci_res_company, template_ci.py:21-23
          accountFiscalCountryId: country('base.ci'),
          accountSaleTaxId: tax('tva_sale_18'),
          accountPurchaseTaxId: tax('tva_purchase_18'),
        },
      },
      ci_syscebnl: {
        code: 'ci_syscebnl',
        name: { en_US: 'SYSCEBNL for Associations', fr_FR: 'SYSCEBNL pour Associations' },
        parent: 'syscebnl',
        codeDigits: '6',
        company: {
          // _get_ci_syscebnl_res_company, template_ci_syscebnl.py:21-23
          accountFiscalCountryId: country('base.ci'),
          accountSaleTaxId: tax('syscebnl_tva_sale_18'),
          accountPurchaseTaxId: tax('syscebnl_tva_purchase_18'),
        },
      },
    });
  });

  test('every xmlid target is a record of its chart', () => {
    const defaults = ciChartTemplateDefaults();
    for (const chart of CI_CHARTS) {
      const template = defaults[chart.code];
      const taxXmlids = new Set(chart.taxes.map((row) => row.xmlid));
      const countryXmlids = new Set(
        chart.taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`),
      );
      for (const value of Object.values(template.company)) {
        if (value.kind !== 'ref') continue;
        if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
        if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
      }
    }
  });

  test('a sale tax target missing from the bundle fails closed', () => {
    const error = thrown(() => ciChartTemplateDefaults(withoutTax('ci', 'tva_sale_18')));
    expect(error).toBeInstanceOf(CiDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('ci.company.accountSaleTaxId');
    expect(error.message).toContain('account.tax tva_sale_18');
  });

  test('a purchase tax target missing from the SYSCEBNL bundle fails closed', () => {
    const error = thrown(() =>
      ciChartTemplateDefaults(withoutTax('ci_syscebnl', 'syscebnl_tva_purchase_18')),
    );
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('ci_syscebnl.company.accountPurchaseTaxId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const noGroups = CI_CHARTS.map((chart) => ({ ...chart, taxGroups: [] }));
    const error = thrown(() => ciChartTemplateDefaults(noGroups));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('ci.company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.ci');
  });

  test('a chart missing from the bundle is a typed unknown_chart', () => {
    const error = thrown(() =>
      ciChartTemplateDefaults(CI_CHARTS.filter((chart) => chart.code !== 'ci')),
    );
    expect(error.code).toBe('unknown_chart');
    expect(error.message).toBe('unknown_chart: ci');
  });
});
