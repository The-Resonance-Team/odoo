import { describe, expect, test } from 'bun:test';

import {
  SN_SYSCEBNL_TAX_GROUPS,
  SN_SYSCEBNL_TAXES,
  SN_TAX_GROUPS,
  SN_TAXES,
  type SnTaxBundleRow,
} from '@odoo/addon-l10n-sn';

const tagsOf = (taxes: readonly SnTaxBundleRow[]): readonly string[] =>
  [
    ...new Set(taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
  ].sort();
const byXmlid = (taxes: readonly SnTaxBundleRow[], xmlid: string): SnTaxBundleRow => {
  const found = taxes.find((tax) => tax.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

describe('l10n_sn tax groups and taxes (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 3 groups and 10 taxes with 40 repartition lines per chart', () => {
    expect(SN_TAX_GROUPS).toHaveLength(3);
    expect(SN_SYSCEBNL_TAX_GROUPS).toHaveLength(3);
    expect(SN_TAXES).toHaveLength(10);
    expect(SN_SYSCEBNL_TAXES).toHaveLength(10);
    for (const taxes of [SN_TAXES, SN_SYSCEBNL_TAXES]) {
      expect(taxes.every((tax) => tax.repartitionLines.length === 4)).toBe(true);
      expect(taxes.reduce((count, tax) => count + tax.repartitionLines.length, 0)).toBe(40);
    }
  });

  test('every tax has the csv four-line repartition shape', () => {
    for (const taxes of [SN_TAXES, SN_SYSCEBNL_TAXES]) {
      for (const tax of taxes) {
        expect(tax.repartitionLines.map((line) => line.repartitionType)).toEqual([
          'base',
          'tax',
          'base',
          'tax',
        ]);
        expect(tax.repartitionLines.map((line) => line.documentType)).toEqual([
          'invoice',
          'invoice',
          'refund',
          'refund',
        ]);
        expect(tax.repartitionLines.every((line) => line.factorPercent === null)).toBe(true);
      }
    }
  });

  test('amounts are exact csv decimal text', () => {
    const amount = (taxes: readonly SnTaxBundleRow[], xmlid: string): string =>
      byXmlid(taxes, xmlid).amount;
    expect(amount(SN_TAXES, 'tva_sale_18')).toBe('18.0');
    expect(amount(SN_TAXES, 'tva_purchase_18')).toBe('18.0');
    expect(amount(SN_TAXES, 'tva_sale_10')).toBe('10.0');
    expect(amount(SN_TAXES, 'tva_purchase_10')).toBe('10.0');
    expect(amount(SN_TAXES, 'tva_export_0')).toBe('0.0');
    expect(SN_TAXES.filter((tax) => tax.amountType === null).map((tax) => tax.xmlid)).toEqual([
      'tva_export_0',
      'tva_import_0',
      'tva_exempt_0',
      'tva_non_impos_0',
      'tva_purchase_exempt_0',
    ]);
  });

  test('tax groups carry their French names', () => {
    expect(SN_TAX_GROUPS).toEqual([
      { xmlid: 'tax_group_0', name: { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' } },
      { xmlid: 'tax_group_10', name: { en_US: 'VAT 10%', fr_FR: 'T.V.A. 10%' } },
      { xmlid: 'tax_group_18', name: { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' } },
    ]);
    expect(SN_SYSCEBNL_TAX_GROUPS.map((group) => group.name)).toEqual(
      SN_TAX_GROUPS.map((group) => group.name),
    );
  });

  test('taxes reference their group and fiscal position', () => {
    expect(byXmlid(SN_TAXES, 'tva_sale_18')).toMatchObject({
      taxGroupXmlid: 'tax_group_18',
      fiscalPositionXmlids: ['fiscal_position_template_1'],
      typeTaxUse: 'sale',
    });
    expect(byXmlid(SN_TAXES, 'tva_purchase_10')).toMatchObject({
      taxGroupXmlid: 'tax_group_10',
      fiscalPositionXmlids: ['fiscal_position_template_1'],
      typeTaxUse: 'purchase',
    });
    expect(
      SN_TAXES.filter((tax) => tax.fiscalPositionXmlids.includes('fiscal_position_template_2')).map(
        (tax) => tax.xmlid,
      ),
    ).toEqual(['tva_export_0', 'tva_import_0']);
  });

  test('the export and import taxes replace the taxed sale and purchase taxes', () => {
    expect(byXmlid(SN_TAXES, 'tva_export_0').originalTaxXmlids).toEqual([
      'tva_sale_10',
      'tva_sale_18',
    ]);
    expect(byXmlid(SN_TAXES, 'tva_import_0').originalTaxXmlids).toEqual([
      'tva_purchase_18',
      'tva_purchase_10',
    ]);
    expect(byXmlid(SN_SYSCEBNL_TAXES, 'syscebnl_tva_export_0').originalTaxXmlids).toEqual([
      'syscebnl_tva_sale_10',
      'syscebnl_tva_sale_18',
    ]);
    expect(byXmlid(SN_SYSCEBNL_TAXES, 'syscebnl_tva_import_0').originalTaxXmlids).toEqual([
      'syscebnl_tva_purchase_18',
      'syscebnl_tva_purchase_10',
    ]);
  });

  test('repartition lines of tva_sale_18 and tva_export_0 are transcribed exactly', () => {
    expect(byXmlid(SN_TAXES, 'tva_sale_18').repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        accountXmlid: null,
        tagNames: ['base_sale_18'],
        factorPercent: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        accountXmlid: 'pcg_4431',
        tagNames: ['tax_sale_18'],
        factorPercent: null,
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        accountXmlid: null,
        tagNames: ['base_sale_18'],
        factorPercent: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        accountXmlid: 'pcg_4431',
        tagNames: ['tax_sale_18'],
        factorPercent: null,
      },
    ]);
    expect(byXmlid(SN_TAXES, 'tva_export_0').repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        accountXmlid: null,
        tagNames: ['export'],
        factorPercent: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        accountXmlid: null,
        tagNames: [],
        factorPercent: null,
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        accountXmlid: null,
        tagNames: ['export'],
        factorPercent: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        accountXmlid: null,
        tagNames: [],
        factorPercent: null,
      },
    ]);
  });

  test('the 10 distinct tax tags of the company chart', () => {
    expect(tagsOf(SN_TAXES)).toEqual([
      'base_purchase',
      'base_sale_10',
      'base_sale_18',
      'export',
      'non_taxed',
      'sale_exempt',
      'sale_self',
      'tax_purchase',
      'tax_sale_10',
      'tax_sale_18',
    ]);
    expect(tagsOf(SN_SYSCEBNL_TAXES)).toEqual(tagsOf(SN_TAXES));
  });

  test('the self-delivery tax keeps its French label and description', () => {
    expect(byXmlid(SN_TAXES, 'tva_sale_18_sd')).toMatchObject({
      name: { en_US: '0% SD', fr_FR: '0% Livraison à soi-meme' },
      description: { en_US: '0% Self Delivery', fr_FR: '0 LASM' },
    });
  });

  test('the association chart uses syscebnl accounts and positions', () => {
    expect(byXmlid(SN_SYSCEBNL_TAXES, 'syscebnl_tva_sale_18').repartitionLines[1]).toMatchObject({
      accountXmlid: 'syscebnl_443',
      tagNames: ['tax_sale_18'],
    });
    expect(
      byXmlid(SN_SYSCEBNL_TAXES, 'syscebnl_tva_purchase_18').repartitionLines[1],
    ).toMatchObject({
      accountXmlid: 'syscebnl_445',
      tagNames: ['tax_purchase'],
    });
    expect(
      SN_SYSCEBNL_TAXES.every((tax) =>
        tax.fiscalPositionXmlids.every((xmlid) => xmlid.startsWith('syscebnl_')),
      ),
    ).toBe(true);
  });
});
