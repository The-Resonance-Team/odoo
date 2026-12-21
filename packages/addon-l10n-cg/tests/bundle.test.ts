import { describe, expect, test } from 'bun:test';

import { computeTaxMap, mapTax } from '@odoo/pkg-tax/fiscal-position';

import {
  CG_BUNDLE,
  CG_CHARTS,
  CG_CHART_CODES,
  CG_COUNTS,
  CG_TAG_NAMES,
  isCgChartCode,
  type CgChartCode,
  type CgTaxBundleRow,
} from '@odoo/addon-l10n-cg';

const chart = (code: CgChartCode) => CG_CHARTS[code];
const tax = (code: CgChartCode, xmlid: string): CgTaxBundleRow => {
  const found = chart(code).taxes.find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

describe('CG bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 2 charts, 8 groups, 4 positions, 20 taxes, 64 lines, 9 tags', () => {
    expect(CG_COUNTS).toEqual({
      charts: 2,
      taxGroups: 8,
      fiscalPositions: 4,
      taxes: 20,
      repartitionLines: 64,
      tagNames: 9,
      fiscalPositionLinks: 20,
      originalTaxLinks: 4,
      childrenTaxLinks: 8,
    });
    expect(CG_CHART_CODES).toEqual(['cg', 'cg_syscebnl']);
    for (const code of CG_CHART_CODES) {
      expect(chart(code).taxes).toHaveLength(10);
      expect(chart(code).taxGroups).toHaveLength(4);
      expect(chart(code).fiscalPositions).toHaveLength(2);
      expect(chart(code).taxes.reduce((n, t) => n + t.repartitionLines.length, 0)).toBe(32);
      expect(chart(code).taxes.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0)).toBe(10);
    }
    expect(CG_TAG_NAMES).toEqual([
      'base_18',
      'base_cents',
      'export',
      'purc_base',
      'purc_exempt',
      'purc_tax',
      'sale_exempt',
      'tax_18',
      'tax_cents',
    ]);
    expect(CG_BUNDLE.provenance.odooCommit).toBe('67611077d3ee');
    expect(CG_BUNDLE.provenance.externalAccountModule).toBe('l10n_syscohada');
    expect(CG_BUNDLE.provenance.externalAccountRefs).toEqual([
      'pcg_4431',
      'pcg_4452',
      'syscebnl_443',
      'syscebnl_445',
    ]);
    expect(isCgChartCode('cg')).toBe(true);
    expect(isCgChartCode('cd')).toBe(false);
  });

  test('tax rows keep the CSV values, including the Odoo defaults', () => {
    const sale = tax('cg', 'tva_sale_18');
    expect(sale.name).toEqual({ en_US: '18%' });
    expect(sale.description).toBeNull();
    expect(sale.invoiceLabel).toBeNull();
    expect(sale.active).toBe(true);
    expect(sale.amount).toBe('18.0');
    expect(sale.amountType).toBe('percent');
    expect(sale.typeTaxUse).toBe('sale');
    expect(sale.taxGroupXmlid).toBe('tax_group_18');
    expect(sale.childrenTaxXmlids).toEqual([]);
    expect(sale.fiscalPositionXmlids).toEqual(['fiscal_position_template_1']);
    expect(sale.originalTaxXmlids).toEqual([]);
    expect(sale.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['base_18'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['tax_18'],
        accountXmlid: 'pcg_4431',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['base_18'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['tax_18'],
        accountXmlid: 'pcg_4431',
      },
    ]);
    // No amount_type column on the 0% taxes: Odoo's 'percent' default applies.
    const exempt = tax('cg', 'tva_exempt_0');
    expect(exempt.amount).toBe('0.0');
    expect(exempt.amountType).toBe('percent');
    expect(tax('cg', 'tva_export_0').description).toEqual({
      en_US: '0% (export)',
      fr: '0% (exportation)',
    });
  });

  test('group taxes carry their children and no amount or repartition', () => {
    const group = tax('cg', 'tva_sale_18_9');
    expect(group.amount).toBeNull();
    expect(group.amountType).toBe('group');
    expect(group.taxGroupXmlid).toBe('tax_group_18_9');
    expect(group.childrenTaxXmlids).toEqual(['tva_sale_18', 'tva_sale_09']);
    expect(group.repartitionLines).toEqual([]);
    expect(tax('cg_syscebnl', 'syscebnl_tva_purchase_18_9').childrenTaxXmlids).toEqual([
      'syscebnl_tva_purchase_18',
      'syscebnl_tva_purchase_09',
    ]);
  });

  test('export and import taxes carry original ids through the fiscal positions', () => {
    expect(tax('cg', 'tva_export_0').originalTaxXmlids).toEqual(['tva_sale_18_9']);
    expect(tax('cg', 'tva_import_0').originalTaxXmlids).toEqual(['tva_purchase_18_9']);
    expect(tax('cg_syscebnl', 'syscebnl_tva_import_0').originalTaxXmlids).toEqual([
      'syscebnl_tva_purchase_18_9',
    ]);
    const all = CG_CHART_CODES.flatMap((code) => chart(code).taxes);
    expect(all.reduce((n, t) => n + t.originalTaxXmlids.length, 0)).toBe(4);
    expect(all.flatMap((t) => t.repartitionLines).filter((l) => l.factorPercent !== '100')).toEqual(
      [],
    );
  });

  test('the inactive taxes are exactly the CSV False rows', () => {
    const inactive = (code: CgChartCode) =>
      chart(code)
        .taxes.filter((row) => !row.active)
        .map((row) => row.xmlid);
    expect(inactive('cg')).toEqual([]);
    expect(inactive('cg_syscebnl')).toEqual([
      'syscebnl_tva_sale_18',
      'syscebnl_tva_purchase_18',
      'syscebnl_tva_sale_09',
      'syscebnl_tva_purchase_09',
    ]);
  });

  test('fiscal positions: National on base.cg, International without country', () => {
    expect(chart('cg').fiscalPositions).toEqual([
      {
        xmlid: 'fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        countryXmlid: 'base.cg',
        countryGroupXmlid: null,
      },
      {
        xmlid: 'fiscal_position_template_2',
        sequence: 3,
        name: { en_US: 'International' },
        autoApply: true,
        vatRequired: false,
        countryXmlid: null,
        countryGroupXmlid: null,
      },
    ]);
  });

  test('tax groups keep both names and no invented country', () => {
    expect(chart('cg').taxGroups).toEqual([
      { xmlid: 'tax_group_0', name: { en_US: 'VAT 0%', fr: 'T.V.A. 0%' } },
      { xmlid: 'tax_group_18_9', name: { en_US: 'VAT 18.9%', fr: 'T.V.A. 18.9%' } },
      { xmlid: 'tax_group_09', name: { en_US: 'VAT 0.9%', fr: 'T.V.A. 0.9%' } },
      { xmlid: 'tax_group_18', name: { en_US: 'VAT 18%', fr: 'T.V.A. 18%' } },
    ]);
    expect(chart('cg').taxGroups.some((group) => 'countryCode' in group)).toBe(false);
  });
});

