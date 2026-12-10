import { describe, expect, test } from 'bun:test';

import {
  computeIsUsed,
  computeLeavesForType,
  countByWorkEntryType,
  countForWorkEntryType,
  filterWorkEntryTypeIdsByMaxLeaves,
  isValidForVirtualRemainingLeaves,
  matchesSearchValue,
  pageSortedBySequence,
  sumAllocationDaysByType,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_work_entry_type.py
//   PY_OPERATORS :19-27, _search_max_leaves :282-299,
//   _search_virtual_remaining_leaves :301-310, _compute_leaves :312-324,
//   _compute_allocation_count :326-342, _compute_group_days_leave :344-360,
//   _compute_is_used :362-388, _search and _model_sorting_key :33-36, :431-445.

describe('matchesSearchValue (PY_OPERATORS, :19-27)', () => {
  test('the numeric operators', () => {
    expect(matchesSearchValue(3, '>', 2)).toBe(true);
    expect(matchesSearchValue(3, '<', 2)).toBe(false);
    expect(matchesSearchValue(3, '>=', 3)).toBe(true);
    expect(matchesSearchValue(3, '<=', 3)).toBe(true);
    expect(matchesSearchValue(3, '=', 3)).toBe(true);
    expect(matchesSearchValue(3, '!=', 3)).toBe(false);
  });

  test('in tests membership of a container', () => {
    expect(matchesSearchValue(3, 'in', [1, 3])).toBe(true);
    expect(matchesSearchValue(3, 'in', [1, 2])).toBe(false);
  });

  test('an unknown operator is NotImplemented', () => {
    expect(matchesSearchValue(3, 'like', 3)).toBeUndefined();
  });
});

describe('sumAllocationDaysByType and filterWorkEntryTypeIdsByMaxLeaves (:282-299)', () => {
  const days = sumAllocationDaysByType([
    { workEntryTypeId: 1n, numberOfDays: 5 },
    { workEntryTypeId: 2n, numberOfDays: 1 },
    { workEntryTypeId: 1n, numberOfDays: 2 },
  ]);

  test('allocation days are summed per type', () => {
    expect([...days]).toEqual([
      [1n, 7],
      [2n, 1],
    ]);
  });

  test('types matching the operator are returned', () => {
    expect(filterWorkEntryTypeIdsByMaxLeaves(days, '>', 3)).toEqual([1n]);
    expect(filterWorkEntryTypeIdsByMaxLeaves(days, '>=', 1)).toEqual([1n, 2n]);
    expect(filterWorkEntryTypeIdsByMaxLeaves(days, 'in', [1])).toEqual([2n]);
  });

  test('an unknown operator is NotImplemented', () => {
    expect(filterWorkEntryTypeIdsByMaxLeaves(days, 'like', 1)).toBeUndefined();
  });
});

describe('isValidForVirtualRemainingLeaves (_search_virtual_remaining_leaves, :301-310)', () => {
  test('a type not requiring an allocation always matches', () => {
    expect(
      isValidForVirtualRemainingLeaves(
        { requiresAllocation: false, virtualRemainingLeaves: -99 },
        '>',
        0,
      ),
    ).toBe(true);
  });

  test('a type requiring one compares its balance', () => {
    const type = { requiresAllocation: true, virtualRemainingLeaves: 2 };
    expect(isValidForVirtualRemainingLeaves(type, '>', 1)).toBe(true);
    expect(isValidForVirtualRemainingLeaves(type, '>', 2)).toBe(false);
  });

  test('an unknown operator is NotImplemented', () => {
    expect(
      isValidForVirtualRemainingLeaves(
        { requiresAllocation: true, virtualRemainingLeaves: 2 },
        'like',
        2,
      ),
    ).toBeUndefined();
  });
});

describe('countByWorkEntryType and countForWorkEntryType (:326-360)', () => {
  const counts = countByWorkEntryType([
    { workEntryTypeId: 1n, count: 4 },
    { workEntryTypeId: 2n, count: 1 },
  ]);

  test('grouped counts are looked up per type', () => {
    expect(countForWorkEntryType(counts, 1n)).toBe(4);
    expect(countForWorkEntryType(counts, 2n)).toBe(1);
  });

  test('a type without rows counts zero', () => {
    expect(countForWorkEntryType(counts, 3n)).toBe(0);
  });
});

describe('computeIsUsed (_compute_is_used, :362-366)', () => {
  test('either a request or an allocation marks the type used', () => {
    expect(computeIsUsed(0, 0)).toBe(false);
    expect(computeIsUsed(2, 0)).toBe(true);
    expect(computeIsUsed(0, 1)).toBe(true);
  });
});

describe('computeLeavesForType (_compute_leaves, :312-324)', () => {
  const data = [
    { workEntryTypeId: 1n, maxLeaves: 8, leavesTaken: 2, virtualRemainingLeaves: 6 },
    { workEntryTypeId: 2n, maxLeaves: 4, leavesTaken: 0, virtualRemainingLeaves: 4 },
  ];

  test('the first matching row is read', () => {
    expect(computeLeavesForType(data, 1n)).toEqual({
      maxLeaves: 8,
      leavesTaken: 2,
      virtualRemainingLeaves: 6,
    });
  });

  test('a missing type defaults every amount to zero', () => {
    expect(computeLeavesForType(data, 3n)).toEqual({
      maxLeaves: 0,
      leavesTaken: 0,
      virtualRemainingLeaves: 0,
    });
  });
});

describe('pageSortedBySequence (_search, :431-445)', () => {
  const types = [
    { id: 'a', sequence: 2 },
    { id: 'b', sequence: 1 },
    { id: 'c', sequence: 1 },
    { id: 'd', sequence: 3 },
  ];

  test('the sort is by sequence and stable', () => {
    expect(pageSortedBySequence(types).map((type) => type.id)).toEqual(['b', 'c', 'a', 'd']);
  });

  test('offset and limit apply after the sort', () => {
    expect(pageSortedBySequence(types, 1, 2).map((type) => type.id)).toEqual(['c', 'a']);
    expect(pageSortedBySequence(types, 2).map((type) => type.id)).toEqual(['a', 'd']);
  });

  test('a zero limit means no limit, as in Odoo', () => {
    expect(pageSortedBySequence(types, 1, 0).map((type) => type.id)).toEqual(['c', 'a', 'd']);
  });
});
