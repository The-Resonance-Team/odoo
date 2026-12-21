import { describe, expect, test } from 'bun:test';

import {
  TW_ACCOUNTS,
  TW_CITIES,
  TW_COUNTS,
  TW_CURRENCY_DEFAULTS,
  TW_COUNTRY_DEFAULTS,
  TW_FISCAL_POSITIONS,
  TW_TAG_NAMES,
  TW_TAXES,
  TW_TAX_GROUPS,
} from '@odoo/addon-l10n-tw';

const account = (xmlid: string) => {
  const row = TW_ACCOUNTS.find((entry) => entry.xmlid === xmlid);
  if (!row) throw new Error(`missing account ${xmlid}`);
  return row;
};
const tax = (xmlid: string) => {
  const row = TW_TAXES.find((entry) => entry.xmlid === xmlid);
  if (!row) throw new Error(`missing tax ${xmlid}`);
  return row;
};

describe('l10n_tw bundle (data/template/*-tw.csv)', () => {
  test('pins the source counts', () => {
    expect(TW_COUNTS).toEqual({
      accountRows: 135,
      taxGroups: 19,
      fiscalPositions: 8,
      taxes: 68,
      repartitionLines: 290,
      tagNames: 68,
      filiationLinks: 57,
      fiscalPositionLinks: 18,
      cities: 371,
    });
  });

  test('every tax reference resolves inside the bundle', () => {
    const accounts = new Set(TW_ACCOUNTS.map((row) => row.xmlid));
    const taxes = new Set(TW_TAXES.map((row) => row.xmlid));
    const groups = new Set(TW_TAX_GROUPS.map((row) => row.xmlid));
    const positions = new Set(TW_FISCAL_POSITIONS.map((row) => row.xmlid));
    for (const row of TW_TAXES) {
      if (row.taxGroupXmlid) expect(groups.has(row.taxGroupXmlid)).toBe(true);
      for (const original of row.originalTaxXmlids) expect(taxes.has(original)).toBe(true);
      for (const position of row.fiscalPositionXmlids) expect(positions.has(position)).toBe(true);
      for (const line of row.repartitionLines) {
        if (line.accountXmlid) expect(accounts.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('pins a chart account with its zh_TW name', () => {
    expect(account('l10n_tw_account_1100')).toEqual({
      xmlid: 'l10n_tw_account_1100',
      code: '1100',
      name: { en_US: 'Bank deposits', zh_TW: '銀行存款' },
      accountType: 'asset_cash',
      reconcile: true,
      nonTrade: false,
      tagXmlids: [],
    });
  });

  test('pins a sale tax and its four repartition lines', () => {
    const row = tax('l10n_tw_tax_sale_5_tr_vat');
    expect(row.name).toEqual({ en_US: '5% TR VAT' });
    expect(row.amount).toBe('5');
    expect(row.amountType).toBe('percent');
    expect(row.typeTaxUse).toBe('sale');
    expect(row.taxGroupXmlid).toBe('l10n_tw_tax_group_5_vat');
    expect(row.fiscalPositionXmlids).toEqual(['l10n_tw_fiscal_position_b2b_customer_triplicate']);
    expect(row.originalTaxXmlids).toEqual([
      'l10n_tw_tax_sale_0_tr_vat',
      'l10n_tw_tax_sale_tr_vat_exempt',
      'l10n_tw_tax_sale_5_cr_t_vat',
      'l10n_tw_tax_sale_5_dr_vat',
    ]);
    expect(row.repartitionLines.map((line) => line.tagNames)).toEqual([
      ['T VAT 1'],
      ['T VAT 2'],
      ['T VAT 17'],
      ['T VAT 18'],
    ]);
    expect(row.repartitionLines.map((line) => line.accountXmlid)).toEqual([
      null,
      'l10n_tw_account_2281',
      null,
      'l10n_tw_account_2281',
    ]);
  });

  test('pins an inactive withholding tax with a negative amount', () => {
    const row = tax('l10n_tw_tax_purchase_21_d_wht');
    expect(row.amount).toBe('-21');
    expect(row.isWithholdingTax).toBe(true);
    expect(row.active).toBe(false);
    expect(row.typeTaxUse).toBe('purchase');
  });

  test('pins a GBRT tax: six lines, two at factor -100', () => {
    const row = tax('l10n_tw_tax_sale_25_gbrt');
    expect(row.amount).toBe('25');
    expect(row.active).toBe(false);
    expect(row.repartitionLines).toHaveLength(6);
    expect(row.repartitionLines.map((line) => line.factorPercent)).toEqual([
      '100',
      '100',
      '-100',
      '100',
      '100',
      '-100',
    ]);
  });

  test('pins the fiscal positions', () => {
    expect(TW_FISCAL_POSITIONS.map((row) => [row.xmlid, row.sequence, row.vatRequired])).toEqual([
      ['l10n_tw_fiscal_position_b2b_customer_triplicate', 10, true],
      ['l10n_tw_fiscal_position_b2c_customer_duplicate', 20, false],
      ['l10n_tw_fiscal_position_b2b_customer_cash_register', 30, true],
      ['l10n_tw_fiscal_position_export_sales', 40, false],
      ['l10n_tw_fiscal_position_vat_exempt', 60, false],
      ['l10n_tw_fiscal_position_bonded_zone_area_sales', 50, false],
      ['l10n_tw_fiscal_position_0_imported_goods', 90, false],
      ['l10n_tw_fiscal_position_0_purchase_of_foreign_services', 100, false],
    ]);
    expect(TW_FISCAL_POSITIONS.at(-1)?.countryCode).toBeNull();
    expect(TW_FISCAL_POSITIONS[0]?.countryCode).toBe('TW');
  });

  test('pins a tax group and the TWD settings', () => {
    expect(TW_TAX_GROUPS[0]).toEqual({
      xmlid: 'l10n_tw_tax_group_5_vat',
      name: { en_US: '5% VAT' },
      countryCode: 'TW',
    });
    expect(TW_COUNTRY_DEFAULTS).toEqual({ enforceCities: true });
    expect(TW_CURRENCY_DEFAULTS).toEqual({ code: 'TWD', active: true, position: 'before' });
  });

  test('pins a city row', () => {
    expect(TW_CITIES.find((row) => row.xmlid === 'l10n_tw.city_tw_110')).toEqual({
      xmlid: 'l10n_tw.city_tw_110',
      name: '信義區',
      zipcode: '110',
      stateXmlid: 'base.state_tw_tpc',
    });
  });

  test('keeps Odoo tag names verbatim, including leading spaces', () => {
    expect(TW_TAG_NAMES).toContain(' P VAT EX 73');
    expect(TW_TAG_NAMES).toContain(' T VAT LD 26');
    expect(TW_TAG_NAMES).toContain('T VAT 1');
  });
});
