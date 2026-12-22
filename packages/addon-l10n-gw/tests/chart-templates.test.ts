import { describe, expect, test } from 'bun:test';

import {
  GW_CHART,
  GW_SYSCEBNL_CHART,
  GW_TEMPLATE_IDS,
  GwBundleError,
  gwChartTemplate,
} from '@odoo/addon-l10n-gw';

const thrown = (run: () => unknown): GwBundleError => {
  try {
    run();
  } catch (error) {
    return error as GwBundleError;
  }
  throw new Error('expected the template to throw');
};

describe('gwChartTemplate (l10n_gw template_gw.py / template_gw_syscebnl.py)', () => {
  test('pins both templates with their parent chart, code digits and company defaults', () => {
    expect(GW_TEMPLATE_IDS).toEqual(['gw', 'gw_syscebnl']);
    expect(gwChartTemplate('gw')).toEqual({
      templateId: 'gw',
      // template_gw.py:8-14
      name: { en_US: 'SYSCOHADA for Companies' },
      parent: 'syscohada',
      codeDigits: '6',
      // template_gw.py:16-26, on top of _get_syscohada_res_company
      company: {
        accountFiscalCountryId: 'base.gw',
        accountSaleTaxId: 'tva_sale_5',
        accountPurchaseTaxId: 'tva_purchase_5',
      },
    });
    expect(gwChartTemplate('gw_syscebnl')).toEqual({
      templateId: 'gw_syscebnl',
      // template_gw_syscebnl.py:8-14
      name: { en_US: 'SYSCEBNL for Associations' },
      parent: 'syscebnl',
      codeDigits: '6',
      // template_gw_syscebnl.py:16-26, on top of _get_syscebnl_res_company
      company: {
        accountFiscalCountryId: 'base.gw',
        accountSaleTaxId: 'syscebnl_tva_sale_5',
        accountPurchaseTaxId: 'syscebnl_tva_purchase_5',
      },
    });
  });

  test('each company tax reference is a tax of its chart', () => {
    for (const templateId of GW_TEMPLATE_IDS) {
      const template = gwChartTemplate(templateId);
      const chart = templateId === 'gw' ? GW_CHART : GW_SYSCEBNL_CHART;
      const xmlids = new Set(chart.taxes.map((tax) => tax.xmlid));
      expect(xmlids.has(template.company.accountSaleTaxId)).toBe(true);
      expect(xmlids.has(template.company.accountPurchaseTaxId)).toBe(true);
    }
  });

  test('a sale tax missing from the bundle fails closed', () => {
    const withoutSale5 = GW_CHART.taxes.filter((tax) => tax.xmlid !== 'tva_sale_5');
    const error = thrown(() => gwChartTemplate('gw', withoutSale5));
    expect(error).toBeInstanceOf(GwBundleError);
    expect(error.code).toBe('unknown_tax_reference');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('tva_sale_5');
  });

  test('a purchase tax missing from the bundle fails closed', () => {
    const withoutPurchase5 = GW_SYSCEBNL_CHART.taxes.filter(
      (tax) => tax.xmlid !== 'syscebnl_tva_purchase_5',
    );
    const error = thrown(() => gwChartTemplate('gw_syscebnl', withoutPurchase5));
    expect(error.code).toBe('unknown_tax_reference');
    expect(error.message).toContain('company.accountPurchaseTaxId');
    expect(error.message).toContain('syscebnl_tva_purchase_5');
  });
});
