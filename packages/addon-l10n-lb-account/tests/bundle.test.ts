import { describe, expect, test } from 'bun:test';

import {
  LB_ACCOUNTS,
  LB_COUNTS,
  LB_FISCAL_POSITIONS,
  LB_PROVENANCE,
  LB_TAXES,
  LB_TAX_GROUPS,
  normalizeLbAccountCode,
} from '@odoo/addon-l10n-lb-account';

describe('lb bundle (generated from the pinned Odoo 20 CSVs)', () => {
  test('counts match the source files', () => {
    expect(LB_COUNTS).toEqual({
      accountRows: 585,
      accountGroups: 212,
      accountLeaves: 373,
      taxGroups: 3,
      fiscalPositions: 2,
      taxes: 8,
      repartitionLines: 32,
      fiscalPositionLinks: 8,
      originalTaxLinks: 2,
    });
  });

  test('provenance is the pinned Odoo 20 commit', () => {
    expect(LB_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(LB_PROVENANCE.sources).toContain('models/template_lb.py');
    expect(LB_PROVENANCE.sources).toContain('data/template/account.account-lb.csv');
  });

  test('account xmlids and codes are unique and every parent exists', () => {
    const xmlids = new Set(LB_ACCOUNTS.map((row) => row.xmlid));
    const codes = new Set(LB_ACCOUNTS.map((row) => row.code));
    expect(xmlids.size).toBe(LB_ACCOUNTS.length);
    expect(codes.size).toBe(LB_ACCOUNTS.length);
    for (const row of LB_ACCOUNTS) {
      if (row.parentXmlid !== null) expect(xmlids.has(row.parentXmlid)).toBe(true);
    }
  });

  test('groups are inactive roots and accounts are active children', () => {
    const groups = LB_ACCOUNTS.filter((row) => row.active === false);
    const leaves = LB_ACCOUNTS.filter((row) => row.active === true);
    expect(groups).toHaveLength(212);
    expect(leaves).toHaveLength(373);
    expect(groups.every((row) => row.parentXmlid === null)).toBe(true);
    expect(leaves.filter((row) => row.parentXmlid === null).map((row) => row.xmlid)).toEqual([
      'lb_account_101401',
      'lb_account_101402',
    ]);
  });

  test('every account code is already normalized for code_digits 6', () => {
    for (const row of LB_ACCOUNTS) {
      expect(normalizeLbAccountCode(row.code, row.active === true)).toBe(row.code);
    }
  });

  test('the three tax groups are on base.lb', () => {
    expect(LB_TAX_GROUPS.map((row) => row.countryCode)).toEqual(['LB', 'LB', 'LB']);
    expect(LB_TAX_GROUPS.map((row) => row.xmlid)).toEqual([
      'lb_tax_vat_11',
      'lb_tax_vat_0',
      'lb_tax_vat_exempt',
    ]);
  });

  test('the two fiscal positions are auto-applying, Lebanon by country', () => {
    expect(LB_FISCAL_POSITIONS).toEqual([
      expect.objectContaining({
        xmlid: 'account_fiscal_position_lebanon',
        sequence: 19,
        autoApply: true,
        countryCode: 'LB',
      }),
      expect.objectContaining({
        xmlid: 'account_fiscal_position_non_lebanon',
        sequence: 20,
        autoApply: true,
        countryCode: null,
      }),
    ]);
  });

  test('every tax has a group and four repartition lines', () => {
    expect(LB_TAXES).toHaveLength(8);
    for (const tax of LB_TAXES) {
      expect(tax.taxGroupXmlid).not.toBeNull();
      expect(tax.repartitionLines).toHaveLength(4);
      expect(tax.repartitionLines.map((line) => line.documentType)).toEqual([
        'invoice',
        'invoice',
        'refund',
        'refund',
      ]);
      expect(tax.repartitionLines.map((line) => line.repartitionType)).toEqual([
        'base',
        'tax',
        'base',
        'tax',
      ]);
    }
  });
});
