import { describe, expect, test } from 'bun:test';

import {
  KM_SYSCEBNL_TAX_GROUPS,
  KM_SYSCEBNL_TAXES,
  KM_TAXES,
  KM_TAX_GROUPS,
  KM_TAX_REPORT,
  missingTaxTagNames,
} from '@odoo/addon-l10n-km';

const kmTax = (xmlid: string) => KM_TAXES.find((row) => row.xmlid === xmlid)!;
const syscebnlTax = (xmlid: string) => KM_SYSCEBNL_TAXES.find((row) => row.xmlid === xmlid)!;

describe('km taxes (account.tax-km.csv)', () => {
  test('pins the 25% sale tax', () => {
    expect(kmTax('tva_sale_25')).toEqual({
      xmlid: 'tva_sale_25',
      name: { en_US: '25%' },
      description: null,
      invoiceLabel: null,
      amount: 25,
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_25',
      fiscalPositionXmlids: ['fiscal_position_template_1'],
      originalTaxXmlids: [],
      repartitionLines: [
        {
          repartitionType: 'base',
          documentType: 'invoice',
          accountXmlid: null,
          tagNames: ['base_25'],
          factorPercent: 100,
          sequence: 1,
        },
        {
          repartitionType: 'tax',
          documentType: 'invoice',
          accountXmlid: 'pcg_4431',
          tagNames: ['tax_25'],
          factorPercent: 100,
          sequence: 1,
        },
        {
          repartitionType: 'base',
          documentType: 'refund',
          accountXmlid: null,
          tagNames: ['base_25'],
          factorPercent: 100,
          sequence: 1,
        },
        {
          repartitionType: 'tax',
          documentType: 'refund',
          accountXmlid: 'pcg_4431',
          tagNames: ['tax_25'],
          factorPercent: 100,
          sequence: 1,
        },
      ],
    });
  });

  test('pins every rate, group and tax account', () => {
    expect(
      KM_TAXES.map((row) => [row.xmlid, row.amount, row.taxGroupXmlid, row.typeTaxUse]),
    ).toEqual([
      ['tva_sale_25', 25, 'tax_group_25', 'sale'],
      ['tva_sale_10', 10, 'tax_group_10', 'sale'],
      ['tva_sale_7_5', 7.5, 'tax_group_7_5', 'sale'],
      ['tva_sale_5', 5, 'tax_group_5', 'sale'],
      ['tva_sale_3', 3, 'tax_group_3', 'sale'],
      ['tva_purchase', 0, 'tax_group_0', 'purchase'],
      ['tva_export_0', 0, 'tax_group_0', 'sale'],
      ['tva_exempt_0', 0, 'tax_group_0', 'sale'],
    ]);
    for (const row of KM_TAXES) {
      expect(row.amountType).toBe('percent');
      expect(row.repartitionLines).toHaveLength(4);
      expect(row.repartitionLines.map((line) => line.repartitionType)).toEqual([
        'base',
        'tax',
        'base',
        'tax',
      ]);
      expect(row.repartitionLines.map((line) => line.documentType)).toEqual([
        'invoice',
        'invoice',
        'refund',
        'refund',
      ]);
      expect(row.repartitionLines.every((line) => line.factorPercent === 100)).toBe(true);
      expect(row.repartitionLines.every((line) => line.sequence === 1)).toBe(true);
    }
    for (const row of KM_TAXES.filter((tax) => tax.typeTaxUse === 'sale' && tax.amount > 0)) {
      expect(row.repartitionLines[1]!.accountXmlid).toBe('pcg_4431');
      expect(row.repartitionLines[3]!.accountXmlid).toBe('pcg_4431');
    }
  });

  test('the purchase tax has no tags and no tax account', () => {
    expect(kmTax('tva_purchase').repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        accountXmlid: null,
        tagNames: [],
        factorPercent: 100,
        sequence: 1,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        accountXmlid: null,
        tagNames: [],
        factorPercent: 100,
        sequence: 1,
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        accountXmlid: null,
        tagNames: [],
        factorPercent: 100,
        sequence: 1,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        accountXmlid: null,
        tagNames: [],
        factorPercent: 100,
        sequence: 1,
      },
    ]);
  });

  test('the export and exempt taxes carry translated descriptions and no tax amount', () => {
    expect(kmTax('tva_export_0')).toEqual({
      xmlid: 'tva_export_0',
      name: { en_US: '0% EX' },
      description: { en_US: '0% (export)', fr: '0% (exportation)' },
      invoiceLabel: null,
      amount: 0,
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_0',
      fiscalPositionXmlids: ['fiscal_position_template_2'],
      originalTaxXmlids: ['tva_sale_5', 'tva_sale_25', 'tva_sale_3', 'tva_sale_7_5', 'tva_sale_10'],
      repartitionLines: [
        {
          repartitionType: 'base',
          documentType: 'invoice',
          accountXmlid: null,
          tagNames: ['km_export'],
          factorPercent: 100,
          sequence: 1,
        },
        {
          repartitionType: 'tax',
          documentType: 'invoice',
          accountXmlid: null,
          tagNames: [],
          factorPercent: 100,
          sequence: 1,
        },
        {
          repartitionType: 'base',
          documentType: 'refund',
          accountXmlid: null,
          tagNames: ['km_export'],
          factorPercent: 100,
          sequence: 1,
        },
        {
          repartitionType: 'tax',
          documentType: 'refund',
          accountXmlid: null,
          tagNames: [],
          factorPercent: 100,
          sequence: 1,
        },
      ],
    });
    expect(kmTax('tva_exempt_0').description).toEqual({
      en_US: '0% (exempt)',
      fr: '0% (exonéré)',
    });
    expect(kmTax('tva_exempt_0').fiscalPositionXmlids).toEqual(['fiscal_position_template_1']);
  });

  test('every group and original-tax reference resolves', () => {
    const groupIds = new Set(KM_TAX_GROUPS.map((group) => group.xmlid));
    const taxIds = new Set(KM_TAXES.map((row) => row.xmlid));
    for (const row of KM_TAXES) {
      expect(groupIds.has(row.taxGroupXmlid)).toBe(true);
      for (const ref of row.originalTaxXmlids) expect(taxIds.has(ref)).toBe(true);
    }
  });

  test('every tax tag is declared by the VAT report', () => {
    expect(missingTaxTagNames(KM_TAXES, KM_TAX_REPORT)).toEqual([]);
  });
});

