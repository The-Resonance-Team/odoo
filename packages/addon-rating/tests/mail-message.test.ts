import { describe, expect, test } from 'bun:test';

import {
  NEGATIVE_OPERATORS,
  computeRatingId,
  computeRatingValue,
  getEmptyDomain,
  searchRatingValue,
} from '../index';

// Odoo 20 source: odoo-old/addons/rating/models/mail_message.py
//   rating_id :17-22, rating_value :24-27, search :29-39, empty domain :70-71.
// odoo/orm/domains.py NEGATIVE_CONDITION_OPERATORS :126-135.

describe('computeRatingId', () => {
  test('takes the latest consumed rating by create_date', () => {
    expect(
      computeRatingId([
        { id: 1, rating: 5, consumed: true, createDate: '2026-01-01 10:00:00' },
        { id: 2, rating: 3, consumed: true, createDate: '2026-01-02 10:00:00' },
        { id: 3, rating: 1, consumed: false, createDate: '2026-01-03 10:00:00' },
      ]),
    ).toBe(2);
  });

  test('keeps the record order on equal dates and is empty without consumed ratings', () => {
    expect(
      computeRatingId([
        { id: 4, rating: 5, consumed: true, createDate: '2026-01-01 10:00:00' },
        { id: 5, rating: 2, consumed: true, createDate: '2026-01-01 10:00:00' },
      ]),
    ).toBe(4);
    expect(computeRatingId([{ id: 6, rating: 5, consumed: false }])).toBeNull();
    expect(computeRatingId([])).toBeNull();
  });
});

describe('computeRatingValue', () => {
  test('is the rating value or 0', () => {
    expect(computeRatingValue({ rating: 4 })).toBe(4);
    expect(computeRatingValue(null)).toBe(0);
    expect(computeRatingValue(undefined)).toBe(0);
  });
});

describe('NEGATIVE_OPERATORS', () => {
  test('matches the Odoo domain list', () => {
    expect([...NEGATIVE_OPERATORS].sort()).toEqual([
      '!=',
      'not =ilike',
      'not =like',
      'not any',
      'not any!',
      'not ilike',
      'not in',
      'not like',
    ]);
  });
});

describe('searchRatingValue', () => {
  test('builds the any! domain over consumed ratings', () => {
    expect(searchRatingValue('=', 3)).toEqual({
      field: 'rating_ids',
      operator: 'any!',
      condition: [
        ['consumed', '=', true],
        ['rating', '=', 3],
      ],
    });
    expect(searchRatingValue('>', 3)).toEqual({
      field: 'rating_ids',
      operator: 'any!',
      condition: [
        ['consumed', '=', true],
        ['rating', '>', 3],
      ],
    });
  });

  test('returns null for the negative operators (Odoo NotImplemented)', () => {
    expect(searchRatingValue('!=', 3)).toBeNull();
    expect(searchRatingValue('not in', [3])).toBeNull();
  });

  test('ORs with no rating when searching in a list containing 0', () => {
    expect(searchRatingValue('in', [0, 5])).toEqual({
      or: [
        {
          field: 'rating_ids',
          operator: 'any!',
          condition: [
            ['consumed', '=', true],
            ['rating', 'in', [0, 5]],
          ],
        },
        ['rating_ids', '=', false],
      ],
    });
    expect(searchRatingValue('in', [5])).toEqual({
      field: 'rating_ids',
      operator: 'any!',
      condition: [
        ['consumed', '=', true],
        ['rating', 'in', [5]],
      ],
    });
  });
});

describe('getEmptyDomain', () => {
  test('appends rating_value = 0 to the parent domain', () => {
    expect(getEmptyDomain()).toEqual([['rating_value', '=', 0]]);
    expect(getEmptyDomain([['active', '=', true]])).toEqual([
      ['active', '=', true],
      ['rating_value', '=', 0],
    ]);
  });
});
