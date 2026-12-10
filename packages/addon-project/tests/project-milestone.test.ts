import { describe, expect, test } from 'bun:test';
import {
  compareMilestones,
  computeCanBeMarkedAsDone,
  computeIsDeadlineExceeded,
  computeIsDeadlineFuture,
  computeMilestoneDisplayName,
  computeMilestoneTaskCounts,
  computeNewMilestoneCanBeDone,
  computeProjectAllowMilestones,
  computeReachedDate,
  getDefaultMilestoneProjectId,
  searchProjectAllowMilestones,
} from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_milestone.py.
//   _order :16, _get_default_project_id :18-19,
//   _compute_reached_date :37-40, _compute_is_deadline_exceeded :42-46,
//   _compute_is_deadline_future :48-51, _compute_task_count :53-63,
//   _compute_can_be_marked_as_done :65-88,
//   _compute_project_allow_milestones :90-93,
//   _search_project_allow_milestones :95-99,
//   _compute_display_name :132-141.
// Odoo cases: tests/test_project_milestone.py:42-50 (order by deadline) and
// :356-379 (deadline status and can-be-marked-as-done).

const today = '2026-12-10';

describe('getDefaultMilestoneProjectId (_get_default_project_id, :18-19)', () => {
  test('the context project wins over the active record', () => {
    expect(getDefaultMilestoneProjectId({ defaultProjectId: 3n, activeId: 7n })).toBe(3n);
  });

  test('the active record is the fallback', () => {
    expect(getDefaultMilestoneProjectId({ activeId: 7n })).toBe(7n);
  });

  test('no context value gives no project', () => {
    expect(getDefaultMilestoneProjectId({})).toBeNull();
  });
});

describe('compareMilestones (_order, :16)', () => {
  const base = { sequence: 10, deadline: '2026-01-01', isReached: false, name: 'A' };

  test('a lower sequence comes first', () => {
    expect(compareMilestones({ ...base, sequence: 1 }, base)).toBeLessThan(0);
    expect(compareMilestones(base, { ...base, sequence: 1 })).toBeGreaterThan(0);
  });

  test('the same sequence is ordered by deadline', () => {
    // test_project_milestone.py:42-50: the earlier milestone is next.
    expect(compareMilestones(base, { ...base, deadline: '2026-02-01' })).toBeLessThan(0);
  });

  test('a null deadline sorts last like PostgreSQL ASC', () => {
    expect(compareMilestones({ ...base, deadline: null }, base)).toBeGreaterThan(0);
    expect(compareMilestones(base, { ...base, deadline: null })).toBeLessThan(0);
  });

  test('is_reached is descending, so a reached milestone comes first', () => {
    expect(compareMilestones({ ...base, isReached: true }, base)).toBeLessThan(0);
  });

  test('a null is_reached comes first like PostgreSQL DESC', () => {
    expect(
      compareMilestones({ ...base, isReached: null }, { ...base, isReached: true }),
    ).toBeLessThan(0);
    expect(compareMilestones({ ...base, isReached: null }, base)).toBeLessThan(0);
  });

  test('the name breaks the remaining ties by code unit', () => {
    expect(compareMilestones({ ...base, name: 'Alpha' }, { ...base, name: 'Beta' })).toBeLessThan(
      0,
    );
    expect(compareMilestones(base, base)).toBe(0);
  });
});

describe('computeReachedDate (_compute_reached_date, :37-40)', () => {
  test('a reached milestone is dated today', () => {
    expect(computeReachedDate(true, today)).toBe(today);
  });

  test('an unreached milestone has no reached date', () => {
    expect(computeReachedDate(false, today)).toBe(false);
  });
});

describe('computeIsDeadlineExceeded (_compute_is_deadline_exceeded, :42-46)', () => {
  test('a past deadline on an unreached milestone is exceeded', () => {
    // test_project_milestone.py:372-379 sets the goats deadline to yesterday.
    expect(computeIsDeadlineExceeded(false, '2026-12-09', today)).toBe(true);
  });

  test('today is not past', () => {
    expect(computeIsDeadlineExceeded(false, today, today)).toBe(false);
  });

  test('a reached milestone is never exceeded', () => {
    expect(computeIsDeadlineExceeded(true, '2026-12-09', today)).toBe(false);
  });

  test('no deadline is not exceeded', () => {
    expect(computeIsDeadlineExceeded(false, null, today)).toBe(false);
  });
});

describe('computeIsDeadlineFuture (_compute_is_deadline_future, :48-51)', () => {
  test('a future deadline is future', () => {
    expect(computeIsDeadlineFuture('2026-12-11', today)).toBe(true);
  });

  test('today is not future', () => {
    expect(computeIsDeadlineFuture(today, today)).toBe(false);
  });

  test('no deadline is not future', () => {
    expect(computeIsDeadlineFuture(null, today)).toBe(false);
  });
});

