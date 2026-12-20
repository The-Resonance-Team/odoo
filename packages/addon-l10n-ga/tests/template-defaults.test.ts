import { describe, expect, test } from 'bun:test';

import {
  GA_CHART_TEMPLATES,
  gaChartTemplateDefaults,
  gaTax,
  type GaChartName,
} from '@odoo/addon-l10n-ga';

const CHARTS: readonly GaChartName[] = ['ga', 'ga_syscebnl'];

describe('Gabon chart template defaults (template_ga.py:8-26, template_ga_syscebnl.py:8-26)', () => {
  test('ga template data: SYSCOHADA for Companies, parent syscohada, 6 code digits', () => {
    expect(gaChartTemplateDefaults('ga').template).toEqual({
      name: 'SYSCOHADA for Companies',
      parent: 'syscohada',
      codeDigits: 6,
    });
  });

  test('ga company values: fiscal country GA, default 19% sale and purchase taxes', () => {
    expect(gaChartTemplateDefaults('ga').company).toEqual({
      accountFiscalCountryCode: 'GA',
      accountSaleTaxXmlid: 'tva_sale_19',
      accountPurchaseTaxXmlid: 'tva_purchase_19',
    });
  });

  test('ga_syscebnl template data: SYSCEBNL for Associations, parent syscebnl, 6 code digits', () => {
    expect(gaChartTemplateDefaults('ga_syscebnl').template).toEqual({
      name: 'SYSCEBNL for Associations',
      parent: 'syscebnl',
      codeDigits: 6,
    });
  });

  test('ga_syscebnl company values: fiscal country GA, default syscebnl 19% taxes', () => {
    expect(gaChartTemplateDefaults('ga_syscebnl').company).toEqual({
      accountFiscalCountryCode: 'GA',
      accountSaleTaxXmlid: 'syscebnl_tva_sale_19',
      accountPurchaseTaxXmlid: 'syscebnl_tva_purchase_19',
    });
  });

  test('exactly the two l10n_ga templates are declared', () => {
    expect(Object.keys(GA_CHART_TEMPLATES).sort()).toEqual(['ga', 'ga_syscebnl']);
  });

  test('each default sale/purchase tax exists in its own chart bundle', () => {
    for (const chart of CHARTS) {
      const company = gaChartTemplateDefaults(chart).company;
      const sale = gaTax(chart, company.accountSaleTaxXmlid);
      const purchase = gaTax(chart, company.accountPurchaseTaxXmlid);
      expect(sale).toBeDefined();
      expect(purchase).toBeDefined();
      expect(sale?.typeTaxUse).toBe('sale');
      expect(purchase?.typeTaxUse).toBe('purchase');
    }
  });

  test('the fiscal country is GA in both charts', () => {
    for (const chart of CHARTS) {
      expect(gaChartTemplateDefaults(chart).company.accountFiscalCountryCode).toBe('GA');
    }
  });
});