describe('pkg-tax fiscal position mapping on the CG bundle', () => {
  const taxes = CG_CHARTS.cg.taxes;
  const id = (xmlid: string): number => {
    const index = taxes.findIndex((row) => row.xmlid === xmlid);
    if (index < 0) throw new Error(`missing tax ${xmlid}`);
    return index + 1;
  };
  const position = (xmlid: string, positionId: number) => ({
    id: positionId,
    taxMap: computeTaxMap(
      taxes
        .filter((row) => row.fiscalPositionXmlids.includes(xmlid))
        .map((row) => ({ id: id(row.xmlid), originalTaxIds: row.originalTaxXmlids.map(id) })),
    ),
  });
  const national = position('fiscal_position_template_1', 1);
  const international = position('fiscal_position_template_2', 2);

  test('International substitutes the export and import taxes', () => {
    expect(mapTax(international, [{ id: id('tva_sale_18_9'), fiscalPositionIds: [2] }])).toEqual([
      id('tva_export_0'),
    ]);
    expect(
      mapTax(international, [{ id: id('tva_purchase_18_9'), fiscalPositionIds: [2] }]),
    ).toEqual([id('tva_import_0')]);
    expect(international.taxMap.size).toBe(2);
  });

  test('National has no originals and keeps its own taxes', () => {
    expect(national.taxMap.size).toBe(0);
    expect(mapTax(national, [{ id: id('tva_sale_18'), fiscalPositionIds: [1] }])).toEqual([
      id('tva_sale_18'),
    ]);
  });

  test('a tax restricted to another position is dropped', () => {
    expect(mapTax(national, [{ id: id('tva_export_0'), fiscalPositionIds: [2] }])).toEqual([]);
  });
});
