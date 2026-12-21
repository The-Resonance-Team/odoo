import { describe, expect, test } from 'bun:test';

import {
  NZ_ACCOUNTS,
  NZ_FISCAL_POSITIONS,
  NZ_TAXES,
  NZ_TAX_GROUPS,
  NZ_TAX_TAG_NAMES,
} from '@odoo/addon-l10n-nz';

// Expected values are transcribed from odoo-old @67611077d3ee,
// addons/l10n_nz/data/template/*.csv.
describe('NZ chart bundle (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 101 accounts, 3 groups, 2 positions, 6 taxes, 24 lines', () => {
    expect(NZ_ACCOUNTS).toHaveLength(101);
    expect(NZ_TAX_GROUPS).toHaveLength(3);
    expect(NZ_FISCAL_POSITIONS).toHaveLength(2);
    expect(NZ_TAXES).toHaveLength(6);
    expect(NZ_TAXES.reduce((n, tax) => n + tax.repartitionLines.length, 0)).toBe(24);
  });

  test('accounts carry the 5-digit chart with unique codes', () => {
    expect(NZ_ACCOUNTS[0]).toEqual({
      xmlid: 'nz_11110',
      code: '11110',
      name: { en_US: 'Bank' },
      accountType: 'asset_cash',
      reconcile: false,
      nonTrade: null,
    });
    expect(NZ_ACCOUNTS.at(-1)?.xmlid).toBe('nz_92000');
    expect(new Set(NZ_ACCOUNTS.map((row) => row.xmlid)).size).toBe(101);
    expect(new Set(NZ_ACCOUNTS.map((row) => row.code)).size).toBe(101);
    expect(NZ_ACCOUNTS.every((row) => /^\d{5}$/.test(row.code))).toBe(true);
  });

  test('reconcile and non_trade booleans: 7 and 2 rows', () => {
    expect(NZ_ACCOUNTS.filter((row) => row.reconcile === true)).toHaveLength(7);
    expect(NZ_ACCOUNTS.filter((row) => row.nonTrade === true).map((row) => row.xmlid)).toEqual([
      'nz_21320',
      'nz_21321',
    ]);
    expect(NZ_ACCOUNTS.every((row) => row.nonTrade !== false)).toBe(true);
  });

  test('tax groups and fiscal positions are carried verbatim', () => {
    expect(NZ_TAX_GROUPS).toEqual([
      { xmlid: 'tax_group_0', name: { en_US: 'GST 0%' }, countryCode: 'NZ' },
      { xmlid: 'tax_group_gst_15', name: { en_US: 'GST 15%' }, countryCode: 'NZ' },
      { xmlid: 'tax_group_100', name: { en_US: 'GST 100%' }, countryCode: 'NZ' },
    ]);
    expect(NZ_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'l10n_nz_domestic_fiscal_position',
        name: { en_US: 'NZ Domestic' },
        countryCode: 'NZ',
      },
      { xmlid: 'fiscal_position_os_partner', name: { en_US: 'OS Partner' }, countryCode: null },
    ]);
  });

  test('tax summary: sequence, exact amount text, type and group', () => {
    expect(
      NZ_TAXES.map((tax) => [
        tax.xmlid,
        tax.sequence,
        tax.amount,
        tax.amountType,
        tax.typeTaxUse,
        tax.taxGroupXmlid,
      ]),
    ).toEqual([
      ['nz_tax_sale_15', 1, '15.0', 'percent', 'sale', 'tax_group_gst_15'],
      ['nz_tax_sale_0', 3, '0.0', 'percent', 'sale', 'tax_group_0'],
      ['nz_tax_purchase_15', 1, '15.0', 'percent', 'purchase', 'tax_group_gst_15'],
      ['nz_tax_purchase_0', 3, '0.0', 'percent', 'purchase', 'tax_group_0'],
      ['nz_tax_purchase_taxable_import', 4, '0.0', 'percent', 'purchase', 'tax_group_0'],
      ['nz_tax_purchase_gst_only', 5, '100.0', 'division', 'purchase', 'tax_group_100'],
    ]);
  });

  test('every tax has base/tax x invoice/refund in Odoo CSV order', () => {
    for (const tax of NZ_TAXES) {
      expect(
        tax.repartitionLines.map((line) => `${line.repartitionType}/${line.documentType}`),
      ).toEqual(['base/invoice', 'tax/invoice', 'base/refund', 'tax/refund']);
    }
  });

  test('tag_ids split on || and flatten to the four distinct names', () => {
    expect(NZ_TAX_TAG_NAMES).toEqual(['BOX 5', 'BOX 6', 'BOX 11', 'BOX 13']);
    const saleZero = NZ_TAXES.find((tax) => tax.xmlid === 'nz_tax_sale_0');
    expect(saleZero?.repartitionLines[0]?.tagNames).toEqual(['BOX 5', 'BOX 6']);
    expect(saleZero?.repartitionLines[1]?.tagNames).toEqual([]);
  });

  test('fiscal position and original tax links', () => {
    const positions = Object.fromEntries(
      NZ_TAXES.map((tax) => [tax.xmlid, tax.fiscalPositionXmlids]),
    );
    expect(positions).toEqual({
      nz_tax_sale_15: ['l10n_nz_domestic_fiscal_position'],
      nz_tax_sale_0: ['fiscal_position_os_partner'],
      nz_tax_purchase_15: ['l10n_nz_domestic_fiscal_position'],
      nz_tax_purchase_0: ['fiscal_position_os_partner'],
      nz_tax_purchase_taxable_import: ['fiscal_position_os_partner'],
      nz_tax_purchase_gst_only: ['l10n_nz_domestic_fiscal_position'],
    });
    const originals = Object.fromEntries(NZ_TAXES.map((tax) => [tax.xmlid, tax.originalTaxXmlids]));
    expect(originals.nz_tax_sale_0).toEqual(['nz_tax_sale_15']);
    expect(originals.nz_tax_purchase_0).toEqual(['nz_tax_purchase_15']);
    expect(originals.nz_tax_sale_15).toEqual([]);
  });

  test('every xmlid a tax row references exists in the bundle', () => {
    const accountXmlids = new Set(NZ_ACCOUNTS.map((row) => row.xmlid));
    const groupXmlids = new Set(NZ_TAX_GROUPS.map((row) => row.xmlid));
    const positionXmlids = new Set(NZ_FISCAL_POSITIONS.map((row) => row.xmlid));
    const taxXmlids = new Set(NZ_TAXES.map((row) => row.xmlid));
    for (const tax of NZ_TAXES) {
      expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const position of tax.fiscalPositionXmlids) {
        expect(positionXmlids.has(position)).toBe(true);
      }
      for (const original of tax.originalTaxXmlids) {
        expect(taxXmlids.has(original)).toBe(true);
      }
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid !== null) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });
});
