import { describe, expect, test } from 'bun:test';

import {
  computeIsDeadlineExceeded,
  computeIsDeadlineFuture,
  computeIsMilestoneExceeded,
  computeMilestoneCounts,
  computeNextMilestoneInfo,
  computeNextMilestoneSelection,
  computeReachedDate,
} from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_project.py:260-271,
// :288-323, :388-417 and project_milestone.py:38-52.
// Odoo cases: project/tests/test_project_milestone.py:42-50
// (next milestone ordered by deadline) and :356-379 (milestone color).

const TODAY = '2026-12-10';
const CLOSED = ['1_done', '1_canceled'];

describe('milestone deadline computes (project_milestone.py:38-52)', () => {
  test('an unreached milestone with a past deadline is exceeded', () => {
    expect(computeIsDeadlineExceeded(false, '2026-12-09', TODAY)).toBe(true);
  });

  test('a deadline today is not exceeded (strict <)', () => {
    expect(computeIsDeadlineExceeded(false, TODAY, TODAY)).toBe(false);
  });

  test('a reached or undated milestone is not exceeded', () => {
    expect(computeIsDeadlineExceeded(true, '2026-01-01', TODAY)).toBe(false);
    expect(computeIsDeadlineExceeded(false, null, TODAY)).toBe(false);
  });

  test('a future deadline is future, today is not', () => {
    expect(computeIsDeadlineFuture('2026-12-11', TODAY)).toBe(true);
    expect(computeIsDeadlineFuture(TODAY, TODAY)).toBe(false);
    expect(computeIsDeadlineFuture(null, TODAY)).toBe(false);
  });

  test('the reached date is today once reached', () => {
    expect(computeReachedDate(true, TODAY)).toBe(TODAY);
    expect(computeReachedDate(false, TODAY)).toBe(false);
  });
});

describe('computeNextMilestoneInfo (project_project.py:260-271)', () => {
  test('no next milestone leaves the status unset', () => {
    expect(computeNextMilestoneInfo({ nextMilestone: null })).toBe(false);
  });

  test('an exceeded deadline is off track first', () => {
    expect(
      computeNextMilestoneInfo({
        nextMilestone: { isDeadlineExceeded: true, canBeMarkedAsDone: true },
      }),
    ).toBe('off_track');
  });

  test('a markable milestone is next track, otherwise on track', () => {
    expect(
      computeNextMilestoneInfo({
        nextMilestone: { isDeadlineExceeded: false, canBeMarkedAsDone: true },
      }),
    ).toBe('next_track');
    expect(
      computeNextMilestoneInfo({
        nextMilestone: { isDeadlineExceeded: false, canBeMarkedAsDone: false },
      }),
    ).toBe('on_track');
  });
});

