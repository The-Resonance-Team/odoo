import { describe, expect, test } from 'bun:test';

import {
  MY_ACCOUNTS,
  MY_ACCOUNT_TAGS,
  MY_COUNTS,
  MY_DEPRECIATION_MODELS,
  MY_FISCAL_POSITIONS,
  MY_TAG_NAMES,
  MY_TAXES,
  MY_TAX_GROUPS,
  myAccount,
  myTax,
} from '@odoo/addon-l10n-my';

// Counts audited from odoo-old @67611077d3ee l10n_my data files.
describe('MY chart/tax bundle fidelity', () => {
  test('counts: 239 accounts, 35 taxes, 140 lines, 38 tags, 10 groups, 5 positions', () => {
    expect(MY_ACCOUNTS).toHaveLength(239);
    expect(MY_TAXES).toHaveLength(35);
    expect(MY_TAXES.filter((t) => t.amountType === 'percent')).toHaveLength(32);
    expect(MY_TAXES.filter((t) => t.amountType === 'code')).toHaveLength(3);
    expect(MY_TAXES.flatMap((t) => t.repartitionLines)).toHaveLength(140);
    expect(MY_TAG_NAMES).toHaveLength(38);
    expect(MY_ACCOUNT_TAGS).toHaveLength(7);
    expect(MY_TAX_GROUPS).toHaveLength(10);
    expect(MY_FISCAL_POSITIONS).toHaveLength(5);
    expect(MY_DEPRECIATION_MODELS).toHaveLength(6);
    expect(MY_COUNTS).toEqual({
      accountRows: 239,
      accountTags: 7,
      taxGroups: 10,
      fiscalPositions: 5,
      depreciationModels: 6,
      taxes: 35,
      percentTaxes: 32,
      codeTaxes: 3,
      groupTaxes: 0,
      repartitionLines: 140,
      tagNames: 38,
      alternativeLinks: 21,
      fiscalPositionLinks: 24,
    });
  });

  test('account xmlids and codes are unique', () => {
    const xmlids = MY_ACCOUNTS.map((a) => a.xmlid);
    const codes = MY_ACCOUNTS.map((a) => a.code);
    expect(new Set(xmlids).size).toBe(xmlids.length);
    expect(new Set(codes).size).toBe(codes.length);
  });

  test('every account parent and depreciation model resolves', () => {
    const accountXmlids = new Set(MY_ACCOUNTS.map((a) => a.xmlid));
    const modelXmlids = new Set(MY_DEPRECIATION_MODELS.map((d) => d.xmlid));
    for (const account of MY_ACCOUNTS) {
      if (account.parentXmlid) expect(accountXmlids.has(account.parentXmlid)).toBe(true);
      if (account.depreciationModelXmlid) {
        expect(modelXmlids.has(account.depreciationModelXmlid)).toBe(true);
      }
    }
  });

  test('every tax repartition account is the SST payable account', () => {
    const withAccount = MY_TAXES.flatMap((t) => t.repartitionLines).filter(
      (line) => line.accountXmlid !== null,
    );
    expect(withAccount.length).toBe(52);
    for (const line of withAccount) expect(line.accountXmlid).toBe('l10n_my_470200');
    expect(myAccount('l10n_my_470200')?.accountType).toBe('liability_current');
  });

  test('tag names are exactly the distinct repartition tag names', () => {
    const distinct = new Set(
      MY_TAXES.flatMap((t) => t.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect([...distinct].sort()).toEqual([...MY_TAG_NAMES].sort());
  });

  test('every tax group, fiscal position and alternative tax resolves', () => {
    const groups = new Set(MY_TAX_GROUPS.map((g) => g.xmlid));
    const positions = new Set(MY_FISCAL_POSITIONS.map((f) => f.xmlid));
    const taxes = new Set(MY_TAXES.map((t) => t.xmlid));
    for (const tax of MY_TAXES) {
      if (tax.taxGroupXmlid) expect(groups.has(tax.taxGroupXmlid)).toBe(true);
      for (const fp of tax.fiscalPositionXmlids) expect(positions.has(fp)).toBe(true);
      for (const alt of tax.originalTaxXmlids) expect(taxes.has(alt)).toBe(true);
    }
  });

  test('the 5% sale tax carries its two base tags and the SST payable tax line', () => {
    const tax = myTax('l10n_my_tax_sale_5');
    expect(tax?.amount).toBe('5.0');
    expect(tax?.taxGroupXmlid).toBe('tax_group_sst_5');
    expect(tax?.fiscalPositionXmlids).toEqual(['l10n_my_domestic_fiscal_position']);
    expect(tax?.repartitionLines.map((l) => [l.repartitionType, l.documentType])).toEqual([
      ['base', 'invoice'],
      ['tax', 'invoice'],
      ['base', 'refund'],
      ['tax', 'refund'],
    ]);
    expect(tax?.repartitionLines[0]?.tagNames).toEqual(['SST02_11A_C', 'SST02_8']);
    expect(tax?.repartitionLines[1]?.tagNames).toEqual(['SST02_11A_D']);
  });

  test('the three code taxes keep their Python formulas and no amount', () => {
    const codeTaxes = MY_TAXES.filter((t) => t.amountType === 'code');
    expect(codeTaxes.map((t) => t.xmlid).sort()).toEqual([
      'l10n_my_tax_sale_card_service',
      'l10n_my_tax_sale_x_per_kg',
      'l10n_my_tax_sale_x_per_l',
    ]);
    for (const tax of codeTaxes) {
      expect(tax.amount).toBeNull();
      expect(tax.formula).not.toBeNull();
    }
    expect(myTax('l10n_my_tax_sale_card_service')?.formula).toBe('quantity * 25');
  });

  test('tax groups are Malaysian; only the domestic position has a country', () => {
    for (const group of MY_TAX_GROUPS) expect(group.countryCode).toBe('MY');
    expect(MY_FISCAL_POSITIONS.filter((f) => f.countryCode === 'MY')).toHaveLength(1);
    expect(MY_FISCAL_POSITIONS.filter((f) => f.countryCode === null)).toHaveLength(4);
  });

  test('tag applicability and translated SST tag names', () => {
    expect(MY_ACCOUNT_TAGS.filter((t) => t.applicability === 'taxes').map((t) => t.name)).toEqual([
      'SST02_8',
      'SST02_10',
      'SST02_9',
    ]);
    expect(
      MY_ACCOUNT_TAGS.filter((t) => t.applicability === 'accounts').map((t) => t.name),
    ).toEqual([
      'Income Tax Expense',
      'Other Comprehensive Income',
      'Finance Costs',
      'Associates and Joint Ventures',
    ]);
  });
});