describe('computeMilestoneTaskCounts (_compute_task_count, :53-63)', () => {
  test('the count and the closed states come from the read group row', () => {
    expect(
      computeMilestoneTaskCounts(
        [7n],
        [{ milestoneId: 7n, count: 3, states: ['1_done', '01_in_progress', '1_canceled'] }],
      ),
    ).toEqual(new Map([[7n, { taskCount: 3, doneTaskCount: 2 }]]));
  });

  test('a milestone without a row defaults to zero', () => {
    expect(computeMilestoneTaskCounts([8n], [])).toEqual(
      new Map([[8n, { taskCount: 0, doneTaskCount: 0 }]]),
    );
  });

  test('no closed state counts as no done task', () => {
    const counts = computeMilestoneTaskCounts(
      [7n],
      [{ milestoneId: 7n, count: 2, states: ['01_in_progress', '04_waiting_normal'] }],
    );
    expect(counts.get(7n)?.doneTaskCount).toBe(0);
  });
});

describe('computeNewMilestoneCanBeDone (new-record branch, :65-69)', () => {
  test('an unreached milestone with every task closed can be done', () => {
    expect(computeNewMilestoneCanBeDone({ isReached: false, taskClosedStates: [true, true] })).toBe(
      true,
    );
  });

  test('an open task blocks it', () => {
    expect(
      computeNewMilestoneCanBeDone({ isReached: false, taskClosedStates: [true, false] }),
    ).toBe(false);
  });

  test('a reached milestone cannot be marked done', () => {
    expect(computeNewMilestoneCanBeDone({ isReached: true, taskClosedStates: [true] })).toBe(false);
  });

  test('no tasks at all counts as all closed (Python all([]))', () => {
    expect(computeNewMilestoneCanBeDone({ isReached: false, taskClosedStates: [] })).toBe(true);
  });
});

describe('computeCanBeMarkedAsDone (stored-record branch, :71-88)', () => {
  test('a reached milestone is false', () => {
    expect(computeCanBeMarkedAsDone([{ id: 1n, isReached: true }], [])).toEqual(
      new Map([[1n, false]]),
    );
  });

  test('closed tasks without opened ones can be done', () => {
    // test_project_milestone.py:368-379: pigs has one done task.
    expect(
      computeCanBeMarkedAsDone(
        [{ id: 1n, isReached: false }],
        [{ milestoneId: 1n, state: '1_done', count: 1 }],
      ),
    ).toEqual(new Map([[1n, true]]));
  });

  test('an opened task blocks it even with closed ones', () => {
    expect(
      computeCanBeMarkedAsDone(
        [{ id: 1n, isReached: false }],
        [
          { milestoneId: 1n, state: '1_done', count: 2 },
          { milestoneId: 1n, state: '01_in_progress', count: 1 },
        ],
      ),
    ).toEqual(new Map([[1n, false]]));
  });

  test('a milestone without tasks cannot be done', () => {
    // test_project_milestone.py:378-379: goats has no closed task.
    expect(computeCanBeMarkedAsDone([{ id: 2n, isReached: false }], [])).toEqual(
      new Map([[2n, false]]),
    );
  });
});

describe('computeProjectAllowMilestones (_compute_project_allow_milestones, :90-93)', () => {
  test('the value is the project flag', () => {
    expect(computeProjectAllowMilestones(true)).toBe(true);
    expect(computeProjectAllowMilestones(false)).toBe(false);
    expect(computeProjectAllowMilestones(null)).toBeNull();
  });
});

describe('searchProjectAllowMilestones (_search_project_allow_milestones, :95-99)', () => {
  test('the domain is project_id in the matching project ids', () => {
    expect(searchProjectAllowMilestones([3n, 5n])).toEqual({
      field: 'project_id',
      operator: 'in',
      value: [3n, 5n],
    });
  });

  test('no matching project keeps an empty in', () => {
    expect(searchProjectAllowMilestones([]).value).toEqual([]);
  });
});

describe('computeMilestoneDisplayName (_compute_display_name, :132-141)', () => {
  const base = {
    displayName: 'Milestone Pigs',
    deadline: '2026-12-31' as const,
    formattedDeadline: 'Dec 31, 2026',
    displayMilestoneDeadline: true,
    formattedDisplayName: false,
  };

  test('without the display context the name is unchanged', () => {
    expect(computeMilestoneDisplayName({ ...base, displayMilestoneDeadline: false })).toBe(
      'Milestone Pigs',
    );
  });

  test('a deadline is appended with a dash', () => {
    expect(computeMilestoneDisplayName(base)).toBe('Milestone Pigs - Dec 31, 2026');
  });

  test('the formatted display name uses the tabbed suffix', () => {
    expect(computeMilestoneDisplayName({ ...base, formattedDisplayName: true })).toBe(
      'Milestone Pigs \t --Dec 31, 2026--',
    );
  });

  test('no deadline leaves the name unchanged', () => {
    expect(computeMilestoneDisplayName({ ...base, deadline: null })).toBe('Milestone Pigs');
  });
});
