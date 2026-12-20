import { describe, expect, test } from 'bun:test';

import {
  IE_ACCOUNTS,
  IE_TAXES,
  IE_TAX_TAG_NAMES,
  ieTaxAccountClosure,
  ieTaxAlternativeLinks,
  ieTaxesForFiscalPosition,
  ieTaxTagNames,
} from '@odoo/addon-l10n-ie';

describe('IE tax helpers', () => {
  test('the tax account closure is the two accounts the taxes post to', () => {
    expect(ieTaxAccountClosure().map((account) => account.xmlid)).toEqual([
      'l10n_ie_account_2132',
      'l10n_ie_account_3803',
    ]);
    const closure = new Set(ieTaxAccountClosure().map((account) => account.xmlid));
    for (const tax of IE_TAXES) {
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(closure.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('the closure follows the chart bundle order', () => {
    const chartOrder = IE_ACCOUNTS.map((account) => account.xmlid);
    const closureOrder = ieTaxAccountClosure().map((account) => account.xmlid);
    expect(closureOrder).toEqual(chartOrder.filter((xmlid) => closureOrder.includes(xmlid)));
  });

  test('fiscal-position tax lists: 11 EU taxes with the exact xmlids', () => {
    expect(
      ieTaxesForFiscalPosition('ie_fp_eu')
        .map((tax) => tax.xmlid)
        .sort(),
    ).toEqual([
      'ie_tax_purchase_eu_goods_0',
      'ie_tax_purchase_eu_services_0',
      'ie_tax_purchase_goods_eu_13_5',
      'ie_tax_purchase_goods_eu_23',
      'ie_tax_purchase_goods_eu_9',
      'ie_tax_purchase_services_eu_13_5',
      'ie_tax_purchase_services_eu_23',
      'ie_tax_purchase_services_eu_9',
      'ie_tax_sale_goods_eu_0',
      'ie_tax_sale_services_eu_0',
      'ie_tax_sale_triangular_eu_0',
    ]);
    expect(ieTaxesForFiscalPosition('ie_fp_domestic')).toHaveLength(22);
    expect(ieTaxesForFiscalPosition('ie_fp_ex')).toHaveLength(11);
    expect(ieTaxesForFiscalPosition('ie_fp_eu_private')).toHaveLength(22);
    expect(ieTaxesForFiscalPosition('ie_fp_unknown')).toEqual([]);
  });

  test('42 alternative links, all inside the tax bundle', () => {
    const links = ieTaxAlternativeLinks();
    expect(links).toHaveLength(42);
    const known = new Set(IE_TAXES.map((tax) => tax.xmlid));
    for (const link of links) {
      expect(known.has(link.taxXmlid)).toBe(true);
      expect(known.has(link.originalTaxXmlid)).toBe(true);
    }
    expect(links).toContainEqual({
      taxXmlid: 'ie_tax_purchase_goods_eu_23',
      originalTaxXmlid: 'ie_tax_purchase_goods_23',
    });
    expect(links).toContainEqual({
      taxXmlid: 'ie_tax_sale_goods_eu_0',
      originalTaxXmlid: 'ie_tax_sale_goods_23',
    });
  });

  test('the distinct repartition tag names equal the bundle list', () => {
    expect(ieTaxTagNames()).toEqual(IE_TAX_TAG_NAMES);
    expect(ieTaxTagNames()).toEqual(['T1', 'E1', 'ES1', 'ET1', 'T2', 'E2', 'ES2', 'PA1']);
  });
});
