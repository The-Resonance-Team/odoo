import { describe, expect, test } from 'bun:test';

import {
  GN_CHARTS,
  GN_COUNTS,
  GN_FISCAL_COUNTRY_CODE,
  type GnTaxDefinition,
} from '@odoo/addon-l10n-gn';

const gn = GN_CHARTS.gn;
const syscebnl = GN_CHARTS.gn_syscebnl;

const tax = (taxes: readonly GnTaxDefinition[], xmlid: string): GnTaxDefinition => {
  const found = taxes.find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

const tagNames = (taxes: readonly GnTaxDefinition[]): readonly string[] => [
  ...new Set(taxes.flatMap((row) => row.repartitionLines.flatMap((line) => line.tagNames))),
];

describe('GN chart bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('pins the counts of both charts', () => {
    for (const counts of Object.values(GN_COUNTS)) {
      expect(counts).toEqual({
        taxGroups: 2,
        fiscalPositions: 2,
        taxes: 7,
        repartitionLines: 28,
        tagNames: 20,
        fiscalPositionLinks: 7,
        originalTaxLinks: 3,
      });
    }
  });

  test('fiscal country and tax group country are Guinea', () => {
    expect(GN_FISCAL_COUNTRY_CODE).toBe('GN');
    for (const chart of Object.values(GN_CHARTS)) {
      expect(chart.taxGroups.map((group) => group.countryCode)).toEqual(['GN', 'GN']);
    }
  });

  test('tax groups carry both translations', () => {
    expect(gn.taxGroups).toEqual([
      { xmlid: 'tax_group_0', name: { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' }, countryCode: 'GN' },
      {
        xmlid: 'tax_group_18',
        name: { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' },
        countryCode: 'GN',
      },
    ]);
    expect(syscebnl.taxGroups.map((group) => group.xmlid)).toEqual([
      'syscebnl_tax_group_0',
      'syscebnl_tax_group_18',
    ]);
  });

  test('the 18% taxes keep their names, descriptions and groups', () => {
    expect(tax(gn.taxes, 'tva_sale_18')).toMatchObject({
      name: { en_US: '18%' },
      description: null,
      amount: '18.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_18',
      fiscalPositionXmlids: ['fiscal_position_template_1'],
    });
    expect(tax(gn.taxes, 'tva_purchase_good_18')).toMatchObject({
      name: { en_US: '18% G' },
      description: { en_US: '18% goods', fr_FR: '18% Produits' },
      typeTaxUse: 'purchase',
    });
    expect(tax(gn.taxes, 'tva_purchase_service_18')).toMatchObject({
      name: { en_US: '18% S' },
      description: { en_US: '18% services' },
      typeTaxUse: 'purchase',
    });
  });

  test('the 0% taxes default to percent and keep their originals', () => {
    const exportTax = tax(gn.taxes, 'tva_export_0');
    expect(exportTax).toMatchObject({
      name: { en_US: '0% EX' },
      description: { en_US: '0% (export)', fr_FR: '0% (exportation)' },
      amount: '0.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_0',
      fiscalPositionXmlids: ['fiscal_position_template_2'],
      originalTaxXmlids: ['tva_sale_18'],
    });
    expect(tax(gn.taxes, 'tva_import_0')).toMatchObject({
      typeTaxUse: 'purchase',
      originalTaxXmlids: ['tva_purchase_good_18', 'tva_purchase_service_18'],
    });
    expect(tax(gn.taxes, 'tva_exempt_0')).toMatchObject({
      description: { en_US: '0% (exempt)', fr_FR: '0% (exonéré)' },
      fiscalPositionXmlids: ['fiscal_position_template_1'],
    });
    expect(tax(gn.taxes, 'tva_purchase_exempt_0').typeTaxUse).toBe('purchase');
    expect(gn.taxes.every((row) => row.amountType === 'percent')).toBe(true);
  });

  test('repartition lines keep document type, tags and accounts', () => {
    expect(tax(gn.taxes, 'tva_sale_18').repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['sale_base'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['sale_tax'],
        accountXmlid: 'pcg_4431',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['sale_base'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['sale_tax'],
        accountXmlid: 'pcg_4431',
      },
    ]);
    const exportLines = tax(gn.taxes, 'tva_export_0').repartitionLines;
    expect(exportLines.map((line) => line.tagNames)).toEqual([['export'], [], ['export'], []]);
    expect(exportLines.every((line) => line.accountXmlid === null)).toBe(true);
  });

  test('the ten tax tag names are exactly the CSV tags', () => {
    expect(tagNames(gn.taxes).toSorted()).toEqual([
      'export',
      'goods_base',
      'goods_tax',
      'import_base',
      'purc_exempt',
      'sale_base',
      'sale_exempt',
      'sale_tax',
      'services_base',
      'services_tax',
    ]);
    expect(tagNames(syscebnl.taxes)).toEqual(tagNames(gn.taxes));
  });

  test('fiscal positions pin sequence, country and flags', () => {
    expect(gn.fiscalPositions).toEqual([
      {
        xmlid: 'fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        active: true,
        countryCode: 'GN',
        countryGroupXmlid: null,
      },
      {
        xmlid: 'fiscal_position_template_2',
        sequence: 3,
        name: { en_US: 'International' },
        autoApply: true,
        vatRequired: false,
        active: true,
        countryCode: null,
        countryGroupXmlid: null,
      },
    ]);
    expect(syscebnl.fiscalPositions.map((position) => position.xmlid)).toEqual([
      'syscebnl_fiscal_position_template_1',
      'syscebnl_fiscal_position_template_2',
    ]);
  });

  test('every xmlid reference resolves inside its chart', () => {
    for (const chart of Object.values(GN_CHARTS)) {
      const groups = new Set(chart.taxGroups.map((row) => row.xmlid));
      const positions = new Set(chart.fiscalPositions.map((row) => row.xmlid));
      const taxes = new Set(chart.taxes.map((row) => row.xmlid));
      for (const row of chart.taxes) {
        if (row.taxGroupXmlid) expect(groups.has(row.taxGroupXmlid)).toBe(true);
        for (const position of row.fiscalPositionXmlids) {
          expect(positions.has(position)).toBe(true);
        }
        for (const original of row.originalTaxXmlids) expect(taxes.has(original)).toBe(true);
      }
    }
  });

  test('the syscebnl chart uses its own ids and association accounts', () => {
    expect(syscebnl.taxes.map((row) => row.xmlid)).toEqual([
      'syscebnl_tva_sale_18',
      'syscebnl_tva_purchase_good_18',
      'syscebnl_tva_purchase_service_18',
      'syscebnl_tva_export_0',
      'syscebnl_tva_import_0',
      'syscebnl_tva_exempt_0',
      'syscebnl_tva_purchase_exempt_0',
    ]);
    const accounts = syscebnl.taxes.flatMap((row) =>
      row.repartitionLines.flatMap((line) => line.accountXmlid ?? []),
    );
    expect(new Set(accounts)).toEqual(new Set(['syscebnl_443', 'syscebnl_445']));
  });

  test('no invented fields: no sequence, active flag or effective dates', () => {
    for (const row of [...gn.taxes, ...syscebnl.taxes]) {
      expect(row).not.toHaveProperty('sequence');
      expect(row).not.toHaveProperty('active');
      expect(row).not.toHaveProperty('effectiveFrom');
      expect(row).not.toHaveProperty('effectiveTo');
    }
  });
});
