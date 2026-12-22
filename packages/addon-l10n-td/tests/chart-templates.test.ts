import { describe, expect, test } from 'bun:test';

import {
  TD_SYSCEBNL_TAXES,
  TD_TAXES,
  TdDataError,
  tdChartTemplateDefaults,
  tdSyscebnlChartTemplateDefaults,
  type TdChartTemplateDefaults,
} from '@odoo/addon-l10n-td';

const thrown = (run: () => unknown): TdDataError => {
  try {
    run();
  } catch (error) {
    return error as TdDataError;
  }
  throw new Error('expected the mapping to throw');
};

const taxRefs = (defaults: TdChartTemplateDefaults): readonly string[] => [
  defaults.company.accountSaleTaxId,
  defaults.company.accountPurchaseTaxId,
];

describe('Chad chart template defaults (template_td.py:8-26)', () => {
  test('pins the company chart template data', () => {
    expect(tdChartTemplateDefaults()).toEqual({
      template: 'td',
      name: { en_US: 'SYSCOHADA for Companies' },
      parent: 'syscohada',
      codeDigits: '6',
      company: {
        accountFiscalCountryId: 'base.td',
        accountSaleTaxId: 'tva_sale_18',
        accountPurchaseTaxId: 'tva_purchase_18',
      },
    });
  });

  test('pins the association chart template data (template_td_syscebnl.py:8-26)', () => {
    expect(tdSyscebnlChartTemplateDefaults()).toEqual({
      template: 'td_syscebnl',
      name: { en_US: 'SYSCEBNL for Associations' },
      parent: 'syscebnl',
      codeDigits: '6',
      company: {
        accountFiscalCountryId: 'base.td',
        accountSaleTaxId: 'syscebnl_tva_sale_18',
        accountPurchaseTaxId: 'syscebnl_tva_purchase_18',
      },
    });
  });

  test('every tax default is a tax of its own bundle', () => {
    const td = new Set(TD_TAXES.map((row) => row.xmlid));
    const syscebnl = new Set(TD_SYSCEBNL_TAXES.map((row) => row.xmlid));
    for (const xmlid of taxRefs(tdChartTemplateDefaults())) expect(td.has(xmlid)).toBe(true);
    for (const xmlid of taxRefs(tdSyscebnlChartTemplateDefaults())) {
      expect(syscebnl.has(xmlid)).toBe(true);
    }
  });

  test('a missing sale tax fails closed', () => {
    const withoutSale18 = TD_TAXES.filter((row) => row.xmlid !== 'tva_sale_18');
    const error = thrown(() => tdChartTemplateDefaults(withoutSale18));
    expect(error).toBeInstanceOf(TdDataError);
    expect(error.code).toBe('unknown_template_tax');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax tva_sale_18');
  });

  test('a missing purchase tax fails closed', () => {
    const withoutPurchase18 = TD_SYSCEBNL_TAXES.filter(
      (row) => row.xmlid !== 'syscebnl_tva_purchase_18',
    );
    const error = thrown(() => tdSyscebnlChartTemplateDefaults(withoutPurchase18));
    expect(error.code).toBe('unknown_template_tax');
    expect(error.message).toContain('company.accountPurchaseTaxId');
    expect(error.message).toContain('account.tax syscebnl_tva_purchase_18');
  });
});
