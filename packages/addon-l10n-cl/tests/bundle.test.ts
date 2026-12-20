import { describe, expect, test } from 'bun:test';

import {
  CL_ACCOUNTS,
  CL_ACCOUNT_TAGS,
  CL_COUNTS,
  CL_COUNTRY_CUSTOMS_CODES,
  CL_CURRENCY_CODES,
  CL_DEPRECIATION_MODELS,
  CL_DOCUMENT_TYPES,
  CL_FISCAL_POSITIONS,
  CL_PROVENANCE,
  CL_TAXES,
  CL_TAX_GROUPS,
  CL_UOM_SII_CODES,
} from '@odoo/addon-l10n-cl';

describe('CL bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts match the generated rows', () => {
    expect(CL_ACCOUNTS).toHaveLength(CL_COUNTS.accounts);
    expect(CL_TAX_GROUPS).toHaveLength(CL_COUNTS.taxGroups);
    expect(CL_TAXES).toHaveLength(CL_COUNTS.taxes);
    expect(CL_DOCUMENT_TYPES).toHaveLength(CL_COUNTS.documentTypes);
    expect(CL_ACCOUNT_TAGS).toHaveLength(CL_COUNTS.accountTags);
    expect(CL_FISCAL_POSITIONS).toHaveLength(CL_COUNTS.fiscalPositions);
    expect(CL_DEPRECIATION_MODELS).toHaveLength(CL_COUNTS.depreciationModels);
    expect(CL_UOM_SII_CODES).toHaveLength(CL_COUNTS.uomSiiCodes);
    expect(CL_COUNTRY_CUSTOMS_CODES).toHaveLength(CL_COUNTS.countryCustomsCodes);
    expect(CL_CURRENCY_CODES).toHaveLength(CL_COUNTS.currencyCodes);
    expect(CL_COUNTS).toMatchObject({
      accounts: 211,
      taxGroups: 5,
      taxes: 27,
      percentTaxes: 25,
      fixedTaxes: 2,
      repartitionLines: 108,
      taxTagNames: 25,
      fiscalPositions: 13,
      depreciationModels: 4,
      documentTypes: 58,
      reportColumns: 1,
      reportLines: 32,
      reportExpressions: 32,
    });
  });

  test('provenance names the addon and the pinned commit', () => {
    expect(CL_PROVENANCE.module).toBe('l10n_cl');
    expect(CL_PROVENANCE.template).toBe('cl');
    expect(CL_PROVENANCE.odooCommit).toBe('67611077d3ee');
  });

  test('account codes are 6 digits: the cl template code_digits is 6', () => {
    expect(CL_ACCOUNTS.every((row) => row.code !== null && row.code.length === 6)).toBe(true);
    expect(CL_ACCOUNTS.find((row) => row.xmlid === 'account_410235')?.name).toEqual({
      en_US: 'Cost of Goods Sold - 1st Category Prod',
      es: 'Costo de Mercaderías Vendidas - Prod. 1ra Categoría',
    });
    expect(CL_ACCOUNTS.find((row) => row.xmlid === 'account_110730')?.depreciationModelXmlid).toBe(
      'asset_10_year_linear',
    );
  });

  test('tax groups are all Chilean', () => {
    expect(CL_TAX_GROUPS.map((group) => group.xmlid).sort()).toEqual([
      'tax_group_2da_categ',
      'tax_group_ila',
      'tax_group_impuestos_especificos',
      'tax_group_iva_19',
      'tax_group_retenciones',
    ]);
    expect(CL_TAX_GROUPS.every((group) => group.countryCode === 'CL')).toBe(true);
  });

  test('VAT 19% sale tax keeps the Odoo values and four repartition lines', () => {
    const itax = CL_TAXES.find((tax) => tax.xmlid === 'ITAX_19');
    expect(itax).toMatchObject({
      amount: '19.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      l10nClSiiCode: 14,
      taxGroupXmlid: 'tax_group_iva_19',
      fiscalPositionXmlids: ['l10n_cl_domestic_fiscal_position'],
    });
    expect(itax?.repartitionLines.map((line) => [line.repartitionType, line.documentType])).toEqual(
      [
        ['base', 'invoice'],
        ['tax', 'invoice'],
        ['base', 'refund'],
        ['tax', 'refund'],
      ],
    );
    expect(itax?.repartitionLines[1]?.accountXmlid).toBe('account_210710');
    expect(itax?.repartitionLines[1]?.tagNames).toEqual(['IVA Debito Fiscal']);
  });

  test('every tax cross-reference resolves inside the bundle', () => {
    const accounts = new Set(CL_ACCOUNTS.map((row) => row.xmlid));
    const groups = new Set(CL_TAX_GROUPS.map((row) => row.xmlid));
    const positions = new Set(CL_FISCAL_POSITIONS.map((row) => row.xmlid));
    const taxes = new Set(CL_TAXES.map((row) => row.xmlid));
    for (const tax of CL_TAXES) {
      if (tax.taxGroupXmlid) expect(groups.has(tax.taxGroupXmlid)).toBe(true);
      for (const position of tax.fiscalPositionXmlids) expect(positions.has(position)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxes.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accounts.has(line.accountXmlid)).toBe(true);
      }
    }
    for (const position of CL_FISCAL_POSITIONS) {
      for (const mapping of position.accountMappings) {
        expect(accounts.has(mapping.sourceXmlid)).toBe(true);
        expect(accounts.has(mapping.destXmlid)).toBe(true);
      }
    }
    for (const account of CL_ACCOUNTS) {
      if (account.depreciationModelXmlid) {
        expect(
          CL_DEPRECIATION_MODELS.some((model) => model.xmlid === account.depreciationModelXmlid),
        ).toBe(true);
      }
    }
  });

  test('document types carry the SII codes the move decisions read', () => {
    const byCode = new Map(CL_DOCUMENT_TYPES.map((row) => [row.code, row]));
    expect(byCode.get('33')?.xmlid).toBe('dc_a_f_dte');
    expect(byCode.get('46')?.xmlid).toBe('dc_fc_f_dte');
    expect(byCode.get('46')?.internalType).toBe('invoice_in');
    expect(byCode.get('110')?.xmlid).toBe('dc_fe_dte');
    expect(CL_DOCUMENT_TYPES.every((row) => row.countryCode === 'CL')).toBe(true);
  });

  test('account tags split into 26 account tags and 27 tax tags', () => {
    const accounts = CL_ACCOUNT_TAGS.filter((tag) => tag.applicability === 'accounts');
    const taxes = CL_ACCOUNT_TAGS.filter((tag) => tag.applicability === 'taxes');
    expect(accounts).toHaveLength(26);
    expect(taxes).toHaveLength(27);
    expect(CL_ACCOUNT_TAGS.find((tag) => tag.xmlid === 'account_tag_f29_020')?.name).toEqual({
      en_US: '(020) Exports',
      es_419: '(020) Exportaciones',
    });
  });

  test('SII codes for UoM, currencies and customs survive', () => {
    expect(CL_UOM_SII_CODES).toEqual([
      { xmlid: 'uom.product_uom_unit', siiCode: '10' },
      { xmlid: 'uom.product_uom_dozen', siiCode: '11' },
      { xmlid: 'uom.product_uom_meter', siiCode: '14' },
      { xmlid: 'uom.product_uom_foot', siiCode: '13' },
      { xmlid: 'uom.product_uom_kgm', siiCode: '6' },
      { xmlid: 'uom.product_uom_litre', siiCode: '9' },
    ]);
    expect(CL_CURRENCY_CODES.find((row) => row.xmlid === 'base.CLP')).toEqual({
      xmlid: 'base.CLP',
      currencyCode: '200',
      shortName: 'PESO CL',
    });
    expect(CL_COUNTRY_CUSTOMS_CODES.find((row) => row.xmlid === 'base.cl')?.customsCode).toBe(
      '997',
    );
    expect(CL_COUNTRY_CUSTOMS_CODES.find((row) => row.xmlid === 'base.us')?.customsCode).toBe(
      '225',
    );
  });
});
