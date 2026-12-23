import { describe, expect, test } from 'bun:test';

import {
  CL_ACCOUNTS,
  CL_ACCOUNT_BY_XMLID,
  CL_CHART_COUNTS,
  CL_DEPRECIATION_MODELS,
  CL_FISCAL_POSITIONS,
  CL_TAGS,
  CL_TAXES,
  CL_TAX_BY_XMLID,
  CL_TAX_GROUPS,
  CL_TAX_GROUP_BY_XMLID,
  clTaxGroupId,
  taxesWithSiiCode,
} from '@odoo/addon-l10n-cl';

describe('Chile chart bundle (l10n_cl template data)', () => {
  test('pins the generated counts', () => {
    expect(CL_CHART_COUNTS).toEqual({
      accounts: 211,
      taxGroups: 5,
      taxes: 27,
      repartitionLines: 108,
      fiscalPositions: 13,
      fiscalPositionAccountMappings: 12,
      depreciationModels: 4,
      tags: 53,
    });
    expect(CL_ACCOUNTS).toHaveLength(211);
    expect(CL_TAXES).toHaveLength(27);
    expect(CL_TAX_GROUPS).toHaveLength(5);
    expect(CL_FISCAL_POSITIONS).toHaveLength(13);
    expect(CL_DEPRECIATION_MODELS).toHaveLength(4);
    expect(CL_TAGS).toHaveLength(53);
  });

  test('accounts keep their six-digit template codes', () => {
    expect(CL_ACCOUNTS.every((row) => row.code === null || /^[0-9]{6}$/.test(row.code))).toBe(true);
    expect(CL_ACCOUNT_BY_XMLID.get('account_110310')?.code).toBe('110310');
    expect(CL_ACCOUNT_BY_XMLID.get('account_210210')?.name?.en_US).toBe('Suppliers');
    expect(CL_ACCOUNTS.filter((row) => row.accountType === 'asset_receivable')).toHaveLength(9);
  });

  test('every tax group is Chilean', () => {
    expect(CL_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'tax_group_iva_19',
      'tax_group_impuestos_especificos',
      'tax_group_ila',
      'tax_group_2da_categ',
      'tax_group_retenciones',
    ]);
    expect(CL_TAX_GROUPS.every((group) => group.countryCode === 'CL')).toBe(true);
    expect(clTaxGroupId('tax_group_ila')).toBe('tax_group_ila');
    expect(CL_TAX_GROUP_BY_XMLID.get('tax_group_retenciones')?.name?.es_419).toBe('Retenciones');
  });

  test('VAT taxes carry SII code 14 and four repartition lines', () => {
    const vat = taxesWithSiiCode(14);
    expect(vat.map((tax) => tax.xmlid)).toEqual([
      'ITAX_19',
      'OTAX_19',
      'iva_activo_fijo',
      'iva_activo_fijo_uso_comun',
      'iva_activo_fijo_uso_no_recup',
      'iva_compra_no_recup',
      'iva_compra_uso_comun',
      'iva_supermercado_recup',
    ]);
    const sale = CL_TAX_BY_XMLID.get('ITAX_19');
    expect(sale?.amount).toBe('19.0');
    expect(sale?.typeTaxUse).toBe('sale');
    expect(sale?.taxGroupXmlid).toBe('tax_group_iva_19');
    expect(sale?.repartitionLines).toHaveLength(4);
    expect(sale?.repartitionLines.map((line) => line.repartitionType)).toEqual([
      'base',
      'tax',
      'base',
      'tax',
    ]);
    expect(sale?.repartitionLines.map((line) => line.documentType)).toEqual([
      'invoice',
      'invoice',
      'refund',
      'refund',
    ]);
    expect(sale?.repartitionLines[1]?.accountXmlid).toBe('account_210710');
    expect(sale?.repartitionLines[1]?.tagNames).toEqual(['IVA Debito Fiscal']);
  });

  test('withholding and ILA taxes keep their SII codes and groups', () => {
    expect(CL_TAXES.filter((tax) => tax.taxGroupXmlid === 'tax_group_ila')).toHaveLength(8);
    expect(CL_TAX_BY_XMLID.get('ila_a_180_s')?.siiCode).toBe(26);
    expect(CL_TAX_BY_XMLID.get('I_RTI')?.amount).toBe('-19.0');
    expect(CL_TAX_BY_XMLID.get('I_RTI')?.taxGroupXmlid).toBe('tax_group_retenciones');
    // The yearly 2nd-category withholding rates, inactive where the CSV says False.
    expect(CL_TAX_BY_XMLID.get('I_IU2C')?.active).toBe(false);
    expect(CL_TAX_BY_XMLID.get('I_IR2C_2021')?.active).toBe(false);
    expect(CL_TAX_BY_XMLID.get('I_IR2C_2022')?.active).toBeNull();
    expect(CL_TAX_BY_XMLID.get('I_IR2C_2026')?.amount).toBe('-15.25');
    expect(CL_TAX_BY_XMLID.get('iec_gasoline')?.amountType).toBe('fixed');
    expect(CL_TAX_BY_XMLID.get('iec_gasoline')?.siiCode).toBe(35);
  });

  test('tax and fiscal-position references all resolve inside the bundle', () => {
    const accountXmlids = new Set(CL_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(CL_TAXES.map((row) => row.xmlid));
    for (const tax of CL_TAXES) {
      if (tax.taxGroupXmlid) expect(CL_TAX_GROUP_BY_XMLID.has(tax.taxGroupXmlid)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
      for (const original of tax.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
    }
    for (const position of CL_FISCAL_POSITIONS) {
      for (const mapping of position.accountMappings) {
        expect(accountXmlids.has(mapping.src)).toBe(true);
        expect(accountXmlids.has(mapping.dest)).toBe(true);
      }
    }
  });

  test('tags carry applicability and the CL country for the tax tags', () => {
    expect(CL_TAGS.filter((tag) => tag.applicability === 'accounts')).toHaveLength(26);
    expect(CL_TAGS.filter((tag) => tag.applicability === 'taxes')).toHaveLength(27);
    // 27 tax tags plus the six F29 account tags of account_tax_tags_data.xml.
    expect(CL_TAGS.filter((tag) => tag.countryCode === 'CL')).toHaveLength(33);
    expect(CL_TAGS.find((tag) => tag.xmlid === 'tag_cl_sale_mnt_iva')?.name?.es_419).toBe(
      'Ventas - Monto IVA',
    );
  });

  test('the depreciation models are the four linear/percentage-free rows', () => {
    expect(CL_DEPRECIATION_MODELS.map((row) => [row.xmlid, row.method, row.methodNumber])).toEqual([
      ['asset_no_depreciation', 'no_depreciation', 0],
      ['asset_5_year_linear', 'linear', 5],
      ['asset_10_year_linear', 'linear', 10],
      ['asset_20_year_linear', 'linear', 20],
    ]);
    expect(CL_DEPRECIATION_MODELS.every((row) => row.methodPeriod === 12)).toBe(true);
  });
});
