import { describe, expect, test } from 'bun:test';

import {
  LU_ACCOUNTS,
  LU_ACCOUNT_TAGS,
  LU_COUNTS,
  LU_FISCAL_POSITIONS,
  LU_PROVENANCE,
  LU_REPORT_TAG_NAMES,
  LU_TAXES,
  LU_TAX_GROUPS,
  LU_TAX_TAG_NAMES,
} from '@odoo/addon-l10n-lu';

const account = (xmlid: string) => {
  const row = LU_ACCOUNTS.find((a) => a.xmlid === xmlid);
  if (!row) throw new Error(`unknown account ${xmlid}`);
  return row;
};

describe('LU bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 746 accounts, 60 tags, 12 groups, 5 positions, 199 taxes, 1006 lines', () => {
    expect(LU_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(LU_PROVENANCE.module).toBe('l10n_lu');
    expect(LU_COUNTS).toEqual({
      accountRows: 746,
      accountTags: 60,
      taxGroups: 12,
      fiscalPositions: 5,
      taxes: 199,
      repartitionLines: 1006,
      taxTagLinks: 838,
      distinctTaxTagNames: 104,
      fiscalPositionLinks: 271,
      originalTaxLinks: 127,
      accountTagLinks: 152,
    });
    expect(LU_ACCOUNTS).toHaveLength(746);
    expect(LU_ACCOUNT_TAGS).toHaveLength(60);
    expect(LU_TAX_GROUPS).toHaveLength(12);
    expect(LU_FISCAL_POSITIONS).toHaveLength(5);
    expect(LU_TAXES).toHaveLength(199);
  });

  test('translated CSV columns keep their generic language codes', () => {
    expect(account('lu_2011_account_101').name).toEqual({
      en_US: 'Subscribed capital',
      de: 'Gezeichnetes Kapital',
      fr: 'Capital souscrit',
    });
    // An empty translated cell is absent, not an empty string.
    expect(account('lu_2020_account_6181').name.fr).toBeUndefined();
    expect(LU_TAX_GROUPS[0]?.name).toEqual({ en_US: '0% VAT', fr: 'TVA 0%', de: 'MwSt. 0%' });
    expect(LU_TAX_GROUPS[0]?.countryCode).toBe('LU');
  });

  test('account codes are raw CSV codes, unique and 2-6 digits', () => {
    const codes = LU_ACCOUNTS.map((a) => a.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.every((c) => /^\d{2,6}$/.test(c))).toBe(true);
    expect(account('lu_2011_account_61333').code).toBe('61333');
    expect(LU_ACCOUNTS.filter((a) => a.accountType === 'expense')).toHaveLength(260);
  });

  test('tax rows group the inline line and every blank-id continuation row', () => {
    const tax = LU_TAXES.find((t) => t.xmlid === 'lu_2015_tax_AB-EC-14');
    expect(tax).toBeDefined();
    expect(tax?.name).toEqual({ en_US: '14% EC G' });
    expect(tax?.amount).toBe('14.0');
    expect(tax?.amountType).toBe('percent');
    expect(tax?.typeTaxUse).toBe('purchase');
    expect(tax?.taxGroupXmlid).toBe('tax_group_14');
    expect(tax?.fiscalPositionXmlids).toEqual(['account_fiscal_position_template_LU_EC']);
    expect(tax?.originalTaxXmlids).toEqual(['lu_2015_tax_AB-PA-14']);
    expect(tax?.repartitionLines.map((l) => `${l.repartitionType}:${l.documentType}`)).toEqual([
      'base:invoice',
      'tax:invoice',
      'tax:invoice',
      'base:refund',
      'tax:refund',
      'tax:refund',
    ]);
    expect(tax?.repartitionLines.map((l) => l.factorPercent)).toEqual([
      '100',
      '-100',
      '100',
      '100',
      '-100',
      '100',
    ]);
    expect(tax?.repartitionLines[1]?.accountXmlid).toBe('lu_2020_account_461411');
  });

  test('tax amounts stay exact decimal text; uses and active flags are pinned', () => {
    expect(new Set(LU_TAXES.map((t) => t.amount))).toEqual(
      new Set(['0.0', '3.0', '7.0', '8.0', '13.0', '14.0', '16.0', '17.0']),
    );
    expect(LU_TAXES.every((t) => t.amountType === 'percent')).toBe(true);
    expect(LU_TAXES.filter((t) => t.typeTaxUse === 'sale')).toHaveLength(30);
    expect(LU_TAXES.filter((t) => t.typeTaxUse === 'purchase')).toHaveLength(169);
    expect(LU_TAXES.filter((t) => t.active === false)).toHaveLength(151);
    expect(LU_TAXES.filter((t) => t.active === null)).toHaveLength(48);
  });

  test('every reference in the bundle resolves inside it', () => {
    const accountIds = new Set(LU_ACCOUNTS.map((a) => a.xmlid));
    const tagIds = new Set(LU_ACCOUNT_TAGS.map((t) => t.xmlid));
    const groupIds = new Set(LU_TAX_GROUPS.map((g) => g.xmlid));
    const taxIds = new Set(LU_TAXES.map((t) => t.xmlid));
    const positionIds = new Set(LU_FISCAL_POSITIONS.map((f) => f.xmlid));
    for (const tax of LU_TAXES) {
      if (tax.taxGroupXmlid) expect(groupIds.has(tax.taxGroupXmlid)).toBe(true);
      for (const fp of tax.fiscalPositionXmlids) expect(positionIds.has(fp)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxIds.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountIds.has(line.accountXmlid)).toBe(true);
      }
    }
    for (const acc of LU_ACCOUNTS) {
      for (const tag of acc.tagXmlids) expect(tagIds.has(tag)).toBe(true);
    }
  });

  test('account tags are l10n_lu module data for LU, all on accounts', () => {
    expect(LU_ACCOUNT_TAGS.every((t) => t.xmlid.startsWith('l10n_lu.'))).toBe(true);
    expect(LU_ACCOUNT_TAGS.every((t) => t.applicability === 'accounts')).toBe(true);
    expect(LU_ACCOUNT_TAGS.every((t) => t.countryCode === 'LU')).toBe(true);
  });

  test('tax tag names: 104 in the chart, all referenced by the report, 24 report-only', () => {
    expect(LU_TAX_TAG_NAMES).toHaveLength(104);
    const reportTags = new Set(LU_REPORT_TAG_NAMES);
    expect(LU_TAX_TAG_NAMES.every((t) => reportTags.has(t))).toBe(true);
    expect(LU_REPORT_TAG_NAMES.filter((t) => !LU_TAX_TAG_NAMES.includes(t))).toHaveLength(24);
  });

  test('fiscal positions keep their sequence and targeting', () => {
    expect(LU_FISCAL_POSITIONS.map((f) => f.sequence)).toEqual([20, 10, 40, 30, 50]);
    expect(
      LU_FISCAL_POSITIONS.filter((f) => f.countryGroupXmlid === 'account.europe_vat').map(
        (f) => f.xmlid,
      ),
    ).toEqual([
      'account_fiscal_position_template_private_LU_IC',
      'account_fiscal_position_template_LU_IC',
    ]);
    expect(LU_FISCAL_POSITIONS.filter((f) => f.vatRequired).map((f) => f.xmlid)).toEqual([
      'account_fiscal_position_template_LU_IC',
    ]);
    expect(LU_FISCAL_POSITIONS[0]?.countryCode).toBe('LU');
  });
});
