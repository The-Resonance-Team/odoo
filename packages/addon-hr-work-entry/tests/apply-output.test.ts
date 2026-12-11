import { describe, expect, test } from 'bun:test';
import { applyOutput, dummyIntervals, naiveDate, type PipelineInterval } from '../index';

import { applyInput, dt, excessMap, makeOutputSource, makeRule } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:695-951
// (pinned 67611077d3ee). Cases follow
// hr_attendance/tests/test_hr_time_rule_pipeline.py where named.

describe('excess planning', () => {
  // Odoo case: test_partial_overtime_break_stays_on_source_else_branch
  // (test_hr_time_rule_pipeline.py:166-211): the source is cut at the overtime
  // start and keeps its break; the overtime record carries none.
  test('else branch cuts the source and creates the output', () => {
    const rule = makeRule({ id: 2, workEntryTypeId: 2 });
    const result = applyOutput(
      applyInput({
        excess: excessMap(rule, dt(9, 17), dt(9, 19)),
        sources: new Map([
          [
            1,
            makeOutputSource({
              id: 1,
              spanStart: dt(9, 8),
              spanEnd: dt(9, 19),
              getBreakHours: () => 1,
            }),
          ],
        ]),
      }),
    );
    expect(result.created).toHaveLength(1);
    expect(result.created![0]).toMatchObject({ kind: 'output', ruleId: 2 });
    expect((result.created![0].startUtc as Date).getTime()).toBe(dt(9, 17).getTime());
    expect((result.created![0].endUtc as Date).getTime()).toBe(dt(9, 19).getTime());
    expect(result.sourceWrites).toHaveLength(1);
    expect(result.sourceWrites[0].values.spanEnd).toEqual(dt(9, 17));
    expect(result.sourceWrites[0].values.breakDuration).toBeCloseTo(1, 9);
    expect(result.excessAlloc).toHaveLength(1);
    expect(result.excessAlloc[0]).toMatchObject({
      ruleId: 2,
      hours: 2,
      logSource: { kind: 'created', index: 0 },
    });
  });

  // Odoo case: test_output_at_check_in_break_moves_to_regular_remainder
  // (test_hr_time_rule_pipeline.py:443-477): the source becomes the output and
  // the regular remainder keeps the break.
  test('in-place branch reclassifies the source and creates the remainder', () => {
    const rule = makeRule({ id: 2, workEntryTypeId: 2 });
    const result = applyOutput(
      applyInput({
        excess: excessMap(rule, dt(9, 3), dt(9, 5)),
        sources: new Map([
          [
            1,
            makeOutputSource({
              id: 1,
              spanStart: dt(9, 3),
              spanEnd: dt(9, 12),
              getBreakHours: () => 1,
            }),
          ],
        ]),
      }),
    );
    expect(result.sourceWrites[0].values).toMatchObject({
      workEntryTypeId: 2,
      timeRuleId: 2,
      breakDuration: 0,
    });
    expect((result.sourceWrites[0].values.spanEnd as Date).getTime()).toBe(dt(9, 5).getTime());
    expect(result.created).toHaveLength(1);
    expect(result.created![0]).toMatchObject({ kind: 'remainder', workEntryTypeId: 1 });
    expect((result.created![0].startUtc as Date).getTime()).toBe(dt(9, 5).getTime());
    expect((result.created![0].endUtc as Date).getTime()).toBe(dt(9, 12).getTime());
    expect(result.created![0].breakDuration as number).toBeCloseTo(1, 9);
  });

  // Odoo case: test_cross_midnight_break_prorated_dst_timezone
  // (test_hr_time_rule_pipeline.py:520-560): Europe/Brussels on the DST night,
  // Mar 28 2026 20:00 -> Mar 29 04:00 local is 7h real, break 3.5h:
  // day 1 (4h real) -> 2h, day 2 (3h real) -> 1.5h.
  test('DST nights prorate the break on real time', () => {
    const rule = makeRule({ id: 2, workEntryTypeId: 2 });
    const day1: PipelineInterval = {
      start: dt(28, 20, 0, 3),
      end: dt(29, 0, 0, 3),
      wet: 2,
      sourceId: 1,
      rule,
      acc: [],
      pp: new Set(),
    };
    const day2: PipelineInterval = {
      start: dt(29, 0, 0, 3),
      end: dt(29, 4, 0, 3),
      wet: 2,
      sourceId: 1,
      rule,
      acc: [],
      pp: new Set(),
    };
    const bySource = new Map([[1, [day1, day2]]]);
    const result = applyOutput(
      applyInput({
        excess: new Map([[1, bySource]]),
        employeeTimeZones: new Map([[1, 'Europe/Brussels']]),
        activeIv: new Map([
          [
            1,
            new Map([
              [
                1,
                dummyIntervals([
                  [dt(28, 20, 0, 3), dt(29, 0, 0, 3)],
                  [dt(29, 0, 0, 3), dt(29, 4, 0, 3)],
                ]),
              ],
            ]),
          ],
        ]),
        sources: new Map([
          [
            1,
            makeOutputSource({
              id: 1,
              spanStart: naiveDate(2026, 3, 28, 19),
              spanEnd: naiveDate(2026, 3, 29, 2),
              getBreakHours: () => 3.5,
            }),
          ],
        ]),
      }),
    );
    expect(result.sourceWrites[0].values.breakDuration as number).toBeCloseTo(2, 9);
    expect(result.created).toHaveLength(1);
    expect(result.created![0].breakDuration as number).toBeCloseTo(1.5, 9);
  });

  test('a premium-pay-only rule annotates the source without splitting', () => {
    const rule = makeRule({
      id: 2,
      workEntryTypeId: null,
      pp: new Set([7]),
      annotationVals: (pp) => ({ premiumPayRuleIds: [...pp] }),
    });
    const result = applyOutput(
      applyInput({
        excess: excessMap(rule, dt(9, 8), dt(9, 12), 1),
        sources: new Map([[1, makeOutputSource({ id: 1 })]]),
      }),
    );
    expect(result.created).toHaveLength(0);
    expect(result.sourceWrites[0].values).toEqual({ premiumPayRuleIds: [7] });
    expect(result.excessAlloc).toHaveLength(1);
    expect(result.excessAlloc[0].logSource).toEqual({ kind: 'source', id: 1 });
  });
});
