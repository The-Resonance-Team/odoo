import { describe, expect, test } from 'bun:test';

import {
  UZ_ACCOUNTS,
  UZ_ACCOUNT_TAGS,
  UZ_COUNTS,
  UZ_PROVENANCE,
  UZ_TAXES,
  UZ_TAX_GROUPS,
  type UzTaxBundleRow,
} from '@odoo/addon-l10n-uz';

const account = (xmlid: string) => UZ_ACCOUNTS.find((row) => row.xmlid === xmlid);
const tax = (xmlid: string): UzTaxBundleRow => {
  const found = UZ_TAXES.find((row) => row.xmlid === xmlid);
  if (!found) throw new Error('missing tax ' + xmlid);
  return found;
};

describe('UZ bundle (l10n_uz chart template data)', () => {
  test('pins the provenance and every count of the generated bundle', () => {
    expect(UZ_PROVENANCE).toEqual({
      addon: 'l10n_uz',
      odooCommit: '67611077d3ee',
      sources: [
        'addons/l10n_uz/data/template/account.account-uz.csv',
        'addons/l10n_uz/data/template/account.tax-uz.csv',
        'addons/l10n_uz/data/template/account.tax.group-uz.csv',
        'addons/l10n_uz/data/account.account.tag.csv',
      ],
    });
    expect(UZ_COUNTS).toEqual({
      accountRows: 274,
      distinctAccountCodes: 274,
      accountTypes: 15,
      accountTagLinks: 258,
      tagsReferenced: 63,
      nonTradeAccounts: 2,
      taxGroups: 3,
      taxes: 4,
      repartitionLines: 16,
      saleTaxes: 3,
      purchaseTaxes: 1,
      tags: 91,
    });
    expect(UZ_ACCOUNTS).toHaveLength(UZ_COUNTS.accountRows);
    expect(UZ_TAX_GROUPS).toHaveLength(UZ_COUNTS.taxGroups);
    expect(UZ_TAXES).toHaveLength(UZ_COUNTS.taxes);
    expect(UZ_ACCOUNT_TAGS).toHaveLength(UZ_COUNTS.tags);
  });

  test('keeps every account row, code and xmlid distinct', () => {
    expect(new Set(UZ_ACCOUNTS.map((row) => row.xmlid)).size).toBe(UZ_ACCOUNTS.length);
    expect(new Set(UZ_ACCOUNTS.map((row) => row.code)).size).toBe(UZ_ACCOUNTS.length);
  });

  test('transcribes an account row with all three languages and its tag', () => {
    expect(account('uz0110')).toEqual({
      xmlid: 'uz0110',
      code: '0110',
      name: { en_US: 'Land', uz: 'Yer', ru: 'Земля' },
      accountType: 'asset_fixed',
      tagXmlids: ['l10n_uz.account_tag_bs_0110'],
      nonTrade: null,
    });
  });

  test('parses quoted names containing commas', () => {
    expect(account('uz0120')?.name.en_US).toBe('Buildings, Structures & Transmission Devices');
  });

  test('off-balance accounts carry no tag', () => {
    const offBalance = UZ_ACCOUNTS.filter((row) => row.accountType === 'off_balance');
    expect(offBalance).toHaveLength(16);
    for (const row of offBalance) expect(row.tagXmlids).toEqual([]);
    expect(account('uz0001')).toEqual({
      xmlid: 'uz0001',
      code: '0001',
      name: {
        en_US: 'Fixed Assets Held Under Operating Leases',
        uz: 'Operativ ijaraga olingan asosiy vositalar',
        ru: 'Основные средства, находящиеся в операционной аренде.',
      },
      accountType: 'off_balance',
      tagXmlids: [],
      nonTrade: null,
    });
  });

  test('only the two receivable/payable VAT accounts are non_trade', () => {
    const nonTrade = UZ_ACCOUNTS.filter((row) => row.nonTrade === true).map((row) => row.xmlid);
    expect(nonTrade).toEqual(['uz4412', 'uz6412']);
    expect(account('uz4412')?.accountType).toBe('asset_receivable');
    expect(account('uz6412')?.accountType).toBe('liability_payable');
  });

  test('every tax group is UZ and every tax references a defined group', () => {
    const groupXmlids = new Set(UZ_TAX_GROUPS.map((row) => row.xmlid));
    for (const group of UZ_TAX_GROUPS) expect(group.countryCode).toBe('UZ');
    for (const row of UZ_TAXES) {
      expect(row.taxGroupXmlid).not.toBeNull();
      expect(groupXmlids.has(row.taxGroupXmlid as string)).toBe(true);
    }
    expect(UZ_TAX_GROUPS.map((row) => row.xmlid)).toEqual([
      'l10n_uz_tax_group_12',
      'l10n_uz_tax_group_zero_rated',
      'l10n_uz_tax_group_exempt',
    ]);
  });

  test('pins the sale and purchase 12% taxes with their repartition lines', () => {
    expect(tax('l10n_uz_tax_sale_12')).toEqual({
      xmlid: 'l10n_uz_tax_sale_12',
      name: { en_US: '12%' },
      invoiceLabel: { en_US: '12%' },
      typeTaxUse: 'sale',
      amountType: 'percent',
      amount: '12',
      taxGroupXmlid: 'l10n_uz_tax_group_12',
      repartitionLines: [
        {
          documentType: 'invoice',
          factorPercent: '100',
          repartitionType: 'base',
          accountXmlid: null,
        },
        {
          documentType: 'invoice',
          factorPercent: '100',
          repartitionType: 'tax',
          accountXmlid: 'uz6411',
        },
        {
          documentType: 'refund',
          factorPercent: '100',
          repartitionType: 'base',
          accountXmlid: null,
        },
        {
          documentType: 'refund',
          factorPercent: '100',
          repartitionType: 'tax',
          accountXmlid: 'uz6411',
        },
      ],
    });
    const purchase = tax('l10n_uz_tax_purchase_12');
    expect(purchase.typeTaxUse).toBe('purchase');
    expect(purchase.repartitionLines.map((line) => line.accountXmlid)).toEqual([
      null,
      'uz4411',
      null,
      'uz4411',
    ]);
  });

  test('pins the zero-rated and exempt taxes, translations included', () => {
    expect(tax('l10n_uz_tax_sale_zero_rated')).toEqual({
      xmlid: 'l10n_uz_tax_sale_zero_rated',
      name: { en_US: '0% EX' },
      invoiceLabel: { en_US: '0% Export', uz: '0% Eksport', ru: '0% Экспорт' },
      typeTaxUse: 'sale',
      amountType: 'percent',
      amount: '0',
      taxGroupXmlid: 'l10n_uz_tax_group_zero_rated',
      repartitionLines: [
        {
          documentType: 'invoice',
          factorPercent: '100',
          repartitionType: 'base',
          accountXmlid: null,
        },
        {
          documentType: 'invoice',
          factorPercent: '100',
          repartitionType: 'tax',
          accountXmlid: 'uz6411',
        },
        {
          documentType: 'refund',
          factorPercent: '100',
          repartitionType: 'base',
          accountXmlid: null,
        },
        {
          documentType: 'refund',
          factorPercent: '100',
          repartitionType: 'tax',
          accountXmlid: 'uz6411',
        },
      ],
    });
    expect(tax('l10n_uz_tax_sale_exempt').invoiceLabel).toEqual({
      en_US: 'Exempt',
      uz: '0% Ozod etilgan',
      ru: '0% Без НДС',
    });
  });

  test('every tax repartition account is an account of the bundle', () => {
    const codes = new Set(UZ_ACCOUNTS.map((row) => row.xmlid));
    for (const row of UZ_TAXES) {
      for (const line of row.repartitionLines) {
        if (line.accountXmlid) expect(codes.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('every account tag reference resolves to a UZ account tag', () => {
    const tags = new Map(UZ_ACCOUNT_TAGS.map((row) => [row.xmlid, row]));
    for (const tag of UZ_ACCOUNT_TAGS) {
      expect(tag.countryCode).toBe('UZ');
      expect(tag.applicability).toBe('accounts');
    }
    for (const row of UZ_ACCOUNTS) {
      for (const tagXmlid of row.tagXmlids) expect(tags.has(tagXmlid)).toBe(true);
    }
    expect(tags.get('l10n_uz.account_tag_bs_0110')).toEqual({
      xmlid: 'l10n_uz.account_tag_bs_0110',
      name: {
        en_US: 'BS Line 0110: Fixed Assets',
        uz: 'Balans 0110-satr: Asosiy vositalar',
        ru: 'Баланс, стр. 0110: Основные средства',
      },
      applicability: 'accounts',
      countryCode: 'UZ',
    });
  });
});
