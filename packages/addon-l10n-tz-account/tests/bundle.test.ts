import { describe, expect, test } from 'bun:test';

import {
  TZ_ACCOUNTS,
  TZ_COUNTS,
  TZ_FISCAL_POSITIONS,
  TZ_PROVENANCE,
  TZ_TAG_NAMES,
  TZ_TAXES,
  TZ_TAX_GROUPS,
} from '@odoo/addon-l10n-tz-account';

const repartitionLines = TZ_TAXES.flatMap((tax) => tax.repartitionLines);

describe('TZ bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 164 accounts, 2 groups, 4 positions, 10 taxes, 40 lines, 15 tags', () => {
    expect(TZ_ACCOUNTS).toHaveLength(164);
    expect(TZ_TAX_GROUPS).toHaveLength(2);
    expect(TZ_FISCAL_POSITIONS).toHaveLength(4);
    expect(TZ_TAXES).toHaveLength(10);
    expect(repartitionLines).toHaveLength(40);
    expect(TZ_TAG_NAMES).toHaveLength(15);
    expect(TZ_COUNTS).toEqual({
      accounts: 164,
      taxGroups: 2,
      fiscalPositions: 4,
      taxes: 10,
      repartitionLines: 40,
      tagNames: 15,
      fiscalPositionLinks: 12,
      originalTaxLinks: 7,
    });
    expect(TZ_PROVENANCE.module).toBe('l10n_tz_account');
    expect(TZ_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(TZ_PROVENANCE.sources).toHaveLength(4);
  });

  test('accounts: unique 4-digit codes and xmlids, English and Swahili names', () => {
    expect(new Set(TZ_ACCOUNTS.map((row) => row.xmlid)).size).toBe(TZ_ACCOUNTS.length);
    expect(new Set(TZ_ACCOUNTS.map((row) => row.code)).size).toBe(TZ_ACCOUNTS.length);
    for (const account of TZ_ACCOUNTS) {
      // The CSV writes 3- or 4-digit codes; code_digits '4'
      // (template_tz.py:12) is the template padding width, not a cap.
      expect(account.code).toMatch(/^\d{3,4}$/);
      expect(account.name.en_US).toBeTruthy();
      expect(account.name.sw).toBeTruthy();
    }
    const cash = TZ_ACCOUNTS.find((row) => row.xmlid === 'tz_102');
    expect(cash).toMatchObject({
      code: '102',
      name: { en_US: 'Cash Equivalents', sw: 'Sawa za pesa' },
      accountType: 'asset_cash',
      reconcile: false,
    });
    const receivable = TZ_ACCOUNTS.find((row) => row.xmlid === 'tz_108');
    expect(receivable).toMatchObject({ reconcile: true, nonTrade: true });
    // Non-trade is only set where the CSV writes it; empty booleans stay unset.
    expect(TZ_ACCOUNTS.filter((row) => row.nonTrade === true)).toHaveLength(2);
    expect(TZ_ACCOUNTS.filter((row) => row.nonTrade === null)).toHaveLength(162);
  });

  test('tax groups carry the TZ country and both VAT rates', () => {
    expect(
      TZ_TAX_GROUPS.map((group) => [group.xmlid, group.name.en_US, group.countryCode]),
    ).toEqual([
      ['tax_group_vat_0', 'VAT 0%', 'TZ'],
      ['tax_group_vat_18', 'VAT 18%', 'TZ'],
    ]);
  });

  test('taxes: 5 sale and 5 purchase, each with 4 repartition lines', () => {
    expect(TZ_TAXES.filter((tax) => tax.typeTaxUse === 'sale')).toHaveLength(5);
    expect(TZ_TAXES.filter((tax) => tax.typeTaxUse === 'purchase')).toHaveLength(5);
    expect(TZ_TAXES.map((tax) => tax.sequence)).toEqual([1, 3, 4, 5, 6, 7, 8, 10, 11, 12]);
    for (const tax of TZ_TAXES) {
      expect(tax.amountType).toBe('percent');
      expect(tax.includeBaseAmount).toBe(false);
      expect(
        tax.repartitionLines.map((line) => `${line.documentType}:${line.repartitionType}`),
      ).toEqual(['invoice:base', 'invoice:tax', 'refund:base', 'refund:tax']);
      expect(tax.repartitionLines.every((line) => line.factorPercent === '100')).toBe(true);
    }
    expect(TZ_TAXES.filter((tax) => tax.amount === '18.0')).toHaveLength(5);
    expect(TZ_TAXES.filter((tax) => tax.amount === '0.0')).toHaveLength(5);
  });

  test('every tax, group, account, tag and position reference resolves', () => {
    const accountXmlids = new Set(TZ_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(TZ_TAXES.map((row) => row.xmlid));
    const groupXmlids = new Set(TZ_TAX_GROUPS.map((row) => row.xmlid));
    const positionXmlids = new Set(TZ_FISCAL_POSITIONS.map((row) => row.xmlid));
    const tagNames = new Set(TZ_TAG_NAMES);
    for (const tax of TZ_TAXES) {
      if (tax.taxGroupXmlid) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const xmlid of tax.originalTaxXmlids) expect(taxXmlids.has(xmlid)).toBe(true);
      for (const xmlid of tax.fiscalPositionXmlids) expect(positionXmlids.has(xmlid)).toBe(true);
      for (const line of tax.repartitionLines) {
        for (const tag of line.tagNames) expect(tagNames.has(tag)).toBe(true);
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
    const distinctTags = [...new Set(repartitionLines.flatMap((line) => line.tagNames))].sort();
    expect(distinctTags).toEqual([...TZ_TAG_NAMES].sort());
  });

  test('the five 18% taxes post tax lines to the tax accounts', () => {
    const withAccount = TZ_TAXES.filter((tax) =>
      tax.repartitionLines.some((line) => line.accountXmlid !== null),
    );
    expect(withAccount.map((tax) => tax.xmlid)).toEqual([
      'VAT_S_TAXABLE_18',
      'VAT_S_IMPORTED_18',
      'VAT_P_IMPORTED_18',
      'VAT_P_TAXABLE_18',
      'VAT_P_IMPORT_TAXABLE_18',
    ]);
    for (const tax of TZ_TAXES) {
      const expected = tax.typeTaxUse === 'sale' ? 'tz_307' : 'tz_107';
      const taxLines = tax.repartitionLines.filter((line) => line.repartitionType === 'tax');
      expect(taxLines).toHaveLength(2);
      for (const line of taxLines) {
        expect(line.accountXmlid).toBe(tax.amount === '18.0' ? expected : null);
      }
      for (const line of tax.repartitionLines.filter((l) => l.repartitionType === 'base')) {
        expect(line.accountXmlid).toBeNull();
      }
    }
  });

  test('filiation and fiscal-position links are the CSV values', () => {
    expect(TZ_TAXES.reduce((n, tax) => n + tax.originalTaxXmlids.length, 0)).toBe(7);
    expect(TZ_TAXES.reduce((n, tax) => n + tax.fiscalPositionXmlids.length, 0)).toBe(12);
    const exemptSale = TZ_TAXES.find((tax) => tax.xmlid === 'VAT_S_EXEMPT_O');
    expect(exemptSale?.originalTaxXmlids).toEqual(['VAT_S_IMPORTED_18', 'VAT_S_TAXABLE_18']);
    expect(exemptSale?.fiscalPositionXmlids).toEqual(['fiscal_position_tz_exempt']);
    const taxableSale = TZ_TAXES.find((tax) => tax.xmlid === 'VAT_S_TAXABLE_18');
    expect(taxableSale).toMatchObject({
      amount: '18.0',
      taxGroupXmlid: 'tax_group_vat_18',
      description: { en_US: 'Taxable supply', sw: 'Ugavi wa ushuru' },
    });
  });

  test('fiscal positions: defaults, auto-apply and country matching data', () => {
    const byXmlid = new Map(TZ_FISCAL_POSITIONS.map((row) => [row.xmlid, row]));
    expect(byXmlid.get('fiscal_position_tz_national')).toMatchObject({
      sequence: 10,
      autoApply: true,
      vatRequired: true,
      countryCode: 'TZ',
      name: { en_US: 'Domestic', sw: 'Ndani' },
    });
    // Empty sequence in the CSV keeps the model default 10.
    expect(byXmlid.get('fiscal_position_tz_exempt')).toMatchObject({
      sequence: 10,
      autoApply: false,
      vatRequired: false,
      countryCode: null,
      name: { en_US: 'Exempt taxpayer', sw: 'Mlipa kodi' },
    });
    expect(byXmlid.get('fiscal_position_tz_international')).toMatchObject({
      sequence: 30,
      autoApply: true,
      vatRequired: false,
      countryCode: null,
    });
    expect(byXmlid.get('fiscal_position_tz_national_individual')).toMatchObject({
      sequence: 20,
      autoApply: true,
      vatRequired: false,
      countryCode: 'TZ',
    });
  });
});
