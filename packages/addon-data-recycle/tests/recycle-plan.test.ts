import { describe, expect, test } from 'bun:test';

import { DR_CREATE_STEP_AUTO, DR_CREATE_STEP_MANUAL, planRecycleRecords } from '../index';

// Odoo 20 source: data_recycle_model.py:15-16, :143-181.

describe('planRecycleRecords (data_recycle_model.py:143-177)', () => {
  test('manual mode removes stale suggestions and creates missing ones', () => {
    // test_recycle_record_removed_when_no_longer_matching.
    expect(
      planRecycleRecords([
        {
          recycleModelId: 1,
          recycleMode: 'manual',
          existingResIds: [1, 2, 3],
          matchingResIds: [2, 3, 4],
        },
      ]),
    ).toEqual([
      {
        recycleModelId: 1,
        idsToRemove: [1],
        resIdsToCreate: [4],
        autoValidate: false,
      },
    ]);
  });

  test('automatic mode validates the records it plans', () => {
    const [plan] = planRecycleRecords([
      {
        recycleModelId: 2,
        recycleMode: 'automatic',
        existingResIds: [7],
        matchingResIds: [7, 8],
      },
    ]);
    expect(plan?.autoValidate).toBe(true);
    expect(plan?.idsToRemove).toEqual([]);
    expect(plan?.resIdsToCreate).toEqual([8]);
  });

  test('keeps the search order of created suggestions', () => {
    const [plan] = planRecycleRecords([
      {
        recycleModelId: 1,
        recycleMode: 'manual',
        existingResIds: [3],
        matchingResIds: [5, 3, 4],
      },
    ]);
    expect(plan?.resIdsToCreate).toEqual([5, 4]);
  });

  test('deduplicates existing ids as Python sets do', () => {
    const [plan] = planRecycleRecords([
      {
        recycleModelId: 1,
        recycleMode: 'manual',
        existingResIds: [1, 1, 2],
        matchingResIds: [2],
      },
    ]);
    expect(plan?.idsToRemove).toEqual([1]);
    expect(plan?.resIdsToCreate).toEqual([]);
  });

  test('plans every model in order', () => {
    const plans = planRecycleRecords([
      { recycleModelId: 1, recycleMode: 'manual', existingResIds: [], matchingResIds: [1] },
      { recycleModelId: 2, recycleMode: 'manual', existingResIds: [1], matchingResIds: [] },
      { recycleModelId: 3, recycleMode: 'manual', existingResIds: [], matchingResIds: [] },
    ]);
    expect(plans.map((plan) => plan.recycleModelId)).toEqual([1, 2, 3]);
    expect(plans[1]?.idsToRemove).toEqual([1]);
  });

  test('declares the Odoo batch sizes', () => {
    expect(DR_CREATE_STEP_AUTO).toBe(5000);
    expect(DR_CREATE_STEP_MANUAL).toBe(50000);
  });
});
