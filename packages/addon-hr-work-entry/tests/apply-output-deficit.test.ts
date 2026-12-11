import { describe, expect, test } from 'bun:test';
import { applyOutput, dummyIntervals } from '../index';

import { allocHours, applyInput, dt, makeOutputSource, makeRule } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:695-951
// (pinned 67611077d3ee), the deficit half at :732-776.

describe('deficit planning', () => {
  test('the missing hours become an output in the free slot', () => {
    const rule = makeRule({ id: 2, workEntryTypeId: 2 });
    const result = applyOutput(
      applyInput({
        deficit: new Map([[1, new Map([[1, [{ start: dt(9, 11), end: dt(9, 11, 30), rule }]]])]]),
        sources: new Map([[1, makeOutputSource({ id: 1 })]]),
      }),
    );
    expect(result.created).toHaveLength(1);
    expect(result.created![0]).toMatchObject({ kind: 'output', ruleId: 2 });
    expect((result.created![0].startUtc as Date).getTime()).toBe(dt(9, 11).getTime());
    expect((result.created![0].endUtc as Date).getTime()).toBe(dt(9, 11, 30).getTime());
    expect(result.deficitAlloc).toHaveLength(1);
    expect(result.deficitAlloc[0]).toMatchObject({
      hours: 0.5,
      logSource: { kind: 'created', index: 0 },
    });
  });

  test('a rule without output type only logs an allocation', () => {
    const rule = makeRule({ id: 2, workEntryTypeId: null });
    const result = applyOutput(
      applyInput({
        deficit: new Map([[1, new Map([[1, [{ start: dt(9, 11), end: dt(9, 11, 30), rule }]]])]]),
        sources: new Map([[1, makeOutputSource({ id: 1 })]]),
      }),
    );
    expect(result.created).toHaveLength(0);
    expect(result.deficitAlloc).toHaveLength(1);
    expect(result.deficitAlloc[0].logSource).toEqual({ kind: 'source', id: 1 });
  });

  test('occupied time and already covered hours are excluded', () => {
    const rule = makeRule({ id: 2, workEntryTypeId: 2 });
    const result = applyOutput(
      applyInput({
        deficit: new Map([[1, new Map([[1, [{ start: dt(9, 11), end: dt(9, 11, 30), rule }]]])]]),
        sources: new Map([
          [
            1,
            makeOutputSource({
              id: 1,
              getDeficitOccupied: () => dummyIntervals([[dt(9, 11, 10), dt(9, 12)]]),
              getDeficitAlreadyCovered: () => 0.1,
            }),
          ],
        ]),
      }),
    );
    expect(result.created).toHaveLength(2);
    expect(allocHours(result.deficitAlloc)).toBeCloseTo(0.4, 9);
    expect((result.created![0].startUtc as Date).getTime()).toBe(dt(9, 11).getTime());
    expect((result.created![0].endUtc as Date).getTime()).toBe(dt(9, 11, 10).getTime());
    expect((result.created![1].endUtc as Date).getTime()).toBeGreaterThan(dt(9, 12).getTime());
  });

  test('only the lowest sequence rule of a period creates outputs', () => {
    const high = makeRule({ id: 1, sequence: 10, workEntryTypeId: 2 });
    const low = makeRule({ id: 2, sequence: 20, workEntryTypeId: 3 });
    const result = applyOutput(
      applyInput({
        deficit: new Map([
          [
            1,
            new Map([
              [
                1,
                [
                  { start: dt(9, 9), end: dt(9, 10), rule: high },
                  { start: dt(9, 11), end: dt(9, 12), rule: low },
                ],
              ],
            ]),
          ],
        ]),
        sources: new Map([[1, makeOutputSource({ id: 1 })]]),
      }),
    );
    expect(result.created).toHaveLength(1);
    expect(result.created![0].ruleId).toBe(1);
    expect(result.deficitAlloc[0].ruleId).toBe(1);
  });

  test('weekly deficits group by the week of the rule', () => {
    const rule = makeRule({
      id: 2,
      sequence: 10,
      workEntryTypeId: 2,
      quantityPeriod: 'week',
      weekStart: '0',
    });
    const other = makeRule({
      id: 3,
      sequence: 20,
      workEntryTypeId: 3,
      quantityPeriod: 'week',
    });
    const result = applyOutput(
      applyInput({
        deficit: new Map([
          [
            1,
            new Map([
              [
                1,
                [
                  { start: dt(9, 9), end: dt(9, 10), rule },
                  { start: dt(9, 11), end: dt(9, 12), rule: other },
                ],
              ],
            ]),
          ],
        ]),
        sources: new Map([[1, makeOutputSource({ id: 1 })]]),
      }),
    );
    // Both days belong to the same week period: the lowest sequence wins.
    expect(result.created).toHaveLength(1);
    expect(result.created![0].ruleId).toBe(2);
  });
});

describe('empty input', () => {
  test('no source returns null records', () => {
    const result = applyOutput(applyInput());
    expect(result.created).toBeNull();
    expect(result.allSourceIds.size).toBe(0);
  });
});
