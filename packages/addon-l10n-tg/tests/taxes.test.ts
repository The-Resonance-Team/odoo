import { describe, expect, test } from 'bun:test';

import { TG_CHART, TG_SYSCEBNL_CHART, type TgTaxRow } from '@odoo/addon-l10n-tg';

const byXmlid = (taxes: readonly TgTaxRow[]): Map<string, TgTaxRow> =>
  new Map(taxes.map((tax) => [tax.xmlid, tax]));

const taxOf = (taxes: readonly TgTaxRow[], xmlid: string): TgTaxRow => {
  const found = byXmlid(taxes).get(xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

const baseInvoiceTags = (tax: TgTaxRow): readonly string[] =>
  tax.repartitionLines
    .filter((line) => line.repartitionType === 'base' && line.documentType === 'invoice')
    .flatMap((line) => line.tagNames);

const taxInvoiceAccounts = (tax: TgTaxRow): readonly (string | null)[] =>
  tax.repartitionLines
    .filter((line) => line.repartitionType === 'tax' && line.documentType === 'invoice')
    .map((line) => line.accountXmlid);

const distinctTags = (taxes: readonly TgTaxRow[]): readonly string[] =>
  [
    ...new Set(taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
  ].sort();

describe('TG tax bundle (account.tax-*.csv)', () => {
  test('counts: 11 taxes and 44 repartition lines per chart', () => {
    for (const chart of [TG_CHART, TG_SYSCEBNL_CHART]) {
      expect(chart.taxes).toHaveLength(11);
      expect(chart.taxes.flatMap((tax) => tax.repartitionLines)).toHaveLength(44);
      for (const tax of chart.taxes) expect(tax.repartitionLines).toHaveLength(4);
    }
  });

  test('the 18% family is 5 taxes and the 0% family 6, with exact amounts', () => {
    for (const chart of [TG_CHART, TG_SYSCEBNL_CHART]) {
      expect(chart.taxes.filter((tax) => tax.amount === '18.0')).toHaveLength(5);
      expect(chart.taxes.filter((tax) => tax.amount === '0.0')).toHaveLength(6);
      // Empty amount_type cells: Odoo's default 'percent' applies.
      expect(chart.taxes.filter((tax) => tax.amountType === null).map((tax) => tax.amount)).toEqual(
        ['0.0', '0.0', '0.0', '0.0', '0.0', '0.0'],
      );
      expect(chart.taxes.filter((tax) => tax.amountType === 'percent')).toHaveLength(5);
    }
  });

  test('three taxes are inactive and the 18% ones use the 18% group', () => {
    const tg = byXmlid(TG_CHART.taxes);
    expect(TG_CHART.taxes.filter((tax) => !tax.active).map((tax) => tax.xmlid)).toEqual([
      'tva_sale_18_pm',
      'tva_sale_18_sd',
      'tva_non_imposable_0',
    ]);
    expect(
      TG_CHART.taxes.filter((tax) => tax.taxGroupXmlid === 'tax_group_18').map((tax) => tax.xmlid),
    ).toEqual([
      'tva_sale_18',
      'tva_sale_18_pm',
      'tva_sale_18_sd',
      'tva_purchase_good_18',
      'tva_purchase_assets_18',
    ]);
    expect(tg.get('tva_export_0')?.taxGroupXmlid).toBe('tax_group_0');
  });

  test('the 14 distinct repartition tags are the same in both charts', () => {
    expect(distinctTags(TG_CHART.taxes)).toEqual([
      'TG_10',
      'TG_13',
      'TG_14',
      'TG_15',
      'TG_18',
      'TG_18_Base',
      'TG_19',
      'TG_19_base',
      'TG_3',
      'TG_4',
      'TG_5',
      'TG_7',
      'TG_8',
      'TG_9',
    ]);
    expect(distinctTags(TG_SYSCEBNL_CHART.taxes)).toEqual(distinctTags(TG_CHART.taxes));
  });

  test('pins the base invoice tag of every TG tax, in CSV order', () => {
    expect(TG_CHART.taxes.map((tax) => [tax.xmlid, baseInvoiceTags(tax)])).toEqual([
      ['tva_sale_18', ['TG_7']],
      ['tva_sale_18_pm', ['TG_8']],
      ['tva_sale_18_sd', ['TG_9']],
      ['tva_purchase_good_18', ['TG_18_Base']],
      ['tva_purchase_assets_18', ['TG_19_base']],
      ['tva_export_0', ['TG_10']],
      ['tva_export_exempt_0', ['TG_5']],
      ['tva_import_0', []],
      ['tva_non_imposable_0', ['TG_4']],
      ['tva_exempt_0', ['TG_3']],
      ['tva_purchase_exempt_0', []],
    ]);
  });

  test('tax repartition accounts: sale 4431, purchase goods 4452, assets 4451', () => {
    expect(taxInvoiceAccounts(taxOf(TG_CHART.taxes, 'tva_sale_18'))).toEqual(['pcg_4431']);
    expect(taxInvoiceAccounts(taxOf(TG_CHART.taxes, 'tva_purchase_good_18'))).toEqual(['pcg_4452']);
    expect(taxInvoiceAccounts(taxOf(TG_CHART.taxes, 'tva_purchase_assets_18'))).toEqual([
      'pcg_4451',
    ]);
    expect(taxInvoiceAccounts(taxOf(TG_CHART.taxes, 'tva_export_0'))).toEqual([null]);
    expect(taxInvoiceAccounts(taxOf(TG_SYSCEBNL_CHART.taxes, 'syscebnl_tva_sale_18'))).toEqual([
      'syscebnl_443',
    ]);
    expect(
      taxInvoiceAccounts(taxOf(TG_SYSCEBNL_CHART.taxes, 'syscebnl_tva_purchase_good_18')),
    ).toEqual(['syscebnl_445']);
    expect(
      taxInvoiceAccounts(taxOf(TG_SYSCEBNL_CHART.taxes, 'syscebnl_tva_purchase_assets_18')),
    ).toEqual(['syscebnl_445']);
  });

  test('fiscal position links: 8 taxes on National, 3 on International', () => {
    for (const chart of [TG_CHART, TG_SYSCEBNL_CHART]) {
      const national = chart.fiscalPositions[0]?.xmlid;
      const international = chart.fiscalPositions[1]?.xmlid;
      expect(
        chart.taxes.filter((tax) => tax.fiscalPositionXmlids.includes(national ?? '')),
      ).toHaveLength(8);
      expect(
        chart.taxes.filter((tax) => tax.fiscalPositionXmlids.includes(international ?? '')),
      ).toHaveLength(3);
      expect(chart.taxes.flatMap((tax) => tax.fiscalPositionXmlids)).toHaveLength(11);
    }
  });

  test('the export and import taxes replace exactly the domestic taxes', () => {
    const replacements = TG_CHART.taxes
      .filter((tax) => tax.originalTaxXmlids.length > 0)
      .map((tax) => [tax.xmlid, tax.originalTaxXmlids]);
    expect(replacements).toEqual([
      ['tva_export_0', ['tva_sale_18']],
      ['tva_export_exempt_0', ['tva_exempt_0']],
      ['tva_import_0', ['tva_purchase_assets_18', 'tva_purchase_good_18']],
    ]);
    expect(
      TG_SYSCEBNL_CHART.taxes
        .filter((tax) => tax.originalTaxXmlids.length > 0)
        .map((tax) => [tax.xmlid, tax.originalTaxXmlids]),
    ).toEqual([
      ['syscebnl_tva_export_0', ['syscebnl_tva_sale_18']],
      ['syscebnl_tva_export_exempt_0', ['syscebnl_tva_exempt_0']],
      [
        'syscebnl_tva_import_0',
        ['syscebnl_tva_purchase_good_18', 'syscebnl_tva_purchase_assets_18'],
      ],
    ]);
  });

  test('the syscebnl taxes mirror the tg ones with prefixed xmlids', () => {
    TG_CHART.taxes.forEach((tg, index) => {
      const syscebnl = TG_SYSCEBNL_CHART.taxes[index];
      if (!syscebnl) throw new Error('missing syscebnl mirror');
      expect(syscebnl.xmlid).toBe(`syscebnl_${tg.xmlid}`);
      expect(syscebnl.name).toEqual(tg.name);
      expect(syscebnl.description).toEqual(tg.description);
      expect(syscebnl.active).toBe(tg.active);
      expect(syscebnl.amount).toBe(tg.amount);
      expect(syscebnl.amountType).toBe(tg.amountType);
      expect(syscebnl.typeTaxUse).toBe(tg.typeTaxUse);
      expect(syscebnl.taxGroupXmlid).toBe(`syscebnl_${tg.taxGroupXmlid}`);
      expect(syscebnl.fiscalPositionXmlids).toEqual(
        tg.fiscalPositionXmlids.map((xmlid) => `syscebnl_${xmlid}`),
      );
      // The syscebnl import tax lists its two replaced taxes in the
      // opposite CSV order, so compare the sets.
      expect([...syscebnl.originalTaxXmlids].sort()).toEqual(
        tg.originalTaxXmlids.map((xmlid) => `syscebnl_${xmlid}`).sort(),
      );
      expect(syscebnl.repartitionLines.map((line) => line.tagNames)).toEqual(
        tg.repartitionLines.map((line) => line.tagNames),
      );
      expect(syscebnl.repartitionLines.map((line) => line.documentType)).toEqual(
        tg.repartitionLines.map((line) => line.documentType),
      );
    });
  });
});
