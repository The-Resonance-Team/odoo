import { describe, expect, test } from 'bun:test';

import {
  NORWAY_ACCOUNTS,
  NORWAY_TAG_NAMES,
  NORWAY_TAXES,
  NORWAY_TAX_GROUPS,
} from '@odoo/addon-l10n-no';

describe('Norway chart/tax bundle (generated from the l10n_no CSVs)', () => {
  test('pins the Odoo row counts', () => {
    expect(NORWAY_ACCOUNTS.length).toBe(746);
    expect(NORWAY_TAX_GROUPS.length).toBe(5);
    expect(NORWAY_TAXES.length).toBe(32);
    expect(NORWAY_TAG_NAMES.length).toBe(39);
    expect(NORWAY_TAXES.reduce((count, tax) => count + tax.repartitionLines.length, 0)).toBe(148);
  });

  test('every tax group is Norwegian with its translated name', () => {
    expect(NORWAY_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'tax_group_0',
      'tax_group_10',
      'tax_group_12',
      'tax_group_15',
      'tax_group_25',
    ]);
    for (const group of NORWAY_TAX_GROUPS) {
      expect(group.countryCode).toBe('NO');
      expect(group.name.nb_NO).toStartWith('MVA ');
    }
  });

  test('accounts are unique by xmlid and code, with Odoo account types', () => {
    expect(new Set(NORWAY_ACCOUNTS.map((row) => row.xmlid)).size).toBe(746);
    expect(new Set(NORWAY_ACCOUNTS.map((row) => row.code)).size).toBe(746);
    expect(NORWAY_ACCOUNTS.every((row) => row.accountType !== '')).toBe(true);
    expect(NORWAY_ACCOUNTS.find((row) => row.xmlid === 'chart1500')?.code).toBe('1500');
    expect(NORWAY_ACCOUNTS.find((row) => row.xmlid === 'chart2400')?.code).toBe('2400');
  });

  test('every repartition account and tax group resolves', () => {
    const accountIds = new Set(NORWAY_ACCOUNTS.map((row) => row.xmlid));
    const groupIds = new Set(NORWAY_TAX_GROUPS.map((row) => row.xmlid));
    for (const tax of NORWAY_TAXES) {
      if (tax.taxGroupXmlid) expect(groupIds.has(tax.taxGroupXmlid)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountIds.has(line.accountXmlid)).toBe(true);
        for (const tag of line.tagNames) expect(NORWAY_TAG_NAMES).toContain(tag);
      }
    }
  });

  test('the tax standard codes and active flags match the source data', () => {
    expect(new Set(NORWAY_TAXES.map((tax) => tax.standardCode)).size).toBe(30);
    expect(NORWAY_TAXES.filter((tax) => !tax.active).map((tax) => tax.xmlid)).toEqual([
      'tax13',
      'tax14',
    ]);
    expect(NORWAY_TAXES.find((tax) => tax.xmlid === 'tax3')).toMatchObject({
      amount: '25.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_25',
      standardCode: '3',
      active: true,
    });
  });
});
