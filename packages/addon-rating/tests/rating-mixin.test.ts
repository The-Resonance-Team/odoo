import { describe, expect, test } from 'bun:test';

import {
  allowPublishRatingStats,
  computeRatingAvgText,
  computeRatingLastValue,
  computeRatingSatisfaction,
  computeRatingStats,
  defaultRatingParentFieldName,
  getRatingGrades,
  getRatingRepartition,
  getRatingStats,
  getRatingStatsPerRecord,
  planRatingMixinWrite,
  ratingDomain,
  searchRatingAvg,
} from '../index';

// Odoo 20 source: odoo-old/addons/rating/models/rating_mixin.py
//   last value :29-49, stats :52-59, search avg :61-73, avg text :76-78,
//   satisfaction :81-97, write :99-110, parent field :112-114,
//   _rating_domain :116-120, repartition :122-151, grades :153-173,
//   stats :175-193, stats per record :195-235, publish :238-240.

describe('ratingDomain', () => {
  test('is the normalized rating domain', () => {
    expect(ratingDomain('res.partner', [1, 2])).toEqual([
      ['res_model', '=', 'res.partner'],
      ['res_id', 'in', [1, 2]],
      ['consumed', '=', true],
    ]);
  });
});

describe('computeRatingLastValue', () => {
  const rows = [
    { resId: 1, rating: 3, consumed: true, writeDate: '2026-01-01 10:00:00', id: 5 },
    { resId: 1, rating: 5, consumed: true, writeDate: '2026-01-02 10:00:00', id: 2 },
    { resId: 1, rating: 1, consumed: false, writeDate: '2026-01-03 10:00:00', id: 9 },
    { resId: 2, rating: 2, consumed: true, writeDate: '2026-01-01 10:00:00', id: 3 },
    { resId: 2, rating: 4, consumed: true, writeDate: '2026-01-01 10:00:00', id: 4 },
  ];

  test('takes the latest consumed rating, id breaking date ties', () => {
    expect(computeRatingLastValue([1, 2], rows)).toEqual(
      new Map([
        [1, 5],
        [2, 4],
      ]),
    );
  });

  test('defaults to 0 without a consumed rating', () => {
    expect(computeRatingLastValue([3], rows)).toEqual(new Map([[3, 0]]));
    expect(computeRatingLastValue([], rows)).toEqual(new Map());
  });
});

describe('computeRatingStats', () => {
  test('counts and averages consumed ratings of at least 1', () => {
    const rows = [
      { resId: 1, rating: 5, consumed: true },
      { resId: 1, rating: 3, consumed: true },
      { resId: 1, rating: 0, consumed: true },
      { resId: 1, rating: 4, consumed: false },
      { resId: 2, rating: 1, consumed: true },
    ];
    expect(computeRatingStats([1, 2, 3], rows)).toEqual(
      new Map([
        [1, { ratingCount: 2, ratingAvg: 4 }],
        [2, { ratingCount: 1, ratingAvg: 1 }],
        [3, { ratingCount: 0, ratingAvg: 0 }],
      ]),
    );
  });
});

describe('searchRatingAvg', () => {
  const averages = new Map([
    [1, 4],
    [2, 2],
    [3, 3.5],
  ]);

  test('filters the averages with the operator at two decimals', () => {
    expect(searchRatingAvg('>', 3, averages)).toEqual([1, 3]);
    expect(searchRatingAvg('>=', 3, averages)).toEqual([1, 3]);
    expect(searchRatingAvg('<', 3, averages)).toEqual([2]);
  });

  test('treats values equal at two decimals as equal', () => {
    expect(searchRatingAvg('>=', 3, new Map([[1, 3.001]]))).toEqual([1]);
    expect(searchRatingAvg('<=', 3, new Map([[1, 3.001]]))).toEqual([1]);
    // Odoo's OPERATOR_MAPPING has no '=' operator.
    expect(searchRatingAvg('=', 3, new Map([[1, 3.001]]))).toBeNull();
  });

  test('returns null for an unknown operator (Odoo NotImplemented)', () => {
    expect(searchRatingAvg('like', 3, averages)).toBeNull();
  });

  test('the membership operator of a number mirrors the Python TypeError', () => {
    expect(() => searchRatingAvg('in', 3, averages)).toThrow(TypeError);
  });
});

describe('computeRatingAvgText', () => {
  test('maps the average to the selection', () => {
    expect(computeRatingAvgText(3.66)).toBe('top');
    expect(computeRatingAvgText(2.33)).toBe('ok');
    expect(computeRatingAvgText(1)).toBe('ko');
    expect(computeRatingAvgText(0)).toBe('none');
  });
});

