import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_GENERATORS,
  MAX_RECORD_COMMIT_SIZE,
  formatDuration,
  isExecutableJob,
  isMultiprocessingEnabledEnv,
  jobProgress,
  planSubjobBatches,
  roundRobinSubset,
  scaleBlockCount,
  seenEntryKey,
  sessionProgress,
} from '../index';

describe('planning helpers', () => {
  test('DEFAULT_GENERATORS matches Odoo mapping', () => {
    expect(DEFAULT_GENERATORS.boolean).toBe('scalar.boolean');
    expect(DEFAULT_GENERATORS.integer).toBe('scalar.integer');
    expect(DEFAULT_GENERATORS.many2one).toBe('relation.one');
    expect(DEFAULT_GENERATORS.many2many).toBe('relation.many');
    expect(DEFAULT_GENERATORS.reference).toBe('reference.raw');
    expect(DEFAULT_GENERATORS.properties_definition).toBe('properties.definition');
    expect(DEFAULT_GENERATORS.html).toBe('textual.text');
  });

  test('roundRobinSubset splits deterministically', () => {
    expect(roundRobinSubset([10, 20, 30, 40, 50], 2, 0)).toEqual([10, 30, 50]);
    expect(roundRobinSubset([10, 20, 30, 40, 50], 2, 1)).toEqual([20, 40]);
    expect(roundRobinSubset([1, 2, 3], 1, 0)).toEqual([1, 2, 3]);
    expect(roundRobinSubset([], 3, 0)).toEqual([]);
  });

  test('seenEntryKey normalizes nested values (generator.py seen_entry)', () => {
    expect(seenEntryKey([1, { b: 2, a: 1 }])).toBe(seenEntryKey([1, { a: 1, b: 2 }]));
    expect(seenEntryKey(new Set([2, 1]))).toBe(seenEntryKey(new Set([1, 2])));
    expect(seenEntryKey({ x: [1, 2] })).not.toBe(seenEntryKey({ x: [2, 1] }));
  });

  test('scaleBlockCount follows Odoo session._instantiate', () => {
    expect(scaleBlockCount(10, 1, true)).toBe(10);
    expect(scaleBlockCount(10, 2.5, true)).toBe(25);
    expect(scaleBlockCount(1, 0.1, true)).toBe(1); // min 1
    expect(scaleBlockCount(10, 0, true)).toBe(10); // falsy scaling_factor => 1
    expect(scaleBlockCount(10, 5, false)).toBe(10); // scale disabled
  });

  test('planSubjobBatches splits large jobs (job.py _create_subjobs)', () => {
    expect(planSubjobBatches(500, 4)).toEqual([]);
    expect(planSubjobBatches(MAX_RECORD_COMMIT_SIZE, 4)).toEqual([]);

    const plan = planSubjobBatches(2500, 2);
    expect(plan).toEqual([
      { recordCount: 1000, seedIndex: 0 },
      { recordCount: 1000, seedIndex: 1 },
      { recordCount: 500, seedIndex: 2 },
    ]);

    // worker count splits evenly when under commit cap: ceil(5000/100)=50
    const manyWorkers = planSubjobBatches(5000, 100);
    expect(manyWorkers[0].recordCount).toBe(50);
    expect(manyWorkers).toHaveLength(100);
    expect(manyWorkers.reduce((s, b) => s + b.recordCount, 0)).toBe(5000);
  });

  test('jobProgress and sessionProgress match Odoo semantics', () => {
    expect(isExecutableJob(false, 0)).toBe(true);
    expect(isExecutableJob(true, 0)).toBe(true);
    expect(isExecutableJob(false, 2)).toBe(false);

    expect(
      jobProgress({ recordCount: 0, isDone: false, hasParent: false, isExecutable: true }),
    ).toBe(0);
    expect(
      jobProgress({ recordCount: 0, isDone: true, hasParent: false, isExecutable: true }),
    ).toBe(1);
    expect(
      jobProgress({ recordCount: 100, isDone: false, hasParent: false, isExecutable: true }),
    ).toBe(0);
    expect(
      jobProgress({ recordCount: 100, isDone: true, hasParent: false, isExecutable: true }),
    ).toBe(1);
    expect(
      jobProgress({
        recordCount: 20,
        isDone: false,
        hasParent: true,
        isExecutable: true,
        parentRecordCount: 100,
        doneSiblingRecordCount: 40,
      }),
    ).toBe(0.4);

    expect(sessionProgress([0.2, 0.4, 1])).toBeCloseTo(0.5333333333);
    expect(sessionProgress([])).toBe(0);
  });

  test('isMultiprocessingEnabledEnv defaults to true and parses str2bool', () => {
    expect(isMultiprocessingEnabledEnv(undefined)).toBe(true);
    expect(isMultiprocessingEnabledEnv('True')).toBe(true);
    expect(isMultiprocessingEnabledEnv('FALSE')).toBe(false);
    expect(isMultiprocessingEnabledEnv('0')).toBe(false);
    expect(isMultiprocessingEnabledEnv('yes')).toBe(true);
  });

  test('formatDuration matches CLI formatting', () => {
    expect(formatDuration(0.5)).toBe('0.500s');
    expect(formatDuration(65.1234)).toBe('1m 5.123s');
    expect(formatDuration(3661.5)).toBe('1h 1m 1.500s');
  });
});
