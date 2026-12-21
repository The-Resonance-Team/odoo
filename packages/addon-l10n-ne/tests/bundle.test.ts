import { describe, expect, test } from 'bun:test';

import {
  NE_FISCAL_POSITIONS,
  NE_SYSCEBNL_FISCAL_POSITIONS,
  NE_SYSCEBNL_TAX_GROUPS,
  NE_SYSCEBNL_TAXES,
  NE_TAXES,
  NE_TAX_GROUPS,
  NE_TAX_TAG_NAMES,
  type NeTaxRow,
} from '@odoo/addon-l10n-ne';

const byXmlid = (taxes: readonly NeTaxRow[], xmlid: string): NeTaxRow => {
  const found = taxes.find((tax) => tax.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

describe('NE chart data (pinned odoo-old 67611077d3ee)', () => {
  test('pins the CSV counts: 2 groups, 2 positions, 10 taxes and 46 lines per chart', () => {
    for (const taxes of [NE_TAXES, NE_SYSCEBNL_TAXES]) {
      expect(taxes).toHaveLength(10);
      expect(taxes.reduce((n, tax) => n + tax.repartitionLines.length, 0)).toBe(46);
    }
    expect(NE_TAX_GROUPS).toHaveLength(2);
    expect(NE_SYSCEBNL_TAX_GROUPS).toHaveLength(2);
    expect(NE_FISCAL_POSITIONS).toHaveLength(2);
    expect(NE_SYSCEBNL_FISCAL_POSITIONS).toHaveLength(2);
    expect(NE_TAX_TAG_NAMES).toHaveLength(11);
  });

  test('tax groups keep the English and French CSV names', () => {
    expect(NE_TAX_GROUPS.map((group) => [group.xmlid, group.name])).toEqual([
      ['tax_group_0', { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' }],
      ['tax_group_19', { en_US: 'VAT 19%', fr_FR: 'T.V.A. 19%' }],
    ]);
    expect(NE_SYSCEBNL_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'syscebnl_tax_group_0',
      'syscebnl_tax_group_19',
    ]);
  });

  test('fiscal positions keep the CSV sequence and country', () => {
    // l10n_ne/data/template/account.fiscal.position-ne.csv:2-3
    expect(
      NE_FISCAL_POSITIONS.map((position) => [
        position.xmlid,
        position.sequence,
        position.autoApply,
        position.vatRequired,
        position.countryCode,
      ]),
    ).toEqual([
      ['fiscal_position_template_1', 1, true, false, 'NE'],
      ['fiscal_position_template_2', 3, true, false, null],
    ]);
  });

  test('the 19% goods sale tax has four repartition lines', () => {
    // account.tax-ne.csv:2-5
    const tax = byXmlid(NE_TAXES, 'tva_sale_19');
    expect(tax.amount).toBe('19.0');
    expect(tax.amountType).toBe('percent');
    expect(tax.typeTaxUse).toBe('sale');
    expect(tax.name).toEqual({ en_US: '19% G' });
    expect(tax.description).toEqual({ en_US: '19% goods', fr_FR: '19% biens' });
    expect(
      tax.repartitionLines.map((line) => [
        line.repartitionType,
        line.documentType,
        line.tagNames.join('|'),
        line.accountXmlid,
      ]),
    ).toEqual([
      ['base', 'invoice', 'NE_1', null],
      ['tax', 'invoice', 'NE_8', 'pcg_4431'],
      ['base', 'refund', 'NE_1', null],
      ['tax', 'refund', 'NE_8', 'pcg_4431'],
    ]);
  });

  test('self-delivery adds the -100% deductible tax lines', () => {
    // account.tax-ne.csv:10-15
    const tax = byXmlid(NE_TAXES, 'tva_sale_self_19');
    expect(tax.typeTaxUse).toBe('none');
    expect(tax.repartitionLines).toHaveLength(6);
    expect(
      tax.repartitionLines
        .filter((line) => line.factorPercent === '-100')
        .map((line) => [
          line.repartitionType,
          line.documentType,
          line.tagNames.join('|'),
          line.accountXmlid,
        ]),
    ).toEqual([
      ['tax', 'invoice', 'NE_16', 'pcg_4452'],
      ['tax', 'refund', 'NE_16', 'pcg_4452'],
    ]);
  });

  test('export and import taxes replace domestic taxes', () => {
    // account.tax-ne.csv:30-46
    expect(byXmlid(NE_TAXES, 'tva_export_0').amount).toBe('0.0');
    expect(byXmlid(NE_TAXES, 'tva_export_0').fiscalPositionXmlids).toEqual([
      'fiscal_position_template_2',
    ]);
    expect(byXmlid(NE_TAXES, 'tva_export_0').originalTaxXmlids).toEqual([
      'tva_sale_19',
      'tva_sale_service_19',
    ]);
    expect(byXmlid(NE_TAXES, 'tva_import_19').originalTaxXmlids).toEqual(['tva_purchase_19']);
    expect(byXmlid(NE_TAXES, 'tva_import_invest_19').originalTaxXmlids).toEqual([
      'tva_purchase_invest_19',
    ]);
  });

  test('the syscebnl export tax keeps the CSV replacement order', () => {
    expect(byXmlid(NE_SYSCEBNL_TAXES, 'syscebnl_tva_export_0').originalTaxXmlids).toEqual([
      'syscebnl_tva_sale_service_19',
      'syscebnl_tva_sale_19',
    ]);
  });

  test('every reference resolves inside its chart', () => {
    for (const [taxes, groups, positions] of [
      [NE_TAXES, NE_TAX_GROUPS, NE_FISCAL_POSITIONS],
      [NE_SYSCEBNL_TAXES, NE_SYSCEBNL_TAX_GROUPS, NE_SYSCEBNL_FISCAL_POSITIONS],
    ] as const) {
      const taxXmlids = new Set(taxes.map((tax) => tax.xmlid));
      const groupXmlids = new Set(groups.map((group) => group.xmlid));
      const positionXmlids = new Set(positions.map((position) => position.xmlid));
      for (const tax of taxes) {
        if (tax.taxGroupXmlid) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
        for (const position of tax.fiscalPositionXmlids) {
          expect(positionXmlids.has(position)).toBe(true);
        }
        for (const original of tax.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
      }
    }
  });

  test('both charts use the same NE report tags', () => {
    const tagsOf = (taxes: readonly NeTaxRow[]): string[] =>
      [
        ...new Set(taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
      ].sort();
    expect(tagsOf(NE_TAXES)).toEqual([...NE_TAX_TAG_NAMES]);
    expect(tagsOf(NE_SYSCEBNL_TAXES)).toEqual([...NE_TAX_TAG_NAMES]);
  });
});