describe('computeNextMilestoneSelection (project_project.py:288-323)', () => {
  test('the next milestone is the first in _order (deadline)', () => {
    // test_project_milestone.py:42-50: 2100-01-01 is next over 2100-02-01.
    const result = computeNextMilestoneSelection({
      projectIds: [1n],
      milestones: [
        { id: 2n, projectId: 1n, isReached: false, deadline: '2100-01-01' },
        { id: 1n, projectId: 1n, isReached: false, deadline: '2100-02-01' },
      ],
      tasks: [],
      closedStates: CLOSED,
      today: TODAY,
    });
    expect(result.get(1n)).toEqual({
      nextMilestoneId: 2n,
      isMilestoneDeadlineExceeded: false,
      canMarkMilestoneAsDone: false,
    });
  });

  test('a done task marks the milestone done, an exceeded empty one does not', () => {
    // test_project_milestone.py:356-379: pigs has one done task, goats has a
    // deadline yesterday and no task.
    const result = computeNextMilestoneSelection({
      projectIds: [1n, 2n],
      milestones: [
        { id: 10n, projectId: 1n, isReached: false, deadline: null },
        { id: 20n, projectId: 2n, isReached: false, deadline: '2026-12-09' },
      ],
      tasks: [{ milestoneId: 10n, state: '1_done', active: true }],
      closedStates: CLOSED,
      today: TODAY,
    });
    expect(result.get(1n)).toEqual({
      nextMilestoneId: 10n,
      isMilestoneDeadlineExceeded: false,
      canMarkMilestoneAsDone: true,
    });
    expect(result.get(2n)).toEqual({
      nextMilestoneId: 20n,
      isMilestoneDeadlineExceeded: true,
      canMarkMilestoneAsDone: false,
    });
  });

  test('an exceeded milestone with open tasks stops the scan', () => {
    const result = computeNextMilestoneSelection({
      projectIds: [1n],
      milestones: [
        { id: 1n, projectId: 1n, isReached: false, deadline: '2026-12-01' },
        { id: 2n, projectId: 1n, isReached: false, deadline: null },
      ],
      tasks: [
        { milestoneId: 1n, state: '01_in_progress', active: true },
        { milestoneId: 2n, state: '1_done', active: true },
      ],
      closedStates: CLOSED,
      today: TODAY,
    });
    // The break at :313 prevents milestone 2 from setting can_mark.
    expect(result.get(1n)).toEqual({
      nextMilestoneId: 1n,
      isMilestoneDeadlineExceeded: true,
      canMarkMilestoneAsDone: false,
    });
  });

  test('an exceeded milestone whose tasks are all done is markable', () => {
    const result = computeNextMilestoneSelection({
      projectIds: [1n],
      milestones: [{ id: 1n, projectId: 1n, isReached: false, deadline: '2026-12-01' }],
      tasks: [{ milestoneId: 1n, state: '1_done', active: true }],
      closedStates: CLOSED,
      today: TODAY,
    });
    expect(result.get(1n)).toEqual({
      nextMilestoneId: 1n,
      isMilestoneDeadlineExceeded: false,
      canMarkMilestoneAsDone: true,
    });
  });

  test('reached milestones and archived tasks are ignored', () => {
    const result = computeNextMilestoneSelection({
      projectIds: [1n],
      milestones: [
        { id: 1n, projectId: 1n, isReached: true, deadline: null },
        { id: 2n, projectId: 1n, isReached: false, deadline: null },
      ],
      tasks: [{ milestoneId: 2n, state: '1_done', active: false }],
      closedStates: CLOSED,
      today: TODAY,
    });
    expect(result.get(1n)).toEqual({
      nextMilestoneId: 2n,
      isMilestoneDeadlineExceeded: false,
      canMarkMilestoneAsDone: false,
    });
  });
});

describe('computeMilestoneCounts (project_project.py:388-405)', () => {
  test('counts reached milestones and floors the progress', () => {
    const counts = computeMilestoneCounts(
      [1n, 2n],
      [
        { projectId: 1n, isReached: true },
        { projectId: 1n, isReached: false },
        { projectId: 1n, isReached: false },
        { projectId: 2n, isReached: true },
      ],
    );
    expect(counts.get(1n)).toEqual({ count: 3, reached: 1, progress: 33 });
    expect(counts.get(2n)).toEqual({ count: 1, reached: 1, progress: 100 });
  });

  test('a project without milestones has zero progress', () => {
    expect(computeMilestoneCounts([3n], []).get(3n)).toEqual({
      count: 0,
      reached: 0,
      progress: 0,
    });
  });
});

describe('computeIsMilestoneExceeded (project_project.py:407-417)', () => {
  test('only projects allowing milestones are checked', () => {
    const result = computeIsMilestoneExceeded({
      projects: [
        { id: 1n, allowMilestones: true },
        { id: 2n, allowMilestones: false },
      ],
      milestones: [
        { id: 10n, projectId: 1n, isReached: false, deadline: TODAY },
        { id: 20n, projectId: 2n, isReached: false, deadline: '2026-01-01' },
      ],
      today: TODAY,
    });
    expect(result).toEqual(
      new Map([
        [1n, true],
        [2n, false],
      ]),
    );
  });

  test('reached milestones and NULL deadlines do not exceed', () => {
    const result = computeIsMilestoneExceeded({
      projects: [{ id: 1n, allowMilestones: true }],
      milestones: [
        { id: 10n, projectId: 1n, isReached: true, deadline: '2026-01-01' },
        { id: 11n, projectId: 1n, isReached: false, deadline: null },
      ],
      today: TODAY,
    });
    expect(result.get(1n)).toBe(false);
  });
});
