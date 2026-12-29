import { describe, expect, test } from 'bun:test';

import {
  OPERATOR_MAPPING,
  RATING_TEXT,
  ratingAssertValue,
  ratingAvgToText,
  ratingToGrade,
  ratingToText,
  ratingToThreshold,
} from '../index';

// Odoo 20 source: odoo-old/addons/rating/models/rating_data.py
//   RATING_TEXT :21-26, _rating_avg_to_text :45-52, _rating_assert_value
//   :54-55, _rating_to_grade :57-64, _rating_to_text :66-75,
//   _rating_to_threshold :77-86, OPERATOR_MAPPING :28-34.

describe('RATING_TEXT selection', () => {
  test('keeps the Odoo values and untranslated labels', () => {
    expect(RATING_TEXT).toEqual([
      ['top', 'Happy'],
      ['ok', 'Neutral'],
      ['ko', 'Unhappy'],
      ['none', 'Not Rated yet'],
    ]);
  });
});

describe('ratingAvgToText', () => {
  test('maps the average through the 3.66 / 2.33 / 1 thresholds at two decimals', () => {
    expect(ratingAvgToText(5)).toBe('top');
    expect(ratingAvgToText(3.66)).toBe('top');
    expect(ratingAvgToText(3.655)).toBe('top');
    expect(ratingAvgToText(3.65)).toBe('ok');
    expect(ratingAvgToText(2.33)).toBe('ok');
    expect(ratingAvgToText(2.32)).toBe('ko');
    expect(ratingAvgToText(1)).toBe('ko');
    expect(ratingAvgToText(0.99)).toBe('none');
    expect(ratingAvgToText(0)).toBe('none');
  });
});

describe('ratingAssertValue', () => {
  test('accepts the inclusive 0-5 range', () => {
    expect(() => ratingAssertValue(0)).not.toThrow();
    expect(() => ratingAssertValue(2.5)).not.toThrow();
    expect(() => ratingAssertValue(5)).not.toThrow();
  });

  test('throws outside the range', () => {
    expect(() => ratingAssertValue(-0.01)).toThrow(RangeError);
    expect(() => ratingAssertValue(5.01)).toThrow(RangeError);
  });
});

describe('ratingToGrade', () => {
  test('great at 4, okay at 3, bad below', () => {
    expect(ratingToGrade(5)).toBe('great');
    expect(ratingToGrade(4)).toBe('great');
    expect(ratingToGrade(3.99)).toBe('okay');
    expect(ratingToGrade(3)).toBe('okay');
    expect(ratingToGrade(2.99)).toBe('bad');
    expect(ratingToGrade(0)).toBe('bad');
  });
});

describe('ratingToText', () => {
  test('top at 4, ok at 3, ko at 1, none below', () => {
    expect(ratingToText(5)).toBe('top');
    expect(ratingToText(4)).toBe('top');
    expect(ratingToText(3.99)).toBe('ok');
    expect(ratingToText(3)).toBe('ok');
    expect(ratingToText(2.99)).toBe('ko');
    expect(ratingToText(1)).toBe('ko');
    expect(ratingToText(0.9)).toBe('none');
    expect(ratingToText(0)).toBe('none');
  });
});

describe('ratingToThreshold', () => {
  test('the 0-1-3-5 image buckets', () => {
    expect(ratingToThreshold(5)).toBe(5);
    expect(ratingToThreshold(4)).toBe(5);
    expect(ratingToThreshold(3.99)).toBe(3);
    expect(ratingToThreshold(3)).toBe(3);
    expect(ratingToThreshold(2.99)).toBe(1);
    expect(ratingToThreshold(1)).toBe(1);
    expect(ratingToThreshold(0.99)).toBe(0);
    expect(ratingToThreshold(0)).toBe(0);
  });
});

describe('OPERATOR_MAPPING', () => {
  test('contains and excludes', () => {
    expect(OPERATOR_MAPPING.in(2, [1, 2])).toBe(true);
    expect(OPERATOR_MAPPING.in(3, [1, 2])).toBe(false);
    expect(OPERATOR_MAPPING['not in'](2, [1, 2])).toBe(false);
    expect(OPERATOR_MAPPING['not in'](3, [1, 2])).toBe(true);
  });

  test('compares numbers', () => {
    expect(OPERATOR_MAPPING['<'](1, 2)).toBe(true);
    expect(OPERATOR_MAPPING['<='](2, 2)).toBe(true);
    expect(OPERATOR_MAPPING['>'](3, 2)).toBe(true);
    expect(OPERATOR_MAPPING['>='](1, 2)).toBe(false);
  });

  test('membership of a non-iterable mirrors the Python TypeError', () => {
    expect(() => OPERATOR_MAPPING.in(2, 0)).toThrow(TypeError);
  });
});
