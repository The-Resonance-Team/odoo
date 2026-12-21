import { describe, expect, test } from 'bun:test';

import {
  BG_ACCOUNTS,
  BG_FISCAL_POSITIONS,
  BG_TAG_NAMES,
  BG_TAXES,
  BG_TAX_GROUPS,
  verifyBgBundle,
} from '@odoo/addon-l10n-bg';

const account = (xmlid: string) => {
  const row = BG_ACCOUNTS.find((candidate) => candidate.xmlid === xmlid);
  if (!row) throw new Error(`missing account ${xmlid}`);
  return row;
};
const tax = (xmlid: string) => {
  const row = BG_TAXES.find((candidate) => candidate.xmlid === xmlid);
  if (!row) throw new Error(`missing tax ${xmlid}`);
  return row;
};

describe('BG chart and tax bundle (pinned odoo-old l10n_bg)', () => {
  test('pins the template counts', () => {
    expect(BG_ACCOUNTS).toHaveLength(332);
    expect(BG_TAX_GROUPS).toHaveLength(3);
    expect(BG_TAXES).toHaveLength(25);
    expect(BG_TAXES.reduce((total, row) => total + row.repartitionLines.length, 0)).toBe(112);
    expect(BG_FISCAL_POSITIONS).toHaveLength(4);
    expect(BG_TAG_NAMES).toHaveLength(20);
  });

  test('verifyBgBundle resolves every reference and returns the counts', () => {
    expect(verifyBgBundle()).toEqual({
      accounts: 332,
      taxGroups: 3,
      taxes: 25,
      repartitionLines: 112,
      fiscalPositions: 4,
      tagNames: 20,
      reportColumns: 1,
      reportLines: 40,
      reportExpressions: 32,
    });
  });

  test('the three tax groups are Bulgarian and translated', () => {
    expect(
      BG_TAX_GROUPS.map((group) => [
        group.xmlid,
        group.countryCode,
        group.name.en_US,
        group.name.bg_BG,
      ]),
    ).toEqual([
      ['tax_group_vat_20', 'BG', '20% VAT', '20% ДДС'],
      ['tax_group_vat_9', 'BG', '9% VAT', '9% ДДС'],
      ['tax_group_vat_0', 'BG', '0% VAT', '0% ДДС'],
    ]);
  });

  test('accounts keep the CSV code, type, flags and translation', () => {
    expect(account('l10n_bg_4532')).toMatchObject({
      code: '4532',
      accountType: 'liability_current',
      reconcile: false,
      nonTrade: null,
      name: { en_US: 'Vat sales', bg_BG: 'Ддс продажби' },
    });
    expect(account('l10n_bg_411')).toMatchObject({
      code: '411',
      accountType: 'asset_receivable',
      reconcile: true,
    });
    expect(account('l10n_bg_101')).toMatchObject({ code: '101', accountType: 'equity' });
    expect(account('l10n_bg_791001')).toMatchObject({
      code: '791001',
      accountType: 'income_other',
    });
  });

  test('the 20% sale tax keeps its four repartition lines and tags', () => {
    expect(tax('l10n_bg_sale_vat_20')).toMatchObject({
      sequence: 101,
      amount: '20.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_vat_20',
      active: null,
      name: { en_US: '20%' },
      description: { en_US: '20% VAT', bg_BG: '20% ДДС' },
    });
    expect(
      tax('l10n_bg_sale_vat_20').repartitionLines.map((line) => [
        line.factorPercent,
        line.repartitionType,
        line.documentType,
        line.tagNames,
        line.accountXmlid,
      ]),
    ).toEqual([
      [100, 'base', 'invoice', ['11'], null],
      [100, 'tax', 'invoice', ['21'], 'l10n_bg_4532'],
      [100, 'base', 'refund', ['11'], null],
      [100, 'tax', 'refund', ['21'], 'l10n_bg_4532'],
    ]);
  });

  test('a purchase tax keeps its full credit and negative correction lines', () => {
    expect(
      tax('l10n_bg_purchase_vat_20_ftc_exempt')
        .repartitionLines.slice(0, 3)
        .map((line) => [
          line.factorPercent,
          line.repartitionType,
          line.tagNames,
          line.accountXmlid,
        ]),
    ).toEqual([
      [100, 'base', ['19rc', '31'], null],
      [100, 'tax', ['41'], 'l10n_bg_4531'],
      [-100, 'tax', ['22'], 'l10n_bg_4532'],
    ]);
  });

  test('inactive taxes are exactly the CSV active=False rows', () => {
    expect(BG_TAXES.filter((row) => row.active === false).map((row) => row.xmlid)).toEqual([
      'l10n_bg_sale_vat_20_remote',
      'l10n_bg_sale_vat_20_personal',
      'l10n_bg_sale_vat_9_personal',
      'l10n_bg_sale_vat_0_140',
      'l10n_bg_sale_vat_0_21',
      'l10n_bg_sale_vat_0_tri',
      'l10n_bg_purchase_vat_20_ftc_82',
      'l10n_bg_purchase_vat_20_ptc_82',
      'l10n_bg_purchase_vat_0_tri',
    ]);
  });

  test('taxes restricted to fiscal positions name rows of the bundle', () => {
    expect(tax('l10n_bg_sale_vat_20').fiscalPositionXmlids).toEqual([
      'fiscal_position_bg_private_eu',
      'fiscal_position_template_dom',
    ]);
    const positionXmlids = new Set(BG_FISCAL_POSITIONS.map((row) => row.xmlid));
    for (const row of BG_TAXES) {
      for (const position of row.fiscalPositionXmlids)
        expect(positionXmlids.has(position)).toBe(true);
    }
  });

  test('the fiscal positions keep sequence, country, group and VAT requirement', () => {
    expect(
      BG_FISCAL_POSITIONS.map((position) => [
        position.xmlid,
        position.sequence,
        position.countryXmlid,
        position.countryGroupXmlid,
        position.vatRequired,
        position.autoApply,
      ]),
    ).toEqual([
      ['fiscal_position_template_dom', 10, 'base.bg', null, false, true],
      ['fiscal_position_bg_private_eu', 30, null, 'account.europe_vat', false, true],
      ['fiscal_position_template_in_eu', 20, null, 'account.europe_vat', true, true],
      ['fiscal_position_template_out_eu', 40, null, null, false, true],
    ]);
  });

  test('tag names are the sorted tax tag union', () => {
    const union = new Set(
      BG_TAXES.flatMap((row) => row.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect([...union].sort()).toEqual([...BG_TAG_NAMES]);
    expect(BG_TAG_NAMES).toEqual([
      '11',
      '12_1',
      '12_2',
      '13',
      '14',
      '15',
      '16',
      '17',
      '18',
      '19',
      '19rc',
      '21',
      '22',
      '23',
      '24',
      '30',
      '31',
      '32',
      '41',
      '42',
    ]);
  });
});
