import { describe, expect, test } from 'bun:test';

import { buildRecycleRuleDomain, planRecycleSearch, splitEvery } from '../index';

// Odoo 20 source: data_recycle_model.py:118-181.

const dateField = { name: 'date', type: 'date' };
const datetimeField = { name: 'last_login', type: 'datetime' };

describe('buildRecycleRuleDomain (data_recycle_model.py:130-137)', () => {
  test('an empty domain and no time field is the true domain', () => {
    expect(buildRecycleRuleDomain({ now: new Date(Date.UTC(2024, 0, 1)) })).toEqual([]);
    expect(buildRecycleRuleDomain({ domain: '[]', now: new Date(Date.UTC(2024, 0, 1)) })).toEqual(
      [],
    );
    expect(buildRecycleRuleDomain({ domain: '', now: new Date(Date.UTC(2024, 0, 1)) })).toEqual([]);
  });

  test('parses a stored domain literal', () => {
    // test_recycle_domain: "[('name', 'not ilike', '0')]".
    expect(
      buildRecycleRuleDomain({
        domain: "[('name', 'not ilike', '0')]",
        now: new Date(Date.UTC(2024, 0, 1)),
      }),
    ).toEqual([['name', 'not ilike', '0']]);
  });

  test('accepts a bare leaf tuple like Domain()', () => {
    expect(
      buildRecycleRuleDomain({ domain: "('name', '=', 'x')", now: new Date(Date.UTC(2024, 0, 1)) }),
    ).toEqual([['name', '=', 'x']]);
  });

  test('keeps operators and literal values', () => {
    expect(
      buildRecycleRuleDomain({
        domain: "['|', ('active', '=', True), ('date', '=', None), ('count', '>', 1_000)]",
        now: new Date(Date.UTC(2024, 0, 1)),
      }),
    ).toEqual(['|', ['active', '=', true], ['date', '=', null], ['count', '>', 1000]]);
  });

  test('a date time field compares a calendar day', () => {
    expect(
      buildRecycleRuleDomain({
        timeField: dateField,
        timeFieldDelta: 1,
        timeFieldDeltaUnit: 'months',
        now: new Date(Date.UTC(2024, 2, 31)),
      }),
    ).toEqual([['date', '<=', '2024-02-29']]);
  });

  test('a datetime time field compares a naive datetime', () => {
    expect(
      buildRecycleRuleDomain({
        timeField: datetimeField,
        timeFieldDelta: 2,
        timeFieldDeltaUnit: 'weeks',
        now: new Date(Date.UTC(2024, 2, 31, 10, 20, 30)),
      }),
    ).toEqual([['last_login', '<=', '2024-03-17 10:20:30']]);
  });

  test('appends the time condition to the stored domain', () => {
    expect(
      buildRecycleRuleDomain({
        domain: "[('active', '=', True)]",
        timeField: dateField,
        timeFieldDelta: 1,
        timeFieldDeltaUnit: 'years',
        now: new Date(Date.UTC(2024, 0, 1)),
      }),
    ).toEqual([
      ['active', '=', true],
      ['date', '<=', '2023-01-01'],
    ]);
  });

  test('a zero delta or an empty unit skips the time condition', () => {
    const base = { timeField: dateField, now: new Date(Date.UTC(2024, 0, 1)) };
    expect(
      buildRecycleRuleDomain({ ...base, timeFieldDelta: 0, timeFieldDeltaUnit: 'days' }),
    ).toEqual([]);
    expect(buildRecycleRuleDomain({ ...base, timeFieldDelta: 1, timeFieldDeltaUnit: '' })).toEqual(
      [],
    );
  });

  test('an unknown unit raises like relativedelta', () => {
    expect(() =>
      buildRecycleRuleDomain({
        timeField: dateField,
        timeFieldDelta: 1,
        timeFieldDeltaUnit: 'hours',
        now: new Date(Date.UTC(2024, 0, 1)),
      }),
    ).toThrow();
  });

  test('an invalid literal raises like ast.literal_eval', () => {
    expect(() =>
      buildRecycleRuleDomain({ domain: "[('name', '=', ]", now: new Date(Date.UTC(2024, 0, 1)) }),
    ).toThrow();
  });
});

describe('planRecycleSearch (data_recycle_model.py:138-141)', () => {
  test('archived records are searched only when asked', () => {
    expect(planRecycleSearch({ now: new Date() }).activeTest).toBe(true);
    expect(planRecycleSearch({ includeArchived: true, now: new Date() }).activeTest).toBe(false);
  });
});

describe('splitEvery (odoo/tools/misc.py:630-640)', () => {
  test('splits into chunks with a shorter last piece', () => {
    expect(splitEvery(2, [1, 2, 3, 4, 5])).toEqual([[1, 2], [3, 4], [5]]);
    expect(splitEvery(3, [])).toEqual([]);
    expect(splitEvery(1, ['a', 'b'])).toEqual([['a'], ['b']]);
  });

  test('a zero size yields nothing and a negative one raises', () => {
    expect(splitEvery(0, [1, 2])).toEqual([]);
    expect(() => splitEvery(-1, [1, 2])).toThrow();
  });
});
