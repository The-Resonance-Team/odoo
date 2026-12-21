import { describe, expect, test } from 'bun:test';

import { lkResequenceNames, type LkResequenceEntry } from '@odoo/addon-l10n-lk';

const entry = (id: number, currentName: string | null, serverDate: string): LkResequenceEntry => ({
  id,
  currentName,
  serverDate,
});

describe('lkResequenceNames (l10n_lk account_resequence.py)', () => {
  test('a month boundary uses each record month abbreviation', () => {
    // Odoo test_resequence_updates_month_abbr_on_boundary
    const entries = [
      entry(1, '26MAY_X1_00001', '2026-05-31'),
      entry(2, '26JUN_X1_00002', '2026-06-01'),
    ];
    const result = lkResequenceNames(entries, '26MAY_X1_00010');
    expect(result?.newByName).toEqual({ '1': '26MAY_X1_00010', '2': '26JUN_X1_00011' });
    expect(result?.newByDate).toEqual({ '1': '26MAY_X1_00010', '2': '26JUN_X1_00011' });
  });

  test('the journal code of first_name is preserved', () => {
    // Odoo test_resequence_preserves_journal_code
    const entries = [
      entry(1, '26MAY_BRANCH1_00001', '2026-05-15'),
      entry(2, '26MAY_BRANCH1_00002', '2026-05-20'),
    ];
    const result = lkResequenceNames(entries, '26MAY_BRANCH1_00100');
    expect(result?.newByName).toEqual({ '1': '26MAY_BRANCH1_00100', '2': '26MAY_BRANCH1_00101' });
  });

  test('by-date orders on the server date, earlier date first', () => {
    // Odoo test_resequence_by_date_sorting
    const entries = [
      entry(1, '26MAY_X1_00001', '2026-05-20'),
      entry(2, '26MAY_X1_00002', '2026-05-15'),
    ];
    const result = lkResequenceNames(entries, '26MAY_X1_00010');
    expect(result?.newByDate).toEqual({ '2': '26MAY_X1_00010', '1': '26MAY_X1_00011' });
  });

  test('by-date across months uses the per-record month', () => {
    // Odoo test_resequence_by_date_cross_month_uses_per_record_abbr
    const entries = [
      entry(1, '26MAY_X1_00001', '2026-05-20'),
      entry(2, '26MAY_X1_00002', '2026-05-15'),
      entry(3, '26JUN_X1_00003', '2026-06-15'),
    ];
    const result = lkResequenceNames(entries, '26MAY_X1_00010');
    expect(result?.newByDate).toEqual({
      '2': '26MAY_X1_00010',
      '1': '26MAY_X1_00011',
      '3': '26JUN_X1_00012',
    });
  });

  test('a draft without a name sorts first by current seq 0', () => {
    // Odoo test_resequence_draft_without_name_no_crash
    const entries = [entry(1, '26MAY_X1_00001', '2026-05-15'), entry(2, null, '2026-05-20')];
    const result = lkResequenceNames(entries, '26MAY_X1_00010');
    expect(result?.newByName).toEqual({ '2': '26MAY_X1_00010', '1': '26MAY_X1_00011' });
  });

  test('ties fall through date, then name, then id', () => {
    const entries = [
      entry(3, '26MAY_X1_00005', '2026-05-15'),
      entry(1, '26MAY_X1_00005', '2026-05-15'),
      entry(2, '26MAY_X1_00005', '2026-05-14'),
    ];
    const result = lkResequenceNames(entries, '26MAY_X1_00010');
    expect(result?.newByName).toEqual({
      '2': '26MAY_X1_00010',
      '1': '26MAY_X1_00011',
      '3': '26MAY_X1_00012',
    });
  });

  test('a non-LK first name falls back to the standard computation', () => {
    expect(
      lkResequenceNames([entry(1, '26MAY_X1_00001', '2026-05-15')], 'INV/2026/00010'),
    ).toBeNull();
  });
});
