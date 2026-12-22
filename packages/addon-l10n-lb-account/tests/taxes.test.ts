import { describe, expect, test } from 'bun:test';

import { lbTaxByXmlid, lbTaxesByTypeUse, lbTaxGroupByXmlid } from '@odoo/addon-l10n-lb-account';

describe('tax lookups (account.tax-lb.csv)', () => {
  test('reads a sale tax with its repartition account', () => {
    expect(lbTaxByXmlid('lb_vat_11_goods_sale')).toMatchObject({
      name: { en_US: '11% G' },
      taxScope: 'consu',
      typeTaxUse: 'sale',
      amount: '11.0',
      amountType: 'percent',
      invoiceLabel: { en_US: '11%' },
      taxGroupXmlid: 'lb_tax_vat_11',
      fiscalPositionXmlids: ['account_fiscal_position_lebanon'],
      originalTaxXmlids: [],
    });
    const lines = lbTaxByXmlid('lb_vat_11_goods_sale')!.repartitionLines;
    expect(lines.map((line) => line.accountXmlid)).toEqual([
      'lb_account_442701',
      'lb_account_442701',
      'lb_account_442701',
      'lb_account_442701',
    ]);
  });

  test('the export taxes replace the matching 11% taxes', () => {
    expect(lbTaxByXmlid('lb_vat_0_goods_sale_ex')).toMatchObject({
      amount: '0.0',
      fiscalPositionXmlids: ['account_fiscal_position_non_lebanon'],
      originalTaxXmlids: ['lb_vat_11_goods_sale'],
      description: { en_US: 'Zero-rated exports' },
    });
    expect(lbTaxByXmlid('lb_vat_0_services_sale_ex')?.originalTaxXmlids).toEqual([
      'lb_vat_11_services_sale',
    ]);
  });

  test('splits sale and purchase taxes', () => {
    expect(lbTaxesByTypeUse('sale').map((tax) => tax.xmlid)).toEqual([
      'lb_vat_11_goods_sale',
      'lb_vat_11_services_sale',
      'lb_vat_0_goods_sale_ex',
      'lb_vat_0_services_sale_ex',
      'lb_vat_0_goods_sale_exempt',
      'lb_vat_0_services_sale_exempt',
    ]);
    expect(lbTaxesByTypeUse('purchase').map((tax) => tax.xmlid)).toEqual([
      'lb_vat_11_purchases',
      'lb_vat_0_purchases_exempt',
    ]);
  });

  test('reads a tax group by xmlid', () => {
    expect(lbTaxGroupByXmlid('lb_tax_vat_11')).toEqual({
      xmlid: 'lb_tax_vat_11',
      name: { en_US: 'VAT 11%', ar_001: 'ضريبة بنسبة %11' },
      countryCode: 'LB',
    });
    expect(lbTaxGroupByXmlid('lb_tax_missing')).toBeNull();
  });
});
