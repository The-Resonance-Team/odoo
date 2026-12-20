import { describe, expect, test } from 'bun:test';

import { computeTaxMap, mapTax } from '@odoo/pkg-tax/fiscal-position';

import {
  CD_BUNDLE,
  CD_CHARTS,
  CD_CHART_CODES,
  CD_COUNTS,
  CD_TAG_NAMES,
  isCdChartCode,
  type CdChartCode,
  type CdTaxBundleRow,
} from '@odoo/addon-l10n-cd';

const chart = (code: CdChartCode) => CD_CHARTS[code];
const tax = (code: CdChartCode, xmlid: string): CdTaxBundleRow => {
  const found = chart(code).taxes.find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

describe('CD bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 2 charts, 4 groups, 4 positions, 26 taxes, 112 lines, 18 tags', () => {
    expect(CD_COUNTS).toEqual({
      charts: 2,
      taxGroups: 4,
      fiscalPositions: 4,
      taxes: 26,
      repartitionLines: 112,
      tagNames: 18,
      fiscalPositionLinks: 26,
      originalTaxLinks: 8,
    });
    expect(CD_CHART_CODES).toEqual(['cd', 'cd_syscebnl']);
    for (const code of CD_CHART_CODES) {
      expect(chart(code).taxes).toHaveLength(13);
      expect(chart(code).taxGroups).toHaveLength(2);
      expect(chart(code).fiscalPositions).toHaveLength(2);
      expect(chart(code).taxes.reduce((n, t) => n + t.repartitionLines.length, 0)).toBe(56);
      expect(chart(code).taxes.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0)).toBe(13);
    }
    expect(CD_TAG_NAMES).toHaveLength(18);
    expect(CD_BUNDLE.provenance.odooCommit).toBe('67611077d3ee');
    expect(CD_BUNDLE.provenance.externalAccountModule).toBe('l10n_syscohada');
    expect(isCdChartCode('cd')).toBe(true);
    expect(isCdChartCode('vn')).toBe(false);
  });

  test('tax rows keep the CSV values, including the Odoo defaults', () => {
    const sale = tax('cd', 'tva_sale_16');
    expect(sale.name).toEqual({ en_US: '16% G' });
    expect(sale.description).toEqual({ en_US: '16% merchandises', fr: '16% Marchandises' });
    expect(sale.invoiceLabel).toBeNull();
    expect(sale.active).toBe(true);
    expect(sale.amount).toBe('16.0');
    expect(sale.amountType).toBe('percent');
    expect(sale.typeTaxUse).toBe('sale');
    expect(sale.taxGroupXmlid).toBe('tax_group_16');
    expect(sale.fiscalPositionXmlids).toEqual(['fiscal_position_template_1']);
    expect(sale.originalTaxXmlids).toEqual([]);
    expect(sale.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['CD_1a'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['CD_1b'],
        accountXmlid: 'pcg_4431',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['CD_1a'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['CD_1b'],
        accountXmlid: 'pcg_4431',
      },
    ]);
    // No amount_type column: Odoo's 'percent' default applies to the 0% taxes too.
    const exempt = tax('cd', 'tva_exempt_0');
    expect(exempt.amount).toBe('0.0');
    expect(exempt.amountType).toBe('percent');
  });

  test('import taxes carry original ids and the -100% tax repartition', () => {
    const goods = tax('cd', 'tva_import_goods_16');
    expect(goods.originalTaxXmlids).toEqual(['tva_purchase_good_16']);
    expect(goods.repartitionLines.map((line) => line.factorPercent)).toEqual([
      '100',
      '-100',
      '100',
      '100',
      '-100',
      '100',
    ]);
    expect(goods.repartitionLines.map((line) => line.tagNames)).toEqual([
      ['CD_1a_rc'],
      ['CD_1b'],
      ['CD_12e'],
      ['CD_1a_rc'],
      ['CD_1b'],
      ['CD_12e'],
    ]);
    expect(goods.repartitionLines.map((line) => line.accountXmlid)).toEqual([
      null,
      'pcg_4431',
      'pcg_4451',
      null,
      'pcg_4431',
      'pcg_4451',
    ]);
    expect(tax('cd', 'tva_export_0').originalTaxXmlids).toEqual([
      'tva_sale_16_services',
      'tva_sale_16',
    ]);
    expect(tax('cd_syscebnl', 'syscebnl_tva_import_goods_16').originalTaxXmlids).toEqual([
      'syscebnl_tva_purchase_good_16',
    ]);
    expect(
      chart('cd')
        .taxes.flatMap((row) => row.repartitionLines)
        .filter((line) => line.factorPercent !== '100'),
    ).toHaveLength(4);
  });

  test('the inactive taxes are exactly the CSV False rows', () => {
    const inactive = (code: CdChartCode) =>
      chart(code)
        .taxes.filter((row) => !row.active)
        .map((row) => row.xmlid);
    expect(inactive('cd')).toEqual([
      'tva_sale_16_pm',
      'tva_sale_16_goods_sd',
      'tva_sale_16_services_sd',
      'tva_import_assets_16',
      'tva_non_imposable_0',
      'tva_purchase_exempt_0',
    ]);
    expect(inactive('cd_syscebnl')).toHaveLength(6);
  });

  test('fiscal positions: National on base.cd, International without country', () => {
    expect(chart('cd').fiscalPositions).toEqual([
      {
        xmlid: 'fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        countryXmlid: 'base.cd',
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
    expect(chart('cd').taxGroups).toEqual([
      { xmlid: 'tax_group_0', name: { en_US: 'VAT 0%', fr: 'T.V.A. 0%' } },
      { xmlid: 'tax_group_16', name: { en_US: 'VAT 16%', fr: 'T.V.A. 16%' } },
    ]);
    expect(chart('cd').taxGroups.some((group) => 'countryCode' in group)).toBe(false);
  });
});

describe('pkg-tax fiscal position mapping on the CD bundle', () => {
  const taxes = CD_CHARTS.cd.taxes;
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

  test('International substitutes export and import taxes', () => {
    expect(mapTax(international, [{ id: id('tva_sale_16'), fiscalPositionIds: [2] }])).toEqual([
      id('tva_export_0'),
    ]);
    expect(
      mapTax(international, [{ id: id('tva_purchase_good_16'), fiscalPositionIds: [2] }]),
    ).toEqual([id('tva_import_goods_16')]);
    expect(international.taxMap.size).toBe(4);
  });

  test('National has no originals and keeps its own taxes', () => {
    expect(national.taxMap.size).toBe(0);
    expect(mapTax(national, [{ id: id('tva_sale_16'), fiscalPositionIds: [1] }])).toEqual([
      id('tva_sale_16'),
    ]);
  });

  test('a tax restricted to another position is dropped', () => {
    expect(mapTax(national, [{ id: id('tva_export_0'), fiscalPositionIds: [2] }])).toEqual([]);
  });
});
