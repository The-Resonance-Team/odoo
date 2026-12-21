import { describe, expect, test } from 'bun:test';

import { MK_ACCOUNTS, MK_FISCAL_POSITIONS, MK_TAG_NAMES, MK_TAXES, MK_TAX_GROUPS } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_mk/data/template/*.csv, parsed like
// account.chart.template._parse_csv
// (odoo-old/addons/account/models/chart_template.py:1347-1400).

const byXmlid = <T extends { xmlid: string }>(rows: readonly T[], xmlid: string): T => {
  const row = rows.find((candidate) => candidate.xmlid === xmlid);
  if (!row) throw new Error(`missing ${xmlid}`);
  return row;
};

describe('l10n_mk deployment bundle counts', () => {
  test('pins the source record counts', () => {
    expect(MK_ACCOUNTS.length).toBe(432);
    expect(MK_TAX_GROUPS.length).toBe(4);
    expect(MK_TAXES.length).toBe(8);
    expect(MK_TAXES.reduce((sum, tax) => sum + tax.repartitionLines.length, 0)).toBe(36);
    expect(MK_TAG_NAMES.length).toBe(19);
    expect(MK_FISCAL_POSITIONS.length).toBe(2);
    expect(MK_FISCAL_POSITIONS.reduce((sum, fp) => sum + fp.accountMappings.length, 0)).toBe(11);
  });

  test('every xmlid is unique', () => {
    for (const rows of [MK_ACCOUNTS, MK_TAX_GROUPS, MK_TAXES, MK_FISCAL_POSITIONS]) {
      const xmlids = rows.map((row) => row.xmlid);
      expect(new Set(xmlids).size).toBe(xmlids.length);
    }
  });
});

describe('account.account-mk.csv', () => {
  test('keeps the chart codes, types and flags', () => {
    expect(byXmlid(MK_ACCOUNTS, 'l10n_mk_account_000')).toEqual({
      xmlid: 'l10n_mk_account_000',
      code: '000',
      name: { en_US: 'Development Expenditures', mk: 'Издатоци за развој' },
      accountType: 'asset_non_current',
      reconcile: false,
      nonTrade: false,
    });
    const receivable = byXmlid(MK_ACCOUNTS, 'l10n_mk_account_120');
    expect(receivable.accountType).toBe('asset_receivable');
    expect(receivable.reconcile).toBe(true);
    expect(byXmlid(MK_ACCOUNTS, 'l10n_mk_account_220').accountType).toBe('liability_payable');
    expect(byXmlid(MK_ACCOUNTS, 'l10n_mk_account_730').accountType).toBe('income');
  });

  test('codes are unique', () => {
    const codes = MK_ACCOUNTS.map((row) => row.code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe('account.tax.group-mk.csv', () => {
  test('the four VAT groups belong to North Macedonia', () => {
    expect(MK_TAX_GROUPS.map((group) => group.name.en_US)).toEqual(['18%', '10%', '5%', '0%']);
    for (const group of MK_TAX_GROUPS) expect(group.countryCode).toBe('MK');
  });
});

describe('account.tax-mk.csv', () => {
  test('a sale tax keeps its sequence, amount, group and repartition tags', () => {
    const tax = byXmlid(MK_TAXES, 'l10n_mk_tax_18_sale');
    expect(tax.sequence).toBe(10);
    expect(tax.amount).toBe('18.0');
    expect(tax.amountType).toBe('percent');
    expect(tax.typeTaxUse).toBe('sale');
    expect(tax.taxGroupXmlid).toBe('l10n_mk_tax_group_18');
    expect(tax.active).toBe(true);
    expect(tax.fiscalPositionXmlids).toEqual(['l10n_mk_fiscal_position_domestic']);
    expect(
      tax.repartitionLines.map((line) => [line.repartitionType, line.documentType, line.tagNames]),
    ).toEqual([
      ['base', 'invoice', ['01']],
      ['tax', 'invoice', ['02']],
      ['base', 'refund', ['01']],
      ['tax', 'refund', ['02']],
    ]);
    expect(tax.repartitionLines[1]?.accountXmlid).toBe('l10n_mk_account_2301');
  });

  test('a reverse-charge tax keeps compound tags and the -100 line', () => {
    const tax = byXmlid(MK_TAXES, 'l10n_mk_tax_18_rc_purchase');
    const taxLines = tax.repartitionLines.filter((line) => line.repartitionType === 'tax');
    expect(taxLines.map((line) => line.tagNames)).toEqual([
      ['26', '17'],
      ['16'],
      ['26', '17'],
      ['16'],
    ]);
    expect(taxLines.map((line) => line.factorPercent)).toEqual([null, '-100', null, '-100']);
    expect(taxLines.map((line) => line.accountXmlid)).toEqual([
      'l10n_mk_account_1301',
      'l10n_mk_account_2301',
      'l10n_mk_account_1301',
      'l10n_mk_account_2301',
    ]);
  });

  test('every tag is in the tag list and every reference resolves', () => {
    const tagSet = new Set(MK_TAG_NAMES);
    const accountXmlids = new Set(MK_ACCOUNTS.map((row) => row.xmlid));
    const groupXmlids = new Set(MK_TAX_GROUPS.map((row) => row.xmlid));
    const taxXmlids = new Set(MK_TAXES.map((row) => row.xmlid));
    const fpXmlids = new Set(MK_FISCAL_POSITIONS.map((row) => row.xmlid));
    for (const tax of MK_TAXES) {
      if (tax.taxGroupXmlid) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const fp of tax.fiscalPositionXmlids) expect(fpXmlids.has(fp)).toBe(true);
      for (const alt of tax.originalTaxXmlids) expect(taxXmlids.has(alt)).toBe(true);
      for (const line of tax.repartitionLines) {
        for (const tag of line.tagNames) expect(tagSet.has(tag)).toBe(true);
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });
});

describe('account.fiscal.position-mk.csv', () => {
  test('Domestic applies to MK; Foreign carries the account mappings', () => {
    const domestic = byXmlid(MK_FISCAL_POSITIONS, 'l10n_mk_fiscal_position_domestic');
    expect(domestic.sequence).toBe(10);
    expect(domestic.autoApply).toBe(true);
    expect(domestic.countryCode).toBe('MK');
    expect(domestic.accountMappings).toEqual([]);

    const foreign = byXmlid(MK_FISCAL_POSITIONS, 'l10n_mk_fiscal_position_foreign');
    expect(foreign.sequence).toBe(20);
    expect(foreign.countryCode).toBeNull();
    expect(foreign.accountMappings.length).toBe(11);
    expect(foreign.accountMappings[0]).toEqual({
      sourceXmlid: 'l10n_mk_account_110',
      destXmlid: 'l10n_mk_account_111',
    });
    expect(foreign.accountMappings[10]).toEqual({
      sourceXmlid: 'l10n_mk_account_741',
      destXmlid: 'l10n_mk_account_742',
    });
  });
});
