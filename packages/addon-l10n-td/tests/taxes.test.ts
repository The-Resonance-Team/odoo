import { describe, expect, test } from 'bun:test';

import {
  TD_FISCAL_POSITIONS,
  TD_SYSCEBNL_FISCAL_POSITIONS,
  TD_SYSCEBNL_TAX_GROUPS,
  TD_SYSCEBNL_TAXES,
  TD_TAX_GROUPS,
  TD_TAXES,
  taxTagNames,
  type TdFiscalPosition,
  type TdTax,
  type TdTaxGroup,
} from '@odoo/addon-l10n-td';

const byXmlid = (rows: readonly TdTax[]): Map<string, TdTax> =>
  new Map(rows.map((row) => [row.xmlid, row]));

const tax = (xmlid: string): TdTax => {
  const found = byXmlid(TD_TAXES).get(xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

/** Every field of a tax except the translatable texts, as compact strings. */
const summary = (row: TdTax) => ({
  xmlid: row.xmlid,
  amount: row.amount,
  amountType: row.amountType,
  use: row.typeTaxUse,
  group: row.taxGroupXmlid,
  fiscalPositions: row.fiscalPositionXmlids,
  originalTaxes: row.originalTaxXmlids,
  repartition: row.repartitionLines.map(
    (line) =>
      `${line.repartitionType}/${line.documentType}:${line.tagNames.join('+') || '-'}${
        line.accountXmlid ? `@${line.accountXmlid}` : ''
      }`,
  ),
});

const texts = (row: TdTax) => [
  row.xmlid,
  row.name.en_US ?? null,
  row.name.fr_FR ?? null,
  row.description?.en_US ?? null,
  row.description?.fr_FR ?? null,
];

describe('l10n_td tax bundle (account.tax-td.csv)', () => {
  test('has the eight taxes of the CSV in file order', () => {
    expect(TD_TAXES.map((row) => row.xmlid)).toEqual([
      'tva_sale_18',
      'tva_purchase_18',
      'tva_sale_9',
      'tva_purchase_9',
      'tva_export_0',
      'tva_import_0',
      'tva_exempt_0',
      'tva_purchase_exempt_0',
    ]);
    expect(TD_SYSCEBNL_TAXES).toHaveLength(8);
  });

  test('pins amount, group, fiscal position and repartition data from the CSV', () => {
    expect(TD_TAXES.map(summary)).toEqual([
      {
        xmlid: 'tva_sale_18',
        amount: '18.0',
        amountType: 'percent',
        use: 'sale',
        group: 'tax_group_18',
        fiscalPositions: ['fiscal_position_template_1'],
        originalTaxes: [],
        repartition: [
          'base/invoice:base_18',
          'tax/invoice:tax_18@pcg_4431',
          'base/refund:base_18',
          'tax/refund:tax_18@pcg_4431',
        ],
      },
      {
        xmlid: 'tva_purchase_18',
        amount: '18.0',
        amountType: 'percent',
        use: 'purchase',
        group: 'tax_group_18',
        fiscalPositions: ['fiscal_position_template_1'],
        originalTaxes: [],
        repartition: [
          'base/invoice:purc_base',
          'tax/invoice:purc_tax@pcg_4452',
          'base/refund:purc_base',
          'tax/refund:purc_tax@pcg_4452',
        ],
      },
      {
        xmlid: 'tva_sale_9',
        amount: '9.0',
        amountType: 'percent',
        use: 'sale',
        group: 'tax_group_9',
        fiscalPositions: ['fiscal_position_template_1'],
        originalTaxes: [],
        repartition: [
          'base/invoice:base_9',
          'tax/invoice:tax_9@pcg_4431',
          'base/refund:base_9',
          'tax/refund:tax_9@pcg_4431',
        ],
      },
      {
        xmlid: 'tva_purchase_9',
        amount: '9.0',
        amountType: 'percent',
        use: 'purchase',
        group: 'tax_group_9',
        fiscalPositions: ['fiscal_position_template_1'],
        originalTaxes: [],
        repartition: [
          'base/invoice:purc_base',
          'tax/invoice:purc_tax@pcg_4452',
          'base/refund:purc_base',
          'tax/refund:purc_tax@pcg_4452',
        ],
      },
      {
        xmlid: 'tva_export_0',
        amount: '0.0',
        amountType: 'percent',
        use: 'sale',
        group: 'tax_group_0',
        fiscalPositions: ['fiscal_position_template_2'],
        originalTaxes: ['tva_sale_9', 'tva_sale_18'],
        repartition: ['base/invoice:export', 'tax/invoice:-', 'base/refund:export', 'tax/refund:-'],
      },
      {
        xmlid: 'tva_import_0',
        amount: '0.0',
        amountType: 'percent',
        use: 'purchase',
        group: 'tax_group_0',
        fiscalPositions: ['fiscal_position_template_2'],
        originalTaxes: ['tva_purchase_9', 'tva_purchase_18'],
        repartition: [
          'base/invoice:import_base',
          'tax/invoice:-',
          'base/refund:import_base',
          'tax/refund:-',
        ],
      },
      {
        xmlid: 'tva_exempt_0',
        amount: '0.0',
        amountType: 'percent',
        use: 'sale',
        group: 'tax_group_0',
        fiscalPositions: ['fiscal_position_template_1'],
        originalTaxes: [],
        repartition: [
          'base/invoice:sale_exempt',
          'tax/invoice:-',
          'base/refund:sale_exempt',
          'tax/refund:-',
        ],
      },
      {
        xmlid: 'tva_purchase_exempt_0',
        amount: '0.0',
        amountType: 'percent',
        use: 'purchase',
        group: 'tax_group_0',
        fiscalPositions: ['fiscal_position_template_1'],
        originalTaxes: [],
        repartition: [
          'base/invoice:purc_exempt',
          'tax/invoice:-',
          'base/refund:purc_exempt',
          'tax/refund:-',
        ],
      },
    ]);
  });

  test('pins names and the French descriptions of the 0% taxes', () => {
    expect(TD_TAXES.map(texts)).toEqual([
      ['tva_sale_18', '18%', null, null, null],
      ['tva_purchase_18', '18%', null, null, null],
      ['tva_sale_9', '9%', null, null, null],
      ['tva_purchase_9', '9%', null, null, null],
      ['tva_export_0', '0% EX', null, '0% (export)', '0% (exportation)'],
      ['tva_import_0', '0% EX', null, '0% (import)', '0% (importation)'],
      ['tva_exempt_0', '0%', null, '0% (exempt)', '0% (exonéré)'],
      ['tva_purchase_exempt_0', '0%', null, '0% (exempt)', '0% (exonéré)'],
    ]);
    expect(tax('tva_export_0').name).toEqual({ en_US: '0% EX' });
  });

  test('every tax has four repartition lines: invoice/refund base then tax', () => {
    for (const row of [...TD_TAXES, ...TD_SYSCEBNL_TAXES]) {
      expect(
        row.repartitionLines.map((line) => `${line.repartitionType}/${line.documentType}`),
      ).toEqual(['base/invoice', 'tax/invoice', 'base/refund', 'tax/refund']);
    }
  });

  test('every internal reference resolves inside its own bundle', () => {
    const check = (
      taxes: readonly TdTax[],
      groups: readonly TdTaxGroup[],
      positions: readonly TdFiscalPosition[],
    ): void => {
      const taxIds = new Set(taxes.map((row) => row.xmlid));
      const groupIds = new Set(groups.map((row) => row.xmlid));
      const positionIds = new Set(positions.map((row) => row.xmlid));
      for (const row of taxes) {
        expect(groupIds.has(row.taxGroupXmlid)).toBe(true);
        for (const position of row.fiscalPositionXmlids)
          expect(positionIds.has(position)).toBe(true);
        for (const original of row.originalTaxXmlids) expect(taxIds.has(original)).toBe(true);
      }
    };
    check(TD_TAXES, TD_TAX_GROUPS, TD_FISCAL_POSITIONS);
    check(TD_SYSCEBNL_TAXES, TD_SYSCEBNL_TAX_GROUPS, TD_SYSCEBNL_FISCAL_POSITIONS);
  });

  test('the tax tag names are the ten declared by the repartition lines', () => {
    expect(taxTagNames(TD_TAXES)).toEqual([
      'base_18',
      'tax_18',
      'purc_base',
      'purc_tax',
      'base_9',
      'tax_9',
      'export',
      'import_base',
      'sale_exempt',
      'purc_exempt',
    ]);
    expect(taxTagNames(TD_SYSCEBNL_TAXES)).toEqual(taxTagNames(TD_TAXES));
  });

  test('pins the tax groups and fiscal positions', () => {
    expect(TD_TAX_GROUPS).toEqual([
      { xmlid: 'tax_group_0', name: { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' } },
      { xmlid: 'tax_group_9', name: { en_US: 'VAT 9%', fr_FR: 'T.V.A. 9%' } },
      { xmlid: 'tax_group_18', name: { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' } },
    ]);
    expect(TD_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        countryRef: 'base.td',
      },
      {
        xmlid: 'fiscal_position_template_2',
        sequence: 3,
        name: { en_US: 'International' },
        autoApply: true,
        vatRequired: false,
        countryRef: null,
      },
    ]);
    expect(TD_SYSCEBNL_TAX_GROUPS.map((row) => row.xmlid)).toEqual([
      'syscebnl_tax_group_0',
      'syscebnl_tax_group_9',
      'syscebnl_tax_group_18',
    ]);
    expect(TD_SYSCEBNL_FISCAL_POSITIONS.map((row) => row.xmlid)).toEqual([
      'syscebnl_fiscal_position_template_1',
      'syscebnl_fiscal_position_template_2',
    ]);
  });
});
