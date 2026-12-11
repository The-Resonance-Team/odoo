import { describe, expect, test } from 'bun:test';
import {
  dummyIntervals,
  getDeficitAlreadyCovered,
  getPipelineIntervalsLocalDefault,
  getSourceExtraFieldsDomainDefault,
  getTimeRuleBreakHours,
  getTimeRuleEndWriteVals,
  getWriteSourceExtraSourceFieldsDefault,
  mergeActiveIv,
  mergeRuleOutputs,
  toLocalDate,
} from '@odoo/addon-hr-work-entry';

import { dt, makeRule } from './fixtures';

// Odoo 20 source:
// odoo-old/addons/hr_work_entry/models/hr_time_rule_source_mixin.py (pinned
// 67611077d3ee). No Odoo unit test covers these defaults directly.

describe('default hooks', () => {
  // _to_local_date (:13-27).
  test('the local date follows the employee timezone', () => {
    expect(toLocalDate('UTC', dt(9, 22))).toBe('2026-06-09');
    expect(toLocalDate('Europe/Brussels', dt(9, 22))).toBe('2026-06-10');
    expect(toLocalDate(null, dt(9, 22))).toBe('2026-06-09');
  });

  // _get_pipeline_intervals_local default (:79-95).
  test('the whole span is converted to local time', () => {
    expect(getPipelineIntervalsLocalDefault(dt(9, 8), dt(9, 17), 'UTC')).toEqual([
      [dt(9, 8), dt(9, 17)],
    ]);
    expect(getPipelineIntervalsLocalDefault(dt(9, 8), dt(9, 17), 'Europe/Brussels')).toEqual([
      [dt(9, 10), dt(9, 19)],
    ]);
  });

  // _get_source_extra_fields_domain (:97-104).
  test('no extra source field domain by default', () => {
    expect(getSourceExtraFieldsDomainDefault()).toEqual([]);
  });

  // _get_write_source_extra_source_fields (:106-113).
  test('no extra trigger field by default', () => {
    expect([...getWriteSourceExtraSourceFieldsDefault()]).toEqual([]);
  });

  // _get_time_rule_break_hours (:115-121).
  test('a missing break is zero', () => {
    expect(getTimeRuleBreakHours(null)).toBe(0);
    expect(getTimeRuleBreakHours(undefined)).toBe(0);
    expect(getTimeRuleBreakHours(1.5)).toBe(1.5);
  });

  // _get_time_rule_end_write_vals (:123-135).
  test('the end field is moved by default', () => {
    expect(getTimeRuleEndWriteVals('date_to', dt(9, 12))).toEqual({ date_to: dt(9, 12) });
  });
});

describe('deficit already covered', () => {
  // _get_time_rule_deficit_already_covered (:163-190). The search domain is
  // the caller's; existing rows are given.
  test('without an output type nothing is covered', () => {
    expect(
      getDeficitAlreadyCovered({
        ruleWorkEntryTypeId: null,
        employeeId: 1,
        startUtc: dt(9, 10),
        endUtc: dt(9, 12),
        existing: [{ spanStart: dt(9, 10), spanEnd: dt(9, 12) }],
      }),
    ).toBe(0);
  });

  test('the overlap with the window is summed', () => {
    expect(
      getDeficitAlreadyCovered({
        ruleWorkEntryTypeId: 2,
        employeeId: 1,
        startUtc: dt(9, 10, 30),
        endUtc: dt(9, 11, 30),
        existing: [
          { spanStart: dt(9, 10), spanEnd: dt(9, 11) },
          { spanStart: dt(9, 11, 30), spanEnd: dt(9, 12) },
        ],
      }),
    ).toBeCloseTo(0.5, 9);
  });
});

describe('merging', () => {
  // _merge_rule_outputs (:225-233).
  test('outputs concatenate per employee and source', () => {
    const merged = mergeRuleOutputs(
      new Map([[1, new Map([[1, ['a']]])]]),
      new Map([
        [
          1,
          new Map([
            [1, ['b']],
            [2, ['c']],
          ]),
        ],
      ]),
    );
    expect(merged.get(1)?.get(1)).toEqual(['a', 'b']);
    expect(merged.get(1)?.get(2)).toEqual(['c']);
  });

  // _merge_active_iv (:235-242).
  test('active intervals unite per employee and source', () => {
    const merged = mergeActiveIv(
      new Map([[1, new Map([[1, dummyIntervals([[dt(9, 8), dt(9, 10)]])]])]]),
      new Map([[1, new Map([[1, dummyIntervals([[dt(9, 10), dt(9, 12)]])]])]]),
    );
    expect([...merged.get(1)!.get(1)!]).toEqual([[dt(9, 8), dt(9, 12), null]]);
  });
});

describe('rule hooks', () => {
  test('the default premium pay set is empty', () => {
    const rule = makeRule();
    expect(rule.pp).toBeUndefined();
  });
});
