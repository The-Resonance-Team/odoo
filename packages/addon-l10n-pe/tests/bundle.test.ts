import { describe, expect, test } from 'bun:test';

import {
  PE_ACCOUNTS,
  PE_ASSET_MODELS,
  PE_COUNTS,
  PE_DOCUMENT_TYPES,
  PE_FISCAL_POSITIONS,
  PE_PROVENANCE,
  PE_TAXES,
  PE_TAX_GROUPS,
  peOdooXmlid,
} from '@odoo/addon-l10n-pe';

// Expected values transcribed from odoo-old/addons/l10n_pe (Odoo 20 @
// 67611077d3ee): the template CSVs and document type XML. Counts are pinned
// so a regenerated bundle cannot drift silently.

const tax = (xmlid: string) => {
  const row = PE_TAXES.find((candidate) => candidate.xmlid === xmlid);
  if (!row) throw new Error(`missing tax ${xmlid}`);
  return row;
};

const documentType = (xmlid: string) => {
  const row = PE_DOCUMENT_TYPES.find((candidate) => candidate.xmlid === xmlid);
  if (!row) throw new Error(`missing document type ${xmlid}`);
  return row;
};

describe('PE bundle', () => {
  test('provenance is the pinned Odoo 20 commit', () => {
    expect(PE_PROVENANCE.odooVersion).toBe('20');
    expect(PE_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(PE_PROVENANCE.sources).toContain('addons/l10n_pe/data/template/account.tax-pe.csv');
  });

  test('counts pin the parsed source rows', () => {
    expect(PE_COUNTS).toEqual({
      accounts: 1260,
      assetModels: 8,
      documentTypes: 60,
      fiscalPositions: 2,
      taxGroups: 15,
      taxes: 18,
      taxRepartitionLines: 68,
    });
    expect(PE_ACCOUNTS).toHaveLength(PE_COUNTS.accounts);
    expect(PE_TAXES).toHaveLength(PE_COUNTS.taxes);
    expect(PE_TAX_GROUPS).toHaveLength(PE_COUNTS.taxGroups);
    expect(PE_DOCUMENT_TYPES).toHaveLength(PE_COUNTS.documentTypes);
  });

  test('odoo xmlids carry the module prefix', () => {
    expect(peOdooXmlid('document_type01')).toBe('l10n_pe.document_type01');
  });

  test('tax groups are the 15 PE groups', () => {
    expect(PE_TAX_GROUPS.map((row) => row.xmlid)).toEqual([
      'tax_group_igv',
      'tax_group_igv_withholding',
      'tax_group_igv_g_ng',
      'tax_group_igv_ng',
      'tax_group_ivap',
      'tax_group_isc',
      'tax_group_exp',
      'tax_group_gra',
      'tax_group_exo',
      'tax_group_ina',
      'tax_group_other',
      'tax_group_det',
      'tax_group_icbper',
      'tax_group_ret',
      'tax_group_free_invoice',
    ]);
    expect(PE_TAX_GROUPS.every((row) => row.countryXmlid === 'base.pe')).toBe(true);
    expect(PE_TAX_GROUPS.find((row) => row.xmlid === 'tax_group_free_invoice')?.sequence).toBe(200);
  });

  test('fiscal positions come from account.fiscal.position-pe.csv', () => {
    expect(PE_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'local_peru',
        name: { en_US: 'LOCAL PERU', es: 'LOCAL PERÚ' },
        autoApply: true,
        countryXmlid: 'base.pe',
        sequence: 10,
      },
      {
        xmlid: 'exportation',
        name: { en_US: 'FOREIGN - EXPORT', es: 'EXTRANJERO - EXPORTACIÓN' },
        autoApply: true,
        countryXmlid: null,
        sequence: 20,
      },
    ]);
  });

  test('document types keep code, prefix, sequence and internal type', () => {
    expect(documentType('document_type01')).toMatchObject({
      sequence: 10,
      code: '01',
      docCodePrefix: 'F',
      internalType: 'invoice',
      countryXmlid: 'base.pe',
      name: { en_US: 'Factura', es_419: 'Factura' },
    });
    expect(documentType('document_type02')).toMatchObject({ code: '03', docCodePrefix: 'B' });
    expect(documentType('document_type07b')).toMatchObject({
      sequence: 41,
      code: '07',
      docCodePrefix: 'B',
      internalType: 'credit_note',
    });
    expect(documentType('document_type08')).toMatchObject({
      code: '08',
      internalType: 'debit_note',
    });
    // internal_type eval="False" on the retention/perception receipts.
    expect(documentType('document_type20').internalType).toBeNull();
    expect(documentType('document_type40').internalType).toBeNull();
  });

  test('sale_tax_igv_18 is the 18% IGV tax with its repartition accounts', () => {
    const igv = tax('sale_tax_igv_18');
    expect(igv).toMatchObject({
      amount: '18',
      amountType: 'percent',
      typeTaxUse: 'sale',
      sequence: 1,
      includeBaseAmount: true,
      taxGroupXmlid: 'tax_group_igv',
      ediTaxCode: '1000',
      ediUneceCategory: 'S',
      fiscalPositionXmlids: ['local_peru'],
    });
    expect(igv.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        accountXmlid: null,
        factorPercent: '100',
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        accountXmlid: 'chart40111',
        factorPercent: '100',
      },
      { repartitionType: 'base', documentType: 'refund', accountXmlid: null, factorPercent: '100' },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        accountXmlid: 'chart40111',
        factorPercent: '100',
      },
    ]);
  });

  test('withholding, export and group taxes keep their signs and children', () => {
    expect(tax('sale_tax_withholding_3').amount).toBe('-3');
    expect(tax('sale_tax_exp')).toMatchObject({
      amount: '0',
      originalTaxXmlids: ['sale_tax_igv_18'],
      fiscalPositionXmlids: ['exportation'],
    });
    expect(tax('tax_free_group')).toMatchObject({
      amount: null,
      amountType: 'group',
      childrenTaxXmlids: ['tax_free_igv_18', 'tax_free_subtract_base', 'tax_free_igv_18_expense'],
      repartitionLines: [],
    });
    expect(tax('tax_free_subtract_base').amount).toBe('-100');
    expect(tax('tax_free_igv_18_expense').amount).toBe('-18');
  });

  test('the chart has 1260 accounts and 8 asset models', () => {
    expect(PE_ACCOUNTS[0]).toMatchObject({
      xmlid: 'chart0111',
      code: '0111',
      accountType: 'off_balance',
      reconcile: false,
      name: { en_US: 'Goods and securities delivered', es: 'Bienes y valores entregados' },
    });
    expect(PE_ACCOUNTS.every((row) => /^\d+$/.test(row.code))).toBe(true);
    expect(PE_ASSET_MODELS[0]).toEqual({
      xmlid: 'pe_asset_technology',
      name: 'Technology',
      accountAssetXmlid: 'chart33611',
      accountDepreciationXmlid: 'chart39527',
      accountDepreciationExpenseXmlid: 'chart68415',
      methodNumber: 4,
      methodPeriod: 12,
    });
  });
});
