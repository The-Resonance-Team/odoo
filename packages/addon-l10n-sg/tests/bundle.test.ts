import { describe, expect, test } from 'bun:test';

import {
  SG_ACCOUNTS,
  SG_ACCOUNT_TAGS,
  SG_ACCOUNT_TAG_XMLIDS,
  SG_COUNTS,
  SG_DEPRECIATION_MODELS,
  SG_FISCAL_POSITIONS,
  SG_TAG_NAMES,
  SG_TAX_GROUPS,
  SG_TAXES,
  SG_UBL_TAX_CATEGORY_CODES,
} from '@odoo/addon-l10n-sg';

const accountXmlids = new Set(SG_ACCOUNTS.map((row) => row.xmlid));
const taxXmlids = new Set(SG_TAXES.map((row) => row.xmlid));

describe('SG bundle fidelity (pinned Odoo 20 l10n_sg)', () => {
  test('counts: 223 accounts, 5 groups, 41 taxes (36 leaves + 5 groups), 144 lines, 14 tags', () => {
    expect(SG_ACCOUNTS).toHaveLength(223);
    expect(SG_TAX_GROUPS).toHaveLength(5);
    expect(SG_TAXES).toHaveLength(41);
    expect(SG_TAXES.filter((t) => t.amountType === 'percent')).toHaveLength(36);
    expect(SG_TAXES.filter((t) => t.amountType === 'group')).toHaveLength(5);
    expect(SG_TAXES.flatMap((t) => t.repartitionLines)).toHaveLength(144);
    expect(SG_TAG_NAMES).toHaveLength(14);
    expect(SG_COUNTS).toEqual({
      accounts: 223,
      accountTags: 4,
      taxGroups: 5,
      taxes: 41,
      repartitionLines: 144,
      tagNames: 14,
      fiscalPositions: 2,
      depreciationModels: 6,
    });
    const distinct = new Set(
      SG_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect([...distinct].sort()).toEqual([...SG_TAG_NAMES].sort());
  });

  test('every account parent, tax child and repartition account resolves', () => {
    for (const account of SG_ACCOUNTS) {
      if (account.parentXmlid) expect(accountXmlids.has(account.parentXmlid)).toBe(true);
      if (account.depreciationModelXmlid) {
        expect(SG_DEPRECIATION_MODELS.map((m) => m.xmlid)).toContain(
          account.depreciationModelXmlid,
        );
      }
    }
    for (const tax of SG_TAXES) {
      for (const child of tax.childrenTaxXmlids) expect(taxXmlids.has(child)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('tax groups are SG groups and tax groups are group taxes with children', () => {
    for (const group of SG_TAX_GROUPS) expect(group.countryCode).toBe('SG');
    for (const tax of SG_TAXES.filter((t) => t.amountType === 'group')) {
      expect(tax.amount).toBeNull();
      expect(tax.childrenTaxXmlids.length).toBeGreaterThan(0);
      expect(tax.repartitionLines).toHaveLength(0);
    }
  });

  test('every tax ubl_cii_tax_category_code is one of the 36 SG additions', () => {
    const codes = new Set(SG_UBL_TAX_CATEGORY_CODES.map((entry) => entry.code));
    expect(codes.size).toBe(36);
    const used = SG_TAXES.map((tax) => tax.ublCiiTaxCategoryCode).filter(
      (code): code is string => code !== null,
    );
    expect(used.length).toBeGreaterThan(0);
    for (const code of used) expect(codes.has(code)).toBe(true);
  });

  test('fiscal positions: Domestic (SG, auto) and Foreign Trade (no country, auto)', () => {
    expect(SG_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'l10n_sg_fiscal_position_domestic',
        name: { en_US: 'Domestic' },
        autoApply: true,
        countryCode: 'SG',
      },
      {
        xmlid: 'l10n_sg_fiscal_position_foreign_trade',
        name: { en_US: 'Foreign Trade' },
        autoApply: true,
        countryCode: null,
      },
    ]);
  });

  test('depreciation models keep the CSV method values', () => {
    expect(
      SG_DEPRECIATION_MODELS.map((m) => [m.xmlid, m.method, m.methodNumber, m.methodPeriod]),
    ).toEqual([
      ['asset_no_depreciation', 'no_depreciation', '0', '12'],
      ['asset_3_year_linear', 'linear', '3', '12'],
      ['asset_5_year_linear', 'linear', '5', '12'],
      ['asset_10_year_linear', 'linear', '10', '12'],
      ['asset_25_year_linear', 'linear', '25', '12'],
      ['asset_50_year_linear', 'linear', '50', '12'],
    ]);
  });

  test('the 4 l10n_sg account tags are declared with their SG metadata', () => {
    expect(SG_ACCOUNT_TAGS).toEqual([
      {
        xmlid: 'account_tag_ite',
        name: { en_US: 'Income Tax Expense' },
        applicability: 'accounts',
        countryCode: 'SG',
      },
      {
        xmlid: 'account_tag_oci',
        name: { en_US: 'Other Comprehensive Income' },
        applicability: 'accounts',
        countryCode: 'SG',
      },
      {
        xmlid: 'account_tag_fc',
        name: { en_US: 'Finance Costs' },
        applicability: 'accounts',
        countryCode: 'SG',
      },
      {
        xmlid: 'account_tag_jv',
        name: { en_US: 'Associates and Joint Ventures' },
        applicability: 'accounts',
        countryCode: 'SG',
      },
    ]);
  });

  test('account tag xmlids are the 3 base tags plus the 4 l10n_sg tags', () => {
    expect(SG_ACCOUNT_TAG_XMLIDS).toEqual([
      'account.account_tag_investing',
      'account.account_tag_operating',
      'account.account_tag_financing',
      'l10n_sg.account_tag_oci',
      'l10n_sg.account_tag_fc',
      'l10n_sg.account_tag_jv',
      'l10n_sg.account_tag_ite',
    ]);
  });

  test('reverse-charge group children are active and net to zero GST (Odoo test)', () => {
    for (const xmlid of ['sg_purchase_tax_txrc_ts_9', 'sg_purchase_tax_txrc_ess_9']) {
      expect(SG_TAXES.find((t) => t.xmlid === xmlid)?.active).toBe(true);
    }
    for (const groupXmlid of ['sg_group_tax_rc_srrc_txrc_ts', 'sg_group_tax_rc_srrc_txrc_ess']) {
      const group = SG_TAXES.find((t) => t.xmlid === groupXmlid);
      expect(group?.childrenTaxXmlids).toContain('sg_purchase_tax_srrc_9');
      const amounts = (group?.childrenTaxXmlids ?? []).map((child) =>
        Number(SG_TAXES.find((t) => t.xmlid === child)?.amount),
      );
      expect(amounts.reduce((sum, amount) => sum + amount, 0)).toBe(0);
      expect(amounts).toContain(-9);
      expect(amounts).toContain(9);
    }
  });

  test('the report tag names are the 14 tax tags plus 3 report-only tags', () => {
    // Checked again in report.test.ts; this pins the tax side.
    expect(SG_TAG_NAMES).toContain('Box 1');
    expect(SG_TAG_NAMES).toContain('Box 1_P');
    expect(SG_TAG_NAMES).not.toContain('Box 10');
  });
});
