import { describe, expect, test } from 'bun:test';

import { ZA_ACCOUNTS, ZA_TAG_NAMES, ZA_TAX_GROUPS, ZA_TAXES } from '@odoo/addon-l10n-za';

describe('ZA bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 119 accounts, 2 groups, 16 taxes, 64 repartition lines, 16 standalone tags', () => {
    expect(ZA_ACCOUNTS).toHaveLength(119);
    expect(ZA_TAX_GROUPS).toHaveLength(2);
    expect(ZA_TAXES).toHaveLength(16);
    expect(ZA_TAXES.every((tax) => tax.amountType === 'percent')).toBe(true);
    expect(ZA_TAXES.flatMap((tax) => tax.repartitionLines)).toHaveLength(64);
    expect(ZA_TAG_NAMES).toHaveLength(16);
  });

  test('accounts are the six-digit codes of account.account-za.csv', () => {
    expect(ZA_ACCOUNTS.every((account) => /^\d{6}$/.test(account.code))).toBe(true);
    expect(ZA_ACCOUNTS.every((account) => account.xmlid === account.code)).toBe(true);
    expect(ZA_ACCOUNTS.map((account) => account.accountType)).toContain('asset_receivable');
    expect(ZA_ACCOUNTS.find((account) => account.xmlid === '110010')).toMatchObject({
      name: { en_US: 'Debtors Control' },
      accountType: 'asset_receivable',
      reconcile: true,
    });
  });

  test('tax groups are the VAT 0% and VAT 15% groups of the ZA country', () => {
    expect(
      ZA_TAX_GROUPS.map((group) => [group.xmlid, group.name.en_US, group.countryCode]),
    ).toEqual([
      ['tax_group_0', 'VAT 0%', 'ZA'],
      ['tax_group_1', 'VAT 15%', 'ZA'],
    ]);
  });

  test('the standard sale tax keeps the Odoo values of account.tax-za.csv', () => {
    const st1 = ZA_TAXES.find((tax) => tax.xmlid === 'ST1');
    expect(st1).toMatchObject({
      name: { en_US: '15%' },
      description: { en_US: 'Standard Rate' },
      invoiceLabel: { en_US: '15%' },
      amount: '15.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_1',
    });
    expect(
      st1?.repartitionLines.map((line) => [
        line.repartitionType,
        line.documentType,
        line.tagNames,
        line.accountXmlid,
      ]),
    ).toEqual([
      [
        'base',
        'invoice',
        ['[1] Standard Rate (Excluding Capital goods and/or services and accomodation)'],
        null,
      ],
      [
        'tax',
        'invoice',
        [
          '[1] Standard Rate (Excluding Capital goods and/or services and accomodation)',
          '[4] x 15/ (100 + 15)',
        ],
        '200060',
      ],
      [
        'base',
        'refund',
        ['[1] Standard Rate (Excluding Capital goods and/or services and accomodation)'],
        null,
      ],
      [
        'tax',
        'refund',
        [
          '[1] Standard Rate (Excluding Capital goods and/or services and accomodation)',
          '[4] x 15/ (100 + 15)',
        ],
        '200060',
      ],
    ]);
  });

  test('zero-rated taxes stay at 0.0 in the 0% group', () => {
    for (const xmlid of ['ST2', 'ST2A', 'ST3']) {
      const tax = ZA_TAXES.find((row) => row.xmlid === xmlid);
      expect(tax?.amount).toBe('0.0');
      expect(tax?.taxGroupXmlid).toBe('tax_group_0');
    }
  });

  test('purchase tax lines post to the purchase tax control 100060', () => {
    for (const tax of ZA_TAXES.filter((row) => row.typeTaxUse === 'purchase')) {
      const taxLines = tax.repartitionLines.filter((line) => line.repartitionType === 'tax');
      expect(taxLines.map((line) => line.accountXmlid)).toEqual(['100060', '100060']);
    }
  });

  test('sale tax lines post to the sales tax control 200060 when they have an account', () => {
    for (const tax of ZA_TAXES.filter((row) => row.typeTaxUse === 'sale')) {
      for (const line of tax.repartitionLines.filter(
        (row) => row.repartitionType === 'tax' && row.accountXmlid !== null,
      )) {
        expect(line.accountXmlid).toBe('200060');
      }
    }
  });

  test('every referenced account and tax group exists in the bundle', () => {
    const accountXmlids = new Set(ZA_ACCOUNTS.map((account) => account.xmlid));
    const groupXmlids = new Set(ZA_TAX_GROUPS.map((group) => group.xmlid));
    for (const tax of ZA_TAXES) {
      if (tax.taxGroupXmlid) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });
});
