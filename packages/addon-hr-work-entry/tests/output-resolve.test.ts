import { describe, expect, test } from 'bun:test';
import { resolveOutputIntervals } from '@odoo/addon-hr-work-entry';
import type { PipelineInterval } from '@odoo/addon-hr-work-entry';

import { dt, makeRule } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:675-693
// (pinned 67611077d3ee). No Odoo unit test covers it; cases derive from the
// source and the pipeline tests.

function interval(
  overrides: Partial<PipelineInterval> & Pick<PipelineInterval, 'start' | 'end' | 'rule'>,
): PipelineInterval {
  return {
    wet: 1,
    sourceId: 1,
    acc: [],
    pp: new Set(),
    ...overrides,
  };
}

describe('base output resolution', () => {
  test('sorts by start, drops empty and untyped intervals, keeps the type', () => {
    const ruleWithType = makeRule({ id: 1, workEntryTypeId: 5, pp: new Set([7]) });
    const ruleWithoutType = makeRule({ id: 2, workEntryTypeId: null });
    const resolved = resolveOutputIntervals([
      interval({ start: dt(9, 10), end: dt(9, 11), rule: ruleWithType }),
      interval({ start: dt(9, 8), end: dt(9, 9), rule: ruleWithoutType }),
      interval({ start: dt(9, 9), end: dt(9, 9), rule: ruleWithType }),
      interval({ start: dt(9, 12), end: dt(9, 13), wet: null, rule: ruleWithoutType }),
    ]);
    expect(resolved.map((item) => item.start)).toEqual([dt(9, 8), dt(9, 10)]);
    expect(resolved[0].wet).toBe(1);
    expect(resolved[1].wet).toBe(5);
  });

  test('premium pays unite over the rule and the rules it displaced', () => {
    const rule = makeRule({ id: 1, workEntryTypeId: 5, pp: new Set([7]) });
    const displaced = makeRule({ id: 2, pp: new Set([8]) });
    const resolved = resolveOutputIntervals([
      interval({ start: dt(9, 8), end: dt(9, 9), rule, acc: [displaced] }),
    ]);
    expect([...resolved[0].pp].sort()).toEqual([7, 8]);
    expect(resolved[0].rule.id).toBe(1);
  });
});
