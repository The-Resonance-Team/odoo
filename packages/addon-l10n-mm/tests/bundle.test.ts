import { describe, expect, test } from 'bun:test';

import {
  MM_ACCOUNTS,
  MM_COUNTS,
  MM_PROVENANCE,
  MM_TAXES,
  MM_TAX_GROUPS,
} from '@odoo/addon-l10n-mm';

describe('MM chart/tax bundle (l10n_mm data/template CSV files)', () => {
  test('pins the counts of the three template files', () => {
    expect(MM_COUNTS).toEqual({
      accountRows: 131,
      taxGroups: 10,
      taxes: 18,
      repartitionLines: 72,
      tagNames: 108,
    });
    expect(MM_PROVENANCE.sources).toHaveLength(3);
  });

  test('has unique account and tax xmlids', () => {
    expect(new Set(MM_ACCOUNTS.map((row) => row.xmlid)).size).toBe(MM_ACCOUNTS.length);
    expect(new Set(MM_TAXES.map((row) => row.xmlid)).size).toBe(MM_TAXES.length);
    expect(new Set(MM_TAX_GROUPS.map((row) => row.xmlid)).size).toBe(MM_TAX_GROUPS.length);
  });

  test('every parent, tax group and repartition account reference resolves', () => {
    const accountXmlids = new Set(MM_ACCOUNTS.map((row) => row.xmlid));
    const taxGroupXmlids = new Set(MM_TAX_GROUPS.map((row) => row.xmlid));
    for (const row of MM_ACCOUNTS) {
      if (row.parentXmlid) expect(accountXmlids.has(row.parentXmlid)).toBe(true);
    }
    for (const row of MM_TAXES) {
      if (row.taxGroupXmlid) expect(taxGroupXmlids.has(row.taxGroupXmlid)).toBe(true);
      for (const line of row.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('every country reference is base.mm', () => {
    expect(new Set(MM_TAX_GROUPS.map((row) => row.countryCode))).toEqual(new Set(['MM']));
    expect(new Set(MM_TAXES.map((row) => row.countryCode))).toEqual(new Set(['MM']));
  });

  test('pins the receivable account row', () => {
    // account.account-mm.csv, the receivable used by _get_mm_res_company.
    expect(MM_ACCOUNTS.find((row) => row.xmlid === 'l10n_mm_account_1105')).toEqual({
      xmlid: 'l10n_mm_account_1105',
      parentXmlid: 'l10n_mm_account_1100',
      active: true,
      code: '1105',
      name: {
        en_US: 'Accounts Receivable - Trade',
        my_MM: 'ရရန်ရှိသော ကုန်သွယ်မှုစာရင်းများ',
      },
      accountType: 'asset_receivable',
      reconcile: true,
      tagXmlids: ['account.account_tag_operating'],
      nonTrade: false,
    });
  });

  test('pins the 5% commercial tax group', () => {
    expect(MM_TAX_GROUPS[0]).toEqual({
      xmlid: 'l10n_mm_tax_group_5_commercial_tax',
      name: { en_US: '5% Commercial Tax', my_MM: '၅% ကုန်သွယ်လုပ်ငန်းခွန်' },
      countryCode: 'MM',
    });
  });

  test('pins the 5% sale tax and its four repartition lines', () => {
    const tax = MM_TAXES.find((row) => row.xmlid === 'l10n_mm_account_tax_sale_5_commercial_tax');
    expect(tax?.amount).toBe('5.0');
    expect(tax?.amountType).toBe('percent');
    expect(tax?.typeTaxUse).toBe('sale');
    expect(tax?.invoiceLabel).toBe('5%');
    expect(tax?.taxGroupXmlid).toBe('l10n_mm_tax_group_5_commercial_tax');
    expect(tax?.isWithholdingTax).toBe(false);
    expect(tax?.repartitionLines).toEqual([
      {
        factorPercent: null,
        repartitionType: 'base',
        documentType: 'invoice',
        accountXmlid: null,
        useInTaxClosing: null,
      },
      {
        factorPercent: '100',
        repartitionType: 'tax',
        documentType: 'invoice',
        accountXmlid: 'l10n_mm_account_2210',
        useInTaxClosing: true,
      },
      {
        factorPercent: null,
        repartitionType: 'base',
        documentType: 'refund',
        accountXmlid: null,
        useInTaxClosing: null,
      },
      {
        factorPercent: '100',
        repartitionType: 'tax',
        documentType: 'refund',
        accountXmlid: 'l10n_mm_account_2210',
        useInTaxClosing: true,
      },
    ]);
  });

  test('keeps the withholding-tax flags of the l10n_account_withholding_tax rows', () => {
    const wht = MM_TAXES.filter((row) => row.isWithholdingTax === true).map((row) => row.xmlid);
    expect(wht).toHaveLength(6);
    expect(wht).toContain('l10n_mm_account_tax_purchase_2_5_nr_wht_on_purchases');
    expect(
      MM_TAXES.find((row) => row.xmlid === 'l10n_mm_account_tax_sale_5_commercial_tax')
        ?.isWithholdingTax,
    ).toBe(false);
  });
});
