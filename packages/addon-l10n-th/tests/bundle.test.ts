import { describe, expect, test } from 'bun:test';

import {
  TH_ACCOUNTS,
  TH_COUNTS,
  TH_FISCAL_POSITIONS,
  TH_PROVENANCE,
  TH_REPORT_COUNTS,
  TH_TAXES,
  TH_TAX_GROUPS,
  thAccountByXmlid,
  thFiscalPositionByXmlid,
  thTaxByXmlid,
  thTaxGroupByXmlid,
} from '../index';

describe('TH chart data bundle', () => {
  test('counts are pinned to the Odoo 20 source', () => {
    expect(TH_PROVENANCE['odooCommit']).toBe('67611077d3ee');
    expect(TH_COUNTS).toEqual({
      accountRows: 145,
      taxGroups: 9,
      fiscalPositions: 5,
      taxes: 48,
      percentTaxes: 48,
      groupTaxes: 0,
      repartitionLines: 194,
      tagNames: 128,
      fiscalPositionLinks: 74,
      reportColumns: 1,
      reportLines: 16,
      reportExpressions: 18,
    });
    expect(TH_ACCOUNTS).toHaveLength(145);
    expect(TH_TAX_GROUPS).toHaveLength(9);
    expect(TH_TAXES).toHaveLength(48);
    expect(TH_FISCAL_POSITIONS).toHaveLength(5);
    expect(TH_TAXES.reduce((n, tax) => n + tax.repartitionLines.length, 0)).toBe(194);
    expect(TH_REPORT_COUNTS).toEqual({ reports: 1, columns: 1, lines: 16, expressions: 18 });
  });

  test('the VAT 7% taxes carry the P.P. 30 tags and accounts', () => {
    const output = thTaxByXmlid('tax_output_vat');
    expect(output?.amount).toBe('7');
    expect(output?.amountType).toBe('percent');
    expect(output?.typeTaxUse).toBe('sale');
    expect(output?.taxGroupXmlid).toBe('tax_group_vat_7');
    expect(output?.taxExigibility).toBe('on_invoice');
    expect(output?.repartitionLines).toHaveLength(4);
    const outputBase = output?.repartitionLines[0];
    expect(outputBase).toMatchObject({
      repartitionType: 'base',
      documentType: 'invoice',
      tagNames: ['PP30_sale'],
    });
    const outputTax = output?.repartitionLines[1];
    expect(outputTax).toMatchObject({
      repartitionType: 'tax',
      documentType: 'invoice',
      tagNames: ['PP30_tax_output'],
      accountXmlid: 'l10n_th_account_213200',
      useInTaxClosing: true,
    });

    const input = thTaxByXmlid('tax_input_vat');
    expect(input?.typeTaxUse).toBe('purchase');
    expect(input?.repartitionLines[0]?.tagNames).toEqual(['PP30_purchase_deductible']);
    expect(input?.repartitionLines[1]?.tagNames).toEqual(['PP30_tax_input']);
    expect(input?.repartitionLines[1]?.accountXmlid).toBe('l10n_th_account_114200');
  });

  test('a cash-basis service tax keeps its transition account and scope', () => {
    const service = thTaxByXmlid('tax_input_vat_service');
    expect(service?.taxExigibility).toBe('on_payment');
    expect(service?.taxScope).toBe('service');
    expect(service?.isWithholdingTax).toBe(false);
    expect(service?.cashBasisTransitionAccountXmlid).toBe('l10n_th_account_114100');
  });

  test('a withholding tax is flagged and has its own tax group', () => {
    const wht = thTaxByXmlid('tax_wht_co_3');
    expect(wht?.isWithholdingTax).toBe(true);
    expect(wht?.amount).toBe('-3');
    expect(wht?.taxGroupXmlid).toBe('tax_group_3');
    expect(wht?.incomeTaxType).toBe('service');
  });

  test('tax groups, fiscal positions and accounts resolve by xmlid', () => {
    expect(thTaxGroupByXmlid('tax_group_vat_7')).toMatchObject({
      name: { en_US: 'VAT 7%', th_TH: 'ภาษีมูลค่าเพิ่ม 7%' },
      countryCode: 'TH',
      sequence: 1,
    });
    expect(thFiscalPositionByXmlid('l10n_th_fiscal_position_template_1')).toMatchObject({
      sequence: 1,
      name: { en_US: 'Domestic Company' },
      autoApply: true,
      vatRequired: true,
      countryCode: 'TH',
    });
    expect(thFiscalPositionByXmlid('l10n_th_fiscal_position_template_2')?.vatRequired).toBe(false);
    expect(thFiscalPositionByXmlid('l10n_th_fiscal_position_template_3')?.countryCode).toBeNull();
    expect(thAccountByXmlid('l10n_th_account_114200')).toMatchObject({
      code: '114200',
      accountType: 'asset_current',
    });
    expect(thAccountByXmlid('missing')).toBeUndefined();
  });
});
