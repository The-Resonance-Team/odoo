import { describe, expect, test } from 'bun:test';

import {
  IE_ACCOUNTS,
  IE_ACCOUNT_TAGS,
  IE_COUNTS,
  IE_FISCAL_POSITIONS,
  IE_TAXES,
  IE_TAX_GROUPS,
  IE_TAX_TAG_NAMES,
  type IeTaxBundleRow,
} from '@odoo/addon-l10n-ie';

const tax = (xmlid: string): IeTaxBundleRow => {
  const row = IE_TAXES.find((candidate) => candidate.xmlid === xmlid);
  if (!row) throw new Error(`unknown tax ${xmlid}`);
  return row;
};

describe('IE bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts match the generator-recorded totals', () => {
    expect(IE_COUNTS).toEqual({
      accountRows: 145,
      accountTags: 81,
      accountTagLinks: 211,
      taxGroups: 5,
      fiscalPositions: 4,
      taxes: 44,
      saleTaxes: 16,
      purchaseTaxes: 28,
      percentTaxes: 44,
      groupTaxes: 0,
      repartitionLines: 190,
      taxTagNames: 8,
      taxAlternativeLinks: 42,
      fiscalPositionLinks: 66,
    });
    expect(IE_ACCOUNTS).toHaveLength(145);
    expect(IE_ACCOUNT_TAGS).toHaveLength(81);
    expect(IE_TAX_GROUPS).toHaveLength(5);
    expect(IE_FISCAL_POSITIONS).toHaveLength(4);
    expect(IE_TAXES).toHaveLength(44);
  });

  test('account codes are unique and non-empty', () => {
    const codes = IE_ACCOUNTS.map((account) => account.code);
    expect(codes.every((code) => code !== '')).toBe(true);
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(IE_ACCOUNTS.map((account) => account.xmlid)).size).toBe(codes.length);
  });

  test('account tags are the IE chart tags, applicability accounts', () => {
    expect(IE_ACCOUNT_TAGS.every((tag) => tag.applicability === 'accounts')).toBe(true);
    expect(IE_ACCOUNT_TAGS.every((tag) => tag.countryCode === 'IE')).toBe(true);
    expect(new Set(IE_ACCOUNT_TAGS.map((tag) => tag.xmlid)).size).toBe(81);
    // The tag the cash/liquidity hook links.
    expect(
      IE_ACCOUNT_TAGS.find((tag) => tag.xmlid === 'l10n_ie_account_tag_cash_bank_hand'),
    ).toEqual({
      xmlid: 'l10n_ie_account_tag_cash_bank_hand',
      name: { en_US: 'Cash at bank and in hand' },
      applicability: 'accounts',
      countryCode: 'IE',
    });
  });

  test('every account tag reference into this module resolves', () => {
    const known = new Set(IE_ACCOUNT_TAGS.map((tag) => tag.xmlid));
    const own = IE_ACCOUNTS.flatMap((account) =>
      account.tagXmlids.filter((tag) => tag.startsWith('l10n_ie_')),
    );
    expect(own.length).toBeGreaterThan(0);
    for (const tag of own) expect(known.has(tag)).toBe(true);
    // Foreign tags keep their full xmlid; this module's are bare.
    expect(
      IE_ACCOUNTS.every((account) => account.tagXmlids.every((tag) => !tag.startsWith('l10n_ie.'))),
    ).toBe(true);
  });

  test('taxes are 16 sale + 28 purchase, all percent', () => {
    expect(IE_TAXES.filter((row) => row.typeTaxUse === 'sale')).toHaveLength(16);
    expect(IE_TAXES.filter((row) => row.typeTaxUse === 'purchase')).toHaveLength(28);
    expect(IE_TAXES.every((row) => row.amountType === 'percent')).toBe(true);
    expect(new Set(IE_TAXES.map((row) => row.xmlid)).size).toBe(44);
  });

  test('inactive taxes are exactly the six flagged in the CSV', () => {
    expect(
      IE_TAXES.filter((row) => !row.active)
        .map((row) => row.xmlid)
        .sort(),
    ).toEqual([
      'ie_tax_purchase_goods_ex_13_5',
      'ie_tax_purchase_goods_ex_9',
      'ie_tax_purchase_ls_4_8',
      'ie_tax_purchase_services_ex_13_5',
      'ie_tax_purchase_services_ex_9',
      'ie_tax_sale_ls_4_8',
    ]);
  });

  test('190 repartition lines: 37 taxes with 4, 7 with 6', () => {
    const sizes = IE_TAXES.map((row) => row.repartitionLines.length);
    expect(sizes.reduce((sum, size) => sum + size, 0)).toBe(190);
    expect(sizes.filter((size) => size === 4)).toHaveLength(37);
    expect(sizes.filter((size) => size === 6)).toHaveLength(7);
  });

  test('every tax reference resolves inside the bundle', () => {
    const groups = new Set(IE_TAX_GROUPS.map((group) => group.xmlid));
    const positions = new Set(IE_FISCAL_POSITIONS.map((fp) => fp.xmlid));
    const taxes = new Set(IE_TAXES.map((row) => row.xmlid));
    const accounts = new Set(IE_ACCOUNTS.map((account) => account.xmlid));
    for (const row of IE_TAXES) {
      if (row.taxGroupXmlid) expect(groups.has(row.taxGroupXmlid)).toBe(true);
      for (const fp of row.fiscalPositionXmlids) expect(positions.has(fp)).toBe(true);
      for (const original of row.originalTaxXmlids) expect(taxes.has(original)).toBe(true);
      for (const line of row.repartitionLines) {
        if (line.accountXmlid) expect(accounts.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('the standard sale tax is fully specified', () => {
    const row = tax('ie_tax_sale_goods_23');
    expect(row.name).toEqual({ en_US: '23% G' });
    expect(row.description).toEqual({ en_US: '23% Standard rate - Goods' });
    expect(row.invoiceLabel).toEqual({ en_US: '23%' });
    expect(row.amount).toBe('23');
    expect(row.taxGroupXmlid).toBe('ie_tax_group_vat_23');
    expect(row.sequence).toBeNull();
    expect(row.taxScope).toBeNull();
    expect(row.active).toBe(true);
    expect(row.includeBaseAmount).toBe(false);
    expect(row.fiscalPositionXmlids).toEqual(['ie_fp_eu_private', 'ie_fp_domestic']);
    expect(row.repartitionLines.map((line) => line.tagNames)).toEqual([[], ['T1'], [], ['T1']]);
    expect(row.repartitionLines[1]).toEqual({
      repartitionType: 'tax',
      documentType: 'invoice',
      factorPercent: '100',
      useInTaxClosing: null,
      tagNames: ['T1'],
      accountXmlid: 'l10n_ie_account_3803',
    });
  });

  test('an EU purchase tax reverses T1 with a -100% line and keeps the original', () => {
    const row = tax('ie_tax_purchase_goods_eu_23');
    expect(row.originalTaxXmlids).toEqual(['ie_tax_purchase_goods_23']);
    expect(row.fiscalPositionXmlids).toEqual(['ie_fp_eu']);
    const invoice = row.repartitionLines.filter((line) => line.documentType === 'invoice');
    expect(
      invoice.map((line) => [line.repartitionType, line.factorPercent, line.tagNames]),
    ).toEqual([
      ['base', '100', ['E2']],
      ['tax', '-100', ['T1']],
      ['tax', '100', ['T2']],
    ]);
    expect(invoice.map((line) => line.accountXmlid)).toEqual([
      null,
      'l10n_ie_account_3803',
      'l10n_ie_account_2132',
    ]);
  });

  test('triangular supply carries ET1 on its base lines only', () => {
    const row = tax('ie_tax_sale_triangular_eu_0');
    expect(row.fiscalPositionXmlids).toEqual(['ie_fp_eu']);
    expect(row.repartitionLines.map((line) => line.tagNames)).toEqual([['ET1'], [], ['ET1'], []]);
  });

  test('tax groups are the five IE VAT rates', () => {
    expect(IE_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'ie_tax_group_vat_23',
      'ie_tax_group_vat_13_5',
      'ie_tax_group_vat_9',
      'ie_tax_group_vat_4_8',
      'ie_tax_group_vat_0',
    ]);
    expect(IE_TAX_GROUPS.every((group) => group.countryCode === 'IE')).toBe(true);
    expect(IE_TAX_GROUPS[0]?.name).toEqual({ en_US: 'VAT 23%' });
  });

  test('fiscal positions: domestic IE, EU pair on europe_vat, EX untargeted', () => {
    expect(IE_FISCAL_POSITIONS.map((fp) => fp.xmlid)).toEqual([
      'ie_fp_domestic',
      'ie_fp_eu_private',
      'ie_fp_eu',
      'ie_fp_ex',
    ]);
    expect(IE_FISCAL_POSITIONS.map((fp) => fp.sequence)).toEqual([10, 30, 20, 40]);
    expect(IE_FISCAL_POSITIONS.every((fp) => fp.autoApply && fp.active)).toBe(true);
    expect(IE_FISCAL_POSITIONS[0]?.countryCode).toBe('IE');
    expect(
      IE_FISCAL_POSITIONS.filter((fp) => fp.countryGroupXmlid === 'account.europe_vat').map(
        (fp) => fp.xmlid,
      ),
    ).toEqual(['ie_fp_eu_private', 'ie_fp_eu']);
    expect(IE_FISCAL_POSITIONS.find((fp) => fp.xmlid === 'ie_fp_eu')?.vatRequired).toBe(true);
    expect(IE_FISCAL_POSITIONS.find((fp) => fp.xmlid === 'ie_fp_ex')?.countryCode).toBeNull();
  });

  test('the tax tag name list is first-seen from the repartition lines', () => {
    expect(IE_TAX_TAG_NAMES).toEqual(['T1', 'E1', 'ES1', 'ET1', 'T2', 'E2', 'ES2', 'PA1']);
  });
});
