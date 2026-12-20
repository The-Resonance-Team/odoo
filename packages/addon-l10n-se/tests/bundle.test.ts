import { describe, expect, test } from 'bun:test';

import {
  SE_ACCOUNTS,
  SE_ACCOUNT_TAGS,
  SE_CHART_VARIANTS,
  SE_COUNTS,
  SE_FISCAL_POSITIONS,
  SE_TAXES,
  SE_TAX_GROUPS,
} from '@odoo/addon-l10n-se';

const taxByXmlid = new Map(SE_TAXES.map((tax) => [tax.xmlid, tax]));
const taxXmlids = new Set(SE_TAXES.map((tax) => tax.xmlid));
const groupXmlids = new Set(SE_TAX_GROUPS.map((group) => group.xmlid));
const positionXmlids = new Set(SE_FISCAL_POSITIONS.map((position) => position.xmlid));
const accountXmlids = new Set(SE_ACCOUNTS.se.map((account) => account.xmlid));

describe('SE chart/tax bundle (pinned odoo-old 67611077d3ee)', () => {
  test('pins the generated counts', () => {
    expect(SE_COUNTS).toEqual({
      accountsSe: 332,
      accountsSeK2: 856,
      accountsSeK3: 26,
      accountTags: 41,
      taxGroups: 4,
      fiscalPositions: 4,
      fiscalPositionAccountMappings: 16,
      taxes: 35,
      percentTaxes: 35,
      groupTaxes: 0,
      repartitionLines: 176,
      repartitionTagNames: 150,
      fiscalPositionLinks: 47,
      originalTaxLinks: 24,
    });
    expect(SE_CHART_VARIANTS).toEqual(['se', 'se_K2', 'se_K3']);
    expect(SE_ACCOUNTS.se).toHaveLength(332);
    expect(SE_ACCOUNTS.se_K2).toHaveLength(856);
    expect(SE_ACCOUNTS.se_K3).toHaveLength(26);
    expect(SE_ACCOUNT_TAGS).toHaveLength(41);
    expect(SE_TAX_GROUPS).toHaveLength(4);
    expect(SE_FISCAL_POSITIONS).toHaveLength(4);
    expect(SE_TAXES).toHaveLength(35);
  });

  test('every chart variant has unique xmlids and non-empty codes', () => {
    for (const variant of SE_CHART_VARIANTS) {
      const rows = SE_ACCOUNTS[variant];
      expect(new Set(rows.map((row) => row.xmlid)).size).toBe(rows.length);
      for (const row of rows) expect(row.code).not.toBe('');
    }
    expect(SE_ACCOUNTS.se.find((row) => row.xmlid === 'a1910')).toMatchObject({
      code: '1910',
      accountType: 'asset_cash',
    });
  });

  test('account tags are the 41 BAS account tags', () => {
    expect(SE_ACCOUNT_TAGS[0]).toEqual({
      xmlid: 'account_tag_0',
      name: { en_US: 'Subscribed but unpaid capital' },
      applicability: 'accounts',
    });
    for (const tag of SE_ACCOUNT_TAGS) expect(tag.applicability).toBe('accounts');
    for (const row of SE_ACCOUNTS.se) {
      for (const tag of row.tagXmlids) {
        expect(SE_ACCOUNT_TAGS.some((known) => `l10n_se.${known.xmlid}` === tag)).toBe(true);
      }
    }
  });

  test('tax groups carry the SE country and POS letters', () => {
    expect(SE_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'tax_group_25',
      'tax_group_12',
      'tax_group_6',
      'tax_group_0',
    ]);
    expect(SE_TAX_GROUPS.map((group) => group.posReceiptLabel)).toEqual(['A', 'B', 'C', 'D']);
    for (const group of SE_TAX_GROUPS) expect(group.countryCode).toBe('SE');
    expect(SE_TAX_GROUPS[0]?.name).toEqual({ en_US: 'VAT 25%', sv_SE: 'Moms 25%' });
  });

  test('fiscal positions keep their country, sequence and account mappings', () => {
    const sweden = SE_FISCAL_POSITIONS.find((position) => position.xmlid === 'fp_sweden');
    expect(sweden).toMatchObject({
      name: { en_US: 'Sverige' },
      autoApply: true,
      countryCode: 'SE',
      vatRequired: null,
      sequence: 10,
      countryGroupXmlid: null,
      accountMappings: [],
    });
    const b2c = SE_FISCAL_POSITIONS.find((position) => position.xmlid === 'fp_euro_b2c');
    expect(b2c).toMatchObject({
      countryCode: null,
      sequence: 30,
      countryGroupXmlid: 'account.europe_vat',
    });
    const b2b = SE_FISCAL_POSITIONS.find((position) => position.xmlid === 'fp_euro_b2b');
    expect(b2b).toMatchObject({
      sequence: 20,
      vatRequired: true,
      countryGroupXmlid: 'account.europe_vat',
    });
    expect(b2b?.accountMappings).toHaveLength(8);
    expect(b2b?.accountMappings[0]).toEqual({ sourceXmlid: 'a30011', destinationXmlid: 'a3106' });
    expect(b2b?.accountMappings[4]).toEqual({ sourceXmlid: 'a30012', destinationXmlid: 'a3308' });
    const outside = SE_FISCAL_POSITIONS.find((position) => position.xmlid === 'fp_outside_euro');
    expect(outside).toMatchObject({ sequence: 40, countryCode: null, countryGroupXmlid: null });
    expect(outside?.accountMappings).toHaveLength(8);
    expect(SE_COUNTS.fiscalPositionAccountMappings).toBe(16);
  });

  test('the 25% sale tax keeps its full template row', () => {
    const sale = taxByXmlid.get('sale_tax_25_goods');
    expect(sale).toMatchObject({
      amount: '25.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_25',
      fiscalPositionXmlids: ['fp_sweden', 'fp_euro_b2c'],
      originalTaxXmlids: [],
    });
    expect(sale?.name).toEqual({ en_US: '25% G' });
    expect(sale?.description).toEqual({
      en_US: 'VAT Sale of goods 25%',
      sv_SE: 'Utgående moms 25%',
    });
    expect(sale?.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        tagNames: ['se_05'],
        accountXmlid: null,
        factorPercent: '100',
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        tagNames: ['se_10'],
        accountXmlid: 'a2611',
        factorPercent: '100',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        tagNames: ['se_05'],
        accountXmlid: null,
        factorPercent: '100',
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        tagNames: ['se_10'],
        accountXmlid: 'a2611',
        factorPercent: '100',
      },
    ]);
  });

  test('purchase tax lines hit the input VAT account', () => {
    const purchase = taxByXmlid.get('purchase_tax_25_goods');
    expect(purchase?.typeTaxUse).toBe('purchase');
    expect(purchase?.repartitionLines[0]).toEqual({
      repartitionType: 'base',
      documentType: 'invoice',
      tagNames: [],
      accountXmlid: null,
      factorPercent: '100',
    });
    expect(purchase?.repartitionLines[1]).toEqual({
      repartitionType: 'tax',
      documentType: 'invoice',
      tagNames: ['se_48'],
      accountXmlid: 'a2641',
      factorPercent: '100',
    });
  });

  test('every tax reference resolves inside the bundle', () => {
    for (const tax of SE_TAXES) {
      if (tax.taxGroupXmlid) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const position of tax.fiscalPositionXmlids) {
        expect(positionXmlids.has(position)).toBe(true);
      }
      for (const original of tax.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
        expect(line.repartitionType === 'base' || line.repartitionType === 'tax').toBe(true);
        expect(line.documentType === 'invoice' || line.documentType === 'refund').toBe(true);
      }
    }
  });
});