describe('km_syscebnl taxes (account.tax-km_syscebnl.csv)', () => {
  test('pins every rate, group and tax account', () => {
    expect(
      KM_SYSCEBNL_TAXES.map((row) => [row.xmlid, row.amount, row.taxGroupXmlid, row.typeTaxUse]),
    ).toEqual([
      ['syscebnl_tva_sale_25', 25, 'syscebnl_tax_group_25', 'sale'],
      ['syscebnl_tva_sale_10', 10, 'syscebnl_tax_group_10', 'sale'],
      ['syscebnl_tva_sale_7_5', 7.5, 'syscebnl_tax_group_7_5', 'sale'],
      ['syscebnl_tva_sale_5', 5, 'syscebnl_tax_group_5', 'sale'],
      ['syscebnl_tva_sale_3', 3, 'syscebnl_tax_group_3', 'sale'],
      ['syscebnl_tva_purchase', 0, 'syscebnl_tax_group_0', 'purchase'],
      ['syscebnl_tva_export_0', 0, 'syscebnl_tax_group_0', 'sale'],
      ['syscebnl_tva_exempt_0', 0, 'syscebnl_tax_group_0', 'sale'],
    ]);
    for (const row of KM_SYSCEBNL_TAXES) {
      expect(row.amountType).toBe('percent');
      expect(row.repartitionLines).toHaveLength(4);
      if (row.amount > 0) {
        expect(row.repartitionLines[1]!.accountXmlid).toBe('syscebnl_443');
        expect(row.repartitionLines[3]!.accountXmlid).toBe('syscebnl_443');
      }
    }
  });

  test('the export tax supersedes every rated sale tax', () => {
    expect(syscebnlTax('syscebnl_tva_export_0').originalTaxXmlids).toEqual([
      'syscebnl_tva_sale_3',
      'syscebnl_tva_sale_5',
      'syscebnl_tva_sale_7_5',
      'syscebnl_tva_sale_25',
      'syscebnl_tva_sale_10',
    ]);
  });

  test('every group and original-tax reference resolves', () => {
    const groupIds = new Set(KM_SYSCEBNL_TAX_GROUPS.map((group) => group.xmlid));
    const taxIds = new Set(KM_SYSCEBNL_TAXES.map((row) => row.xmlid));
    for (const row of KM_SYSCEBNL_TAXES) {
      expect(groupIds.has(row.taxGroupXmlid)).toBe(true);
      for (const ref of row.originalTaxXmlids) expect(taxIds.has(ref)).toBe(true);
    }
  });

  test('every tax tag is declared by the shared VAT report', () => {
    expect(missingTaxTagNames(KM_SYSCEBNL_TAXES, KM_TAX_REPORT)).toEqual([]);
  });
});
