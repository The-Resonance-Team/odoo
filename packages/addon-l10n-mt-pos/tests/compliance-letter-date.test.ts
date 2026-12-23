import { describe, expect, test } from 'bun:test';

import { dayOrdinalSuffix, formatComplianceLetterDate } from '@odoo/addon-l10n-mt-pos';

// Source: odoo-old/addons/l10n_mt_pos/wizards/compliance_letter.py:24-29
// (Odoo 20 @ 67611077d3ee). Odoo formats with Babel in the user's language;
// the expected values below are Babel's en output for "MMMM d'th', Y".

describe('dayOrdinalSuffix', () => {
  // The dict of :28 plus the 11-13 exception.
  const suffixes: ReadonlyArray<readonly [number, string]> = [
    [1, 'st'],
    [2, 'nd'],
    [3, 'rd'],
    [4, 'th'],
    [5, 'th'],
    [10, 'th'],
    [11, 'th'],
    [12, 'th'],
    [13, 'th'],
    [14, 'th'],
    [20, 'th'],
    [21, 'st'],
    [22, 'nd'],
    [23, 'rd'],
    [24, 'th'],
    [30, 'th'],
    [31, 'st'],
  ];
  for (const [day, suffix] of suffixes) {
    test(`day ${day} takes ${suffix}`, () => {
      expect(dayOrdinalSuffix(day)).toBe(suffix);
    });
  }
});

describe('formatComplianceLetterDate', () => {
  const MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  test('formats the day with its ordinal suffix', () => {
    expect(formatComplianceLetterDate({ year: 2026, month: 12, day: 23 })).toBe(
      'December 23rd, 2026',
    );
  });

  test('does not zero-pad the day', () => {
    expect(formatComplianceLetterDate({ year: 2026, month: 5, day: 5 })).toBe('May 5th, 2026');
  });

  test('keeps th for 11, 12 and 13', () => {
    for (const day of [11, 12, 13]) {
      expect(formatComplianceLetterDate({ year: 2026, month: 3, day })).toBe(
        `March ${day}th, 2026`,
      );
    }
  });

  test('names every month', () => {
    MONTHS.forEach((month, index) => {
      expect(formatComplianceLetterDate({ year: 2026, month: index + 1, day: 1 })).toBe(
        `${month} 1st, 2026`,
      );
    });
  });

  test('accepts a leap day only in a leap year', () => {
    expect(formatComplianceLetterDate({ year: 2024, month: 2, day: 29 })).toBe(
      'February 29th, 2024',
    );
    expect(() => formatComplianceLetterDate({ year: 2025, month: 2, day: 29 })).toThrow(RangeError);
  });

  test('rejects impossible calendar dates', () => {
    const invalid = [
      { year: 2026, month: 0, day: 1 },
      { year: 2026, month: 13, day: 1 },
      { year: 2026, month: 4, day: 31 },
      { year: 2026, month: 1, day: 0 },
      { year: 2026, month: 1, day: 32 },
      { year: 0, month: 1, day: 1 },
    ];
    for (const date of invalid) {
      expect(() => formatComplianceLetterDate(date)).toThrow(RangeError);
    }
  });
});
