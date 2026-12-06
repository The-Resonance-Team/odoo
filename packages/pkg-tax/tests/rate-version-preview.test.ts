// ADR 0011 split preview: intentional new behavior in this rewrite, not Odoo
// parity. The preview is planning only: nothing is written and no accountant
// confirmation is recorded; confirming and writing are later service work.
import { describe, expect, test } from 'bun:test';

import {
  TaxRateVersionError,
  previewTaxRateVersions,
  selectTaxRateVersion,
  type GroupTaxRateVersionInput,
  type LeafTaxRateVersionInput,
  type TaxRateVersionInput,
} from '@odoo/pkg-tax/rate-version';

const percent = (
  amount: number,
  effectiveFrom: string | null,
  effectiveTo: string | null,
): LeafTaxRateVersionInput => ({ amount, amountType: 'percent', effectiveFrom, effectiveTo });

const groupVersion = (
  amount: number,
  effectiveFrom: string | null,
  effectiveTo: string | null,
): GroupTaxRateVersionInput => ({ amount, amountType: 'group', effectiveFrom, effectiveTo });

describe('previewTaxRateVersions', () => {
  test('single all-time 10 percent plus proposed 8 percent July to December previews the confirmed split', () => {
    const existing = [percent(10, null, null)];
    const proposed = percent(8, '2026-07-01', '2026-12-31');
    const preview = previewTaxRateVersions(existing, proposed);
    expect(preview).toEqual([
      { amount: 10, amountType: 'percent', effectiveFrom: null, effectiveTo: '2026-06-30' },
      { amount: 8, amountType: 'percent', effectiveFrom: '2026-07-01', effectiveTo: '2026-12-31' },
      { amount: 10, amountType: 'percent', effectiveFrom: '2027-01-01', effectiveTo: null },
    ]);
    // The previewed list is a real version list the selector can apply by date.
    expect(selectTaxRateVersion(preview, '1999-01-01').amount).toBe(10);
    expect(selectTaxRateVersion(preview, '2026-06-30').amount).toBe(10);
    expect(selectTaxRateVersion(preview, '2026-07-01').amount).toBe(8);
    expect(selectTaxRateVersion(preview, '2026-12-31').amount).toBe(8);
    expect(selectTaxRateVersion(preview, '2027-01-01').amount).toBe(10);
    expect(selectTaxRateVersion(preview, '2099-12-31').amount).toBe(10);
  });

  test('preview does not mutate or reuse the input version objects', () => {
    const existingVersion = percent(10, null, null);
    const existing = Object.freeze([Object.freeze(existingVersion)]);
    const proposed = Object.freeze(percent(8, '2026-07-01', '2026-12-31'));
    const preview = previewTaxRateVersions(existing, proposed);
    expect(existing).toEqual([
      { amount: 10, amountType: 'percent', effectiveFrom: null, effectiveTo: null },
    ]);
    expect(proposed).toEqual(percent(8, '2026-07-01', '2026-12-31'));
    expect(preview[0]).not.toBe(existingVersion);
    expect(preview[1]).not.toBe(proposed);
    expect(preview[2]).not.toBe(existingVersion);
    expect(preview).not.toBe(existing);
  });

  test('a proposed version at the same rate still previews three segments (no coalescing)', () => {
    const preview = previewTaxRateVersions(
      [percent(10, null, null)],
      percent(10, '2026-07-01', '2026-12-31'),
    );
    expect(preview).toEqual([
      { amount: 10, amountType: 'percent', effectiveFrom: null, effectiveTo: '2026-06-30' },
      { amount: 10, amountType: 'percent', effectiveFrom: '2026-07-01', effectiveTo: '2026-12-31' },
      { amount: 10, amountType: 'percent', effectiveFrom: '2027-01-01', effectiveTo: null },
    ]);
    expect(selectTaxRateVersion(preview, '2026-08-01').amount).toBe(10);
  });

  test('predecessor and successor step correctly over leap days, months and years', () => {
    const bounds = (preview: TaxRateVersionInput[]) =>
      preview.map((v) => [v.effectiveFrom, v.effectiveTo]);
    // Leap year: the day before 2024-03-01 is 2024-02-29.
    expect(
      bounds(
        previewTaxRateVersions([percent(10, null, null)], percent(8, '2024-03-01', '2024-03-31')),
      )[0],
    ).toEqual([null, '2024-02-29']);
    // Leap year: the day after 2024-02-28 is 2024-02-29.
    expect(
      bounds(
        previewTaxRateVersions([percent(10, null, null)], percent(8, '2024-02-01', '2024-02-28')),
      )[2],
    ).toEqual(['2024-02-29', null]);
    // Non-leap year: the day before 2026-03-01 is 2026-02-28.
    expect(
      bounds(
        previewTaxRateVersions([percent(10, null, null)], percent(8, '2026-03-01', '2026-03-31')),
      )[0],
    ).toEqual([null, '2026-02-28']);
    // A single leap day proposal is bracketed by Feb 28 and Mar 1.
    const leapDay = previewTaxRateVersions(
      [percent(10, null, null)],
      percent(8, '2024-02-29', '2024-02-29'),
    );
    expect(bounds(leapDay)).toEqual([
      [null, '2024-02-28'],
      ['2024-02-29', '2024-02-29'],
      ['2024-03-01', null],
    ]);
    expect(selectTaxRateVersion(leapDay, '2024-02-29').amount).toBe(8);
    expect(selectTaxRateVersion(leapDay, '2024-03-01').amount).toBe(10);
    // Year boundary: the day before 2026-01-01 is 2025-12-31.
    expect(
      bounds(
        previewTaxRateVersions([percent(10, null, null)], percent(8, '2026-01-01', '2026-01-31')),
      )[0],
    ).toEqual([null, '2025-12-31']);
  });

  test('a leaf tax can preview a group interval and a group tax a leaf interval', () => {
    const toGroup = previewTaxRateVersions(
      [percent(10, null, null)],
      groupVersion(0, '2026-07-01', '2026-12-31'),
    );
    expect(toGroup.map((v) => [v.amountType, v.amount])).toEqual([
      ['percent', 10],
      ['group', 0],
      ['percent', 10],
    ]);
    expect(selectTaxRateVersion(toGroup, '2026-08-01').amountType).toBe('group');
    expect(selectTaxRateVersion(toGroup, '2026-06-30').amountType).toBe('percent');
    const toLeaf = previewTaxRateVersions(
      [groupVersion(7, null, null)],
      percent(8, '2026-07-01', '2026-12-31'),
    );
    expect(toLeaf.map((v) => [v.amountType, v.amount])).toEqual([
      ['group', 7],
      ['percent', 8],
      ['group', 7],
    ]);
    expect(selectTaxRateVersion(toLeaf, '2026-08-01').amountType).toBe('percent');
    expect(selectTaxRateVersion(toLeaf, '2027-01-01').amountType).toBe('group');
  });

  test('the proposed calculation type and amount are preserved inside the period', () => {
    const preview = previewTaxRateVersions([percent(10, null, null)], {
      amount: 2.5,
      amountType: 'fixed',
      effectiveFrom: '2026-07-01',
      effectiveTo: '2026-07-31',
    });
    expect(preview[1]).toEqual({
      amount: 2.5,
      amountType: 'fixed',
      effectiveFrom: '2026-07-01',
      effectiveTo: '2026-07-31',
    });
    expect(preview.map((v) => v.amountType)).toEqual(['percent', 'fixed', 'percent']);
  });

  test('existing versions other than exactly one all-time version are unsupported, never guessed at', () => {
    const proposed = percent(8, '2026-07-01', '2026-12-31');
    const code = (fn: () => unknown): string => {
      try {
        fn();
      } catch (error) {
        if (error instanceof TaxRateVersionError) return error.code;
        throw error;
      }
      return 'no error';
    };
    expect(code(() => previewTaxRateVersions([], proposed))).toBe('no_versions');
    expect(
      code(() =>
        previewTaxRateVersions(
          [percent(10, null, '2026-06-30'), percent(12, '2026-07-01', null)],
          proposed,
        ),
      ),
    ).toBe('unsupported_preview');
    expect(code(() => previewTaxRateVersions([percent(10, '2026-01-01', null)], proposed))).toBe(
      'unsupported_preview',
    );
    expect(code(() => previewTaxRateVersions([percent(10, null, '2026-12-31')], proposed))).toBe(
      'unsupported_preview',
    );
    expect(() => previewTaxRateVersions([percent(10, '2026-01-01', null)], proposed)).toThrow(
      /exactly one existing all-time/,
    );
  });

  test('a proposed version without finite bounds is unsupported', () => {
    const existing = [percent(10, null, null)];
    expect(() => previewTaxRateVersions(existing, percent(8, null, '2026-12-31'))).toThrow(
      /finite/,
    );
    expect(() => previewTaxRateVersions(existing, percent(8, '2026-07-01', null))).toThrow(
      /finite/,
    );
    expect(() => previewTaxRateVersions(existing, percent(8, null, null))).toThrow(/finite/);
  });

  test('invalid proposed versions error instead of previewing', () => {
    const existing = [percent(10, null, null)];
    const code = (fn: () => unknown): string => {
      try {
        fn();
      } catch (error) {
        if (error instanceof TaxRateVersionError) return error.code;
        throw error;
      }
      return 'no error';
    };
    expect(
      code(() => previewTaxRateVersions(existing, percent(8, '2026-12-31', '2026-07-01'))),
    ).toBe('invalid_version');
    expect(
      code(() => previewTaxRateVersions(existing, percent(8, '2026-02-30', '2026-12-31'))),
    ).toBe('invalid_date');
    expect(
      code(() => previewTaxRateVersions(existing, percent(8, '0000-07-01', '2026-12-31'))),
    ).toBe('invalid_date');
    expect(
      code(() => previewTaxRateVersions(existing, percent(Number.NaN, '2026-07-01', '2026-12-31'))),
    ).toBe('invalid_version');
    const bogus = {
      amount: 8,
      amountType: 'bogus',
      effectiveFrom: '2026-07-01',
      effectiveTo: '2026-12-31',
    } as unknown as TaxRateVersionInput;
    expect(code(() => previewTaxRateVersions(existing, bogus))).toBe('invalid_version');
    expect(
      code(() => previewTaxRateVersions(existing, null as unknown as TaxRateVersionInput)),
    ).toBe('invalid_version');
  });

  test('a predecessor or successor outside the supported domain errors instead of dropping coverage', () => {
    const existing = [percent(10, null, null)];
    expect(() => previewTaxRateVersions(existing, percent(8, '0001-01-01', '0001-06-30'))).toThrow(
      /predecessor/,
    );
    expect(() => previewTaxRateVersions(existing, percent(8, '9999-07-01', '9999-12-31'))).toThrow(
      /successor/,
    );
    expect(() => previewTaxRateVersions(existing, percent(8, '0001-01-01', '9999-12-31'))).toThrow(
      /predecessor/,
    );
    const code = (fn: () => unknown): string => {
      try {
        fn();
      } catch (error) {
        if (error instanceof TaxRateVersionError) return error.code;
        throw error;
      }
      return 'no error';
    };
    expect(
      code(() => previewTaxRateVersions(existing, percent(8, '0001-01-01', '0001-06-30'))),
    ).toBe('preview_out_of_domain');
    expect(
      code(() => previewTaxRateVersions(existing, percent(8, '9999-07-01', '9999-12-31'))),
    ).toBe('preview_out_of_domain');
    // Just inside the domain works: predecessor 0001-01-01..0001-01-01 and successor from 9999-12-30 exist.
    expect(
      previewTaxRateVersions(existing, percent(8, '0001-01-02', '0001-01-02'))[0]?.effectiveTo,
    ).toBe('0001-01-01');
    expect(
      previewTaxRateVersions(existing, percent(8, '9999-12-30', '9999-12-30'))[2]?.effectiveFrom,
    ).toBe('9999-12-31');
  });
});
