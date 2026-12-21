import { describe, expect, test } from 'bun:test';

import { IQ_ACCOUNTS, IQ_COUNTS, IQ_TAXES, IQ_TAX_GROUPS } from '@odoo/addon-l10n-iq';

const accountByXmlid = () => new Map(IQ_ACCOUNTS.map((row) => [row.xmlid, row]));

describe('IQ bundle (l10n_iq data/template)', () => {
  test('pins the CSV row counts', () => {
    // Counted from odoo-old/addons/l10n_iq/data/template at 67611077d3ee.
    expect(IQ_COUNTS).toEqual({
      accountRows: 167,
      accountGroups: 30,
      accountLeaves: 137,
      taxGroups: 6,
      taxes: 5,
      percentTaxes: 5,
      groupTaxes: 0,
      repartitionLines: 20,
      tagNames: 0,
      fiscalPositionLinks: 0,
      originalTaxLinks: 0,
    });
    expect(IQ_ACCOUNTS).toHaveLength(167);
    expect(IQ_TAX_GROUPS).toHaveLength(6);
    expect(IQ_TAXES).toHaveLength(5);
  });

  test('every account parent resolves and every code is unique', () => {
    const byXmlid = accountByXmlid();
    for (const row of IQ_ACCOUNTS) {
      if (row.parentXmlid !== null) expect(byXmlid.has(row.parentXmlid)).toBe(true);
    }
    expect(new Set(IQ_ACCOUNTS.map((row) => row.code)).size).toBe(IQ_ACCOUNTS.length);
  });

  test('the 30 iq_group_* rows are inactive parents without a parent', () => {
    const groups = IQ_ACCOUNTS.filter((row) => row.xmlid.startsWith('iq_group_'));
    expect(groups).toHaveLength(30);
    expect(groups.every((row) => row.active === false)).toBe(true);
    expect(groups.every((row) => row.parentXmlid === null)).toBe(true);
  });

  test('keeps representative account codes, types and flags', () => {
    const byXmlid = accountByXmlid();
    expect(byXmlid.get('iq_group_02')?.code).toBe('1001');
    expect(byXmlid.get('iq_group_16')?.code).toBe('2009');
    expect(byXmlid.get('iq_group_26')?.code).toBe('500600-500649');
    expect(byXmlid.get('iq_group_27')?.code).toBe('500650-500699');
    expect(byXmlid.get('iq_account_100201')?.accountType).toBe('asset_receivable');
    expect(byXmlid.get('iq_account_100201')?.reconcile).toBe(true);
    expect(byXmlid.get('iq_account_200903')?.nonTrade).toBe(true);
    expect(byXmlid.get('iq_account_200902')?.parentXmlid).toBe('iq_group_16');
    expect(byXmlid.get('iq_account_300100')?.parentXmlid).toBeNull();
  });

  test('keeps the Arabic translation of a row', () => {
    const row = accountByXmlid().get('iq_account_100201');
    expect(row?.name).toEqual({ en_US: 'Accounts Receivable', ar_001: 'الحسابات المدينة' });
  });

  test('all six tax groups belong to Iraq', () => {
    expect(IQ_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'iq_tax_group_16',
      'iq_tax_group_10',
      'iq_tax_group_4',
      'iq_tax_group_0',
      'iq_tax_group_sales',
      'iq_tax_group_withholding',
    ]);
    expect(IQ_TAX_GROUPS.every((group) => group.countryCode === 'IQ')).toBe(true);
    expect(IQ_TAX_GROUPS.map((group) => group.name.en_US)).toEqual([
      '16% Tax',
      '10% Tax',
      '4% Tax',
      '0% Tax',
      'Sales Tax',
      'Withholding Tax',
    ]);
  });

  test('pins the five IQ taxes to their CSV amounts and groups', () => {
    expect(
      IQ_TAXES.map((tax) => ({
        xmlid: tax.xmlid,
        amount: tax.amount,
        typeTaxUse: tax.typeTaxUse,
        taxGroupXmlid: tax.taxGroupXmlid,
      })),
    ).toEqual([
      {
        xmlid: 'iq_standard_sale_300_alcohol',
        amount: '300.0',
        typeTaxUse: 'sale',
        taxGroupXmlid: 'iq_tax_group_sales',
      },
      {
        xmlid: 'iq_standard_sale_15_cars_travel',
        amount: '15.0',
        typeTaxUse: 'sale',
        taxGroupXmlid: 'iq_tax_group_sales',
      },
      {
        xmlid: 'iq_standard_sale_20_mobile_internet',
        amount: '20.0',
        typeTaxUse: 'sale',
        taxGroupXmlid: 'iq_tax_group_sales',
      },
      {
        xmlid: 'iq_standard_purchase_3_3_WH',
        amount: '-3.3',
        typeTaxUse: 'purchase',
        taxGroupXmlid: 'iq_tax_group_withholding',
      },
      {
        xmlid: 'iq_standard_purchase_7_WH',
        amount: '-7.0',
        typeTaxUse: 'purchase',
        taxGroupXmlid: 'iq_tax_group_withholding',
      },
    ]);
  });

  test('every tax has the four Odoo repartition lines at factor 100', () => {
    for (const tax of IQ_TAXES) {
      expect(
        tax.repartitionLines.map((line) => line.repartitionType + '/' + line.documentType),
      ).toEqual(['base/invoice', 'tax/invoice', 'base/refund', 'tax/refund']);
      expect(tax.repartitionLines.every((line) => line.factorPercent === '100')).toBe(true);
      expect(tax.repartitionLines.every((line) => line.tagNames.length === 0)).toBe(true);
    }
  });

  test('sale taxes post to VAT Output and withholding taxes to Withholding Payable', () => {
    const taxLines = (taxid: string) => {
      const tax = IQ_TAXES.find((row) => row.xmlid === taxid);
      return tax?.repartitionLines.filter((line) => line.repartitionType === 'tax') ?? [];
    };
    for (const tax of IQ_TAXES) {
      const account = tax.typeTaxUse === 'sale' ? 'iq_account_200902' : 'iq_account_201001';
      for (const line of tax.repartitionLines) {
        expect(line.accountXmlid).toBe(line.repartitionType === 'tax' ? account : null);
      }
    }
    expect(taxLines('iq_standard_sale_300_alcohol')).toHaveLength(2);
  });
});
