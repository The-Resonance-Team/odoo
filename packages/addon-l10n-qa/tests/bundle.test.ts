import { describe, expect, test } from 'bun:test';

import { QA_ACCOUNTS, QA_COUNTS, QA_PROVENANCE } from '@odoo/addon-l10n-qa';

describe('QA bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 165 rows, 29 groups, 136 leaves, 31 roots, 158 Arabic names', () => {
    expect(QA_ACCOUNTS).toHaveLength(165);
    expect(QA_COUNTS.accountRows).toBe(165);
    expect(QA_COUNTS.groupRows).toBe(29);
    expect(QA_COUNTS.leafRows).toBe(136);
    expect(QA_COUNTS.rootRows).toBe(31);
    expect(QA_COUNTS.arabicNames).toBe(158);
    expect(QA_COUNTS.reconcileTrue).toBe(5);
    expect(QA_COUNTS.reconcileFalse).toBe(131);
  });

  test('provenance names the module, template and Odoo commit', () => {
    expect(QA_PROVENANCE['module']).toBe('l10n_qa');
    expect(QA_PROVENANCE['template']).toBe('qa');
    expect(QA_PROVENANCE['odooCommit']).toBe('67611077d3ee');
  });

  test('a leaf row keeps the CSV values exactly', () => {
    const row = QA_ACCOUNTS.find((r) => r.xmlid === 'qa_account_100201');
    expect(row).toEqual({
      xmlid: 'qa_account_100201',
      parentXmlid: 'qa_group_04',
      active: true,
      name: { en_US: 'Accounts Receivable', ar_001: 'الحسابات المدينة' },
      code: '100201',
      accountType: 'asset_receivable',
      reconcile: true,
    });
  });

  test('a group row is inactive, parentless and keeps its raw range code', () => {
    const row = QA_ACCOUNTS.find((r) => r.xmlid === 'qa_group_16');
    expect(row).toEqual({
      xmlid: 'qa_group_16',
      parentXmlid: null,
      active: false,
      // The source name has a leading space; translated fields are not stripped.
      name: { en_US: ' VAT', ar_001: 'ضريبة القيمة المضافة' },
      code: '2009',
      accountType: 'asset_current',
      reconcile: null,
    });
    const ranges = QA_ACCOUNTS.map((r) => r.code).filter((c) => c.includes('-'));
    expect(ranges.sort()).toEqual([
      '500600-500649',
      '500650-500699',
      '500800-500849',
      '500851-500899',
    ]);
  });

  test('an untranslated name has no ar_001 key', () => {
    const row = QA_ACCOUNTS.find((r) => r.xmlid === 'qa_account_200102');
    expect(row?.name).toEqual({ en_US: 'Trade Payables' });
  });

  test('every row has a name, a type, a unique xmlid and a unique code', () => {
    const xmlids = new Set(QA_ACCOUNTS.map((r) => r.xmlid));
    const codes = new Set(QA_ACCOUNTS.map((r) => r.code));
    expect(xmlids.size).toBe(QA_ACCOUNTS.length);
    expect(codes.size).toBe(QA_ACCOUNTS.length);
    for (const row of QA_ACCOUNTS) {
      expect(row.xmlid).not.toBe('');
      expect(row.name.en_US).not.toBe('');
      expect(row.accountType).not.toBe('');
    }
  });

  test('every parent exists and is a group row; every leaf hangs off one', () => {
    const byXmlid = new Map(QA_ACCOUNTS.map((r) => [r.xmlid, r]));
    for (const row of QA_ACCOUNTS) {
      if (row.parentXmlid === null) continue;
      const parent = byXmlid.get(row.parentXmlid);
      expect(parent).toBeDefined();
      expect(parent?.active).toBe(false);
    }
    expect(QA_ACCOUNTS.filter((r) => r.active === false).every((r) => r.parentXmlid === null)).toBe(
      true,
    );
  });
});