describe('computeRatingSatisfaction', () => {
  test('is the happy percentage, or -1 without ratings', () => {
    const result = computeRatingSatisfaction(
      [1, 2, 3],
      [
        { resId: 1, rating: 5, count: 2 },
        { resId: 1, rating: 3, count: 1 },
        { resId: 2, rating: 1, count: 1 },
      ],
    );
    expect(result.get(1)).toBeCloseTo(200 / 3, 10);
    expect(result.get(2)).toBe(0);
    expect(result.get(3)).toBe(-1);
  });
});

describe('planRatingMixinWrite', () => {
  test('marks the res_name recompute when the record name is written', () => {
    expect(planRatingMixinWrite(['name'], 'name', null)).toEqual({
      recomputeResName: true,
      updateParentResId: false,
    });
  });

  test('marks the parent update when the parent field is written', () => {
    expect(planRatingMixinWrite(['parent_id'], 'name', 'parent_id')).toEqual({
      recomputeResName: false,
      updateParentResId: true,
    });
    expect(planRatingMixinWrite(['parent_id'], 'name', null)).toEqual({
      recomputeResName: false,
      updateParentResId: false,
    });
  });
});

describe('defaultRatingParentFieldName', () => {
  test('is no parent', () => {
    expect(defaultRatingParentFieldName()).toBeNull();
  });
});

describe('getRatingRepartition', () => {
  test('initializes 1-5 and rounds the rating to one decimal', () => {
    const repartition = getRatingRepartition([
      { rating: 4, count: 2 },
      { rating: 2.5, count: 1 },
    ]);
    expect([...repartition.entries()]).toEqual([
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 2],
      [5, 0],
      [2.5, 1],
    ]);
    expect(getRatingRepartition([{ rating: 3.6666, count: 1 }]).get(3.7)).toBe(1);
  });

  test('adds the average and total when asked', () => {
    const stats = getRatingRepartition(
      [
        { rating: 4, count: 2 },
        { rating: 2.5, count: 1 },
      ],
      true,
    );
    expect(stats.repartition.get(4)).toBe(2);
    expect(stats.avg).toBeCloseTo(3.5, 10);
    expect(stats.total).toBe(3);
  });
});

describe('getRatingGrades', () => {
  test('groups the repartition by grade', () => {
    expect(
      getRatingGrades(
        new Map([
          [5, 2],
          [3, 1],
          [1, 3],
        ]),
      ),
    ).toEqual({
      great: 2,
      okay: 1,
      bad: 3,
    });
  });
});

describe('getRatingStats', () => {
  test('converts the repartition to percentages', () => {
    const stats = getRatingStats([
      { rating: 5, count: 1 },
      { rating: 3, count: 1 },
      { rating: 1, count: 2 },
    ]);
    expect(stats.total).toBe(4);
    expect(stats.avg).toBeCloseTo(2.5, 10);
    expect([...stats.percent.entries()]).toEqual([
      [1, 50],
      [2, 0],
      [3, 25],
      [4, 0],
      [5, 25],
    ]);
  });
});

describe('getRatingStatsPerRecord', () => {
  test('computes total, average and percentages per record', () => {
    const result = getRatingStatsPerRecord(
      [1, 2],
      [
        { resId: 1, rating: 5, count: 2 },
        { resId: 1, rating: 3.7, count: 1 },
        { resId: 2, rating: 4, count: 1 },
      ],
    );
    const record1 = result.get(1)!;
    expect(record1.total).toBe(3);
    expect(record1.avg).toBeCloseTo(13.7 / 3, 10);
    expect(record1.percent.get(5)).toBeCloseTo(200 / 3, 10);
    expect(record1.percent.get(3)).toBeCloseTo(100 / 3, 10);
    expect(record1.percent.get(1)).toBe(0);
    const record2 = result.get(2)!;
    expect(record2.total).toBe(1);
    expect(record2.avg).toBe(4);
    expect(record2.percent.get(4)).toBe(100);
  });

  test('defaults to zeros without rows', () => {
    const record = getRatingStatsPerRecord([9], []).get(9)!;
    expect(record.total).toBe(0);
    expect(record.avg).toBe(0);
    expect([...record.percent.values()]).toEqual([0, 0, 0, 0, 0]);
  });

  test('rejects a row for an unknown record', () => {
    expect(() => getRatingStatsPerRecord([1], [{ resId: 2, rating: 5, count: 1 }])).toThrow(
      RangeError,
    );
  });
});

describe('allowPublishRatingStats', () => {
  test('is false by default', () => {
    expect(allowPublishRatingStats()).toBe(false);
  });
});
