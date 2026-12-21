import { describe, expect, test } from 'bun:test';

import {
  ET_ACCOUNTS,
  ET_COUNTRY_CODE,
  ET_TAG_NAMES,
  ET_TAXES,
  ET_TAX_GROUPS,
  etBundleCounts,
  type EtTaxBundleRow,
} from '@odoo/addon-l10n-et';

const tax = (xmlid: string): EtTaxBundleRow => {
  const row = ET_TAXES.find((candidate) => candidate.xmlid === xmlid);
  if (!row) throw new Error(`missing tax ${xmlid}`);
  return row;
};

const repartition = (row: EtTaxBundleRow) =>
  row.repartitionLines.map((line) => [
    line.repartitionType,
    line.documentType,
    line.tagNames,
    line.accountXmlid,
  ]);

describe('ET chart bundle (pinned odoo-old 67611077d3ee)', () => {
  test('carries the source census', () => {
    expect(etBundleCounts()).toEqual({
      accounts: 100,
      taxGroups: 5,
      taxes: 13,
      repartitionLines: 52,
      tagNames: 20,
    });
  });

  test('tax groups are the five VAT and withholding groups', () => {
    expect(ET_TAX_GROUPS.map((group) => [group.xmlid, group.name, group.countryCode])).toEqual([
      ['tax_group_vat_0', 'VAT 0%', ET_COUNTRY_CODE],
      ['tax_group_vat_15', 'VAT 15%', ET_COUNTRY_CODE],
      ['tax_group_withh_2', 'Withholding 2%', ET_COUNTRY_CODE],
      ['tax_group_withh_15', 'Withholding 15%', ET_COUNTRY_CODE],
      ['tax_group_withh_35', 'Withholding 35%', ET_COUNTRY_CODE],
    ]);
  });

  test('tax amounts, amount type, use and group come from the CSV', () => {
    expect(
      ET_TAXES.map((row) => [
        row.xmlid,
        row.amount,
        row.amountType,
        row.typeTaxUse,
        row.taxGroupXmlid,
      ]),
    ).toEqual([
      ['id_tax03', '15.0', 'percent', 'sale', 'tax_group_vat_15'],
      ['id_tax04', '0.0', 'percent', 'sale', 'tax_group_vat_0'],
      ['id_tax06', '0.0', 'percent', 'sale', 'tax_group_vat_0'],
      ['id_tax11', '0.0', 'percent', 'sale', 'tax_group_vat_0'],
      ['id_tax02', '-2.0', 'percent', 'sale', 'tax_group_withh_2'],
      ['id_tax13', '-35.0', 'percent', 'sale', 'tax_group_withh_35'],
      ['id_tax14', '-15.0', 'percent', 'sale', 'tax_group_withh_15'],
      ['id_tax08', '15.0', 'percent', 'purchase', 'tax_group_vat_15'],
      ['id_tax07', '0.0', 'percent', 'purchase', 'tax_group_vat_0'],
      ['id_tax10', '0.0', 'percent', 'purchase', 'tax_group_vat_0'],
      ['id_tax09', '0.0', 'percent', 'purchase', 'tax_group_vat_0'],
      ['id_tax05', '-2.0', 'percent', 'purchase', 'tax_group_withh_2'],
      ['id_tax12', '-35.0', 'percent', 'purchase', 'tax_group_withh_35'],
    ]);
  });

  test('the withholding VAT taxes are price-excluded', () => {
    expect(
      ET_TAXES.filter((row) => row.priceIncludeOverride !== null).map((row) => row.xmlid),
    ).toEqual(['id_tax02', 'id_tax13', 'id_tax14']);
    expect(
      ET_TAXES.filter((row) => row.priceIncludeOverride !== null).every(
        (row) => row.priceIncludeOverride === 'tax_excluded',
      ),
    ).toBe(true);
    expect(ET_TAXES.every((row) => row.fiscalPositionXmlids.length === 0)).toBe(true);
    expect(ET_TAXES.every((row) => row.originalTaxXmlids.length === 0)).toBe(true);
  });

  test('the 15% sale tax repartition is transcribed line by line', () => {
    expect(repartition(tax('id_tax03'))).toEqual([
      ['base', 'invoice', ['Taxable Sales VAT Rated 15%'], null],
      ['tax', 'invoice', ['Sales VAT Rated 15%'], 'l10n_et3007'],
      ['base', 'refund', ['Taxable Sales VAT Rated 15%'], null],
      ['tax', 'refund', ['Sales VAT Rated 15%'], 'l10n_et3007'],
    ]);
  });

  test('the 2% sales withholding posts to the withholding payable account', () => {
    const row = tax('id_tax02');
    expect(row.name).toBe('2% WH');
    expect(row.description).toBe('Withholding 2% rated sales');
    expect(row.invoiceLabel).toBe('tax02');
    expect(repartition(row)).toEqual([
      ['base', 'invoice', ['Taxable 2% Withholding on Sales'], null],
      ['tax', 'invoice', ['2% Withheld on Sales'], 'l10n_et3006'],
      ['base', 'refund', ['Taxable 2% Withholding on Sales'], null],
      ['tax', 'refund', ['2% Withheld on Sales'], 'l10n_et3006'],
    ]);
    expect(tax('id_tax13').repartitionLines[1].accountXmlid).toBe('l10n_et3006');
    expect(tax('id_tax14').repartitionLines[1].accountXmlid).toBe('l10n_et3006');
  });

  test('the 0% taxes keep their tags and post no tax account', () => {
    expect(repartition(tax('id_tax04'))).toEqual([
      ['base', 'invoice', ['Taxable Sales VAT Rated 0%'], null],
      ['tax', 'invoice', [], null],
      ['base', 'refund', ['Taxable Sales VAT Rated 0%'], null],
      ['tax', 'refund', [], null],
    ]);
    expect(
      ET_TAXES.filter((row) => row.amount === '0.0').every(
        (row) => row.repartitionLines[1].tagNames.length === 0,
      ),
    ).toBe(true);
  });

  test('accounts keep the CSV id, code and reconcile values', () => {
    expect(ET_ACCOUNTS).toHaveLength(100);
    expect(ET_ACCOUNTS[0]).toEqual({
      xmlid: 'l10n_et1100',
      code: '1100',
      name: 'Sales of Goods and Services',
      accountType: 'income',
      reconcile: false,
    });
    // The CSV has ids that do not match their code; both are kept verbatim.
    expect(
      ET_ACCOUNTS.filter((row) => row.xmlid.slice('l10n_et'.length) !== row.code).map((row) => [
        row.xmlid,
        row.code,
      ]),
    ).toEqual([
      ['l10n_et2274', '2254'],
      ['l10n_et4001', '4010'],
      ['l10n_et4004', '4020'],
      ['l10n_et6435', '1200'],
      ['l10n_et6436', '6260'],
    ]);
    expect(ET_ACCOUNTS.filter((row) => row.reconcile).map((row) => row.xmlid)).toEqual([
      'l10n_et2201',
      'l10n_et2202',
      'l10n_et2203',
      'l10n_et2204',
      'l10n_et2211',
      'l10n_et2215',
      'l10n_et3001',
      'l10n_et3002',
      'l10n_et3003',
      'l10n_et3004',
    ]);
  });

  test('the tag inventory is the distinct repartition tag names', () => {
    const distinct = new Set(
      ET_TAXES.flatMap((row) => row.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect(new Set(ET_TAG_NAMES)).toEqual(distinct);
    expect(ET_TAG_NAMES).toHaveLength(20);
  });
});
