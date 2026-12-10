import { describe, expect, test } from 'bun:test';
import {
  checkPersonalStageNotLinkedToProjects,
  compareTaskTypes,
  computeRatingRequestDeadline,
  computeTaskTypeUserId,
  getDefaultTaskTypeProjectIds,
  getDefaultTaskTypeUserId,
} from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_task_type.py.
//   _order :14, _get_default_project_ids :16-18, _default_user_id :20-21,
//   _compute_rating_request_deadline :78-82, _compute_user_id :211-217,
//   _check_personal_stage_not_linked_to_projects :219-222.

describe('getDefaultTaskTypeProjectIds (_get_default_project_ids, :16-18)', () => {
  test('the context project becomes a one-element list', () => {
    expect(getDefaultTaskTypeProjectIds(4n)).toEqual([4n]);
  });

  test('no context project gives null', () => {
    expect(getDefaultTaskTypeProjectIds(null)).toBeNull();
    expect(getDefaultTaskTypeProjectIds(undefined)).toBeNull();
  });
});

describe('getDefaultTaskTypeUserId (_default_user_id, :20-21)', () => {
  test('the current user is the default without a context project', () => {
    expect(getDefaultTaskTypeUserId({ userId: 7n })).toBe(7n);
  });

  test('a context project suppresses the personal owner', () => {
    expect(getDefaultTaskTypeUserId({ defaultProjectId: 4n, userId: 7n })).toBeNull();
  });

  test('no user gives null', () => {
    expect(getDefaultTaskTypeUserId({ userId: null })).toBeNull();
  });
});

describe('compareTaskTypes (_order, :14)', () => {
  test('a lower sequence comes first', () => {
    expect(compareTaskTypes({ sequence: 1, id: 9n }, { sequence: 2, id: 2n })).toBeLessThan(0);
  });

  test('the same sequence is ordered by id', () => {
    expect(compareTaskTypes({ sequence: 1, id: 2n }, { sequence: 1, id: 9n })).toBeLessThan(0);
    expect(compareTaskTypes({ sequence: 1, id: 9n }, { sequence: 1, id: 9n })).toBe(0);
  });

  test('a null sequence sorts last like PostgreSQL ASC', () => {
    expect(compareTaskTypes({ sequence: null, id: 1n }, { sequence: 0, id: 2n })).toBeGreaterThan(
      0,
    );
    expect(compareTaskTypes({ sequence: 0, id: 2n }, { sequence: null, id: 1n })).toBeLessThan(0);
  });
});

describe('computeRatingRequestDeadline (_compute_rating_request_deadline, :78-82)', () => {
  const now = new Date('2026-12-10T08:30:00Z');
  const dayMs = 86_400_000;

  test('each period adds its day count', () => {
    const periods = {
      daily: 1,
      weekly: 7,
      bimonthly: 15,
      monthly: 30,
      quarterly: 90,
      yearly: 365,
    };
    for (const [ratingStatusPeriod, days] of Object.entries(periods)) {
      expect(computeRatingRequestDeadline({ ratingStatusPeriod, now }).getTime()).toBe(
        now.getTime() + days * dayMs,
      );
    }
  });

  test('an unknown or unset period adds zero days', () => {
    expect(computeRatingRequestDeadline({ ratingStatusPeriod: 'unknown', now })).toEqual(now);
    expect(computeRatingRequestDeadline({ ratingStatusPeriod: null, now })).toEqual(now);
  });
});

describe('computeTaskTypeUserId (_compute_user_id, :211-217)', () => {
  test('a stage linked to projects loses its personal owner', () => {
    expect(computeTaskTypeUserId({ userId: 7n, projectIds: [4n] })).toBeNull();
  });

  test('a stage without projects keeps its owner', () => {
    expect(computeTaskTypeUserId({ userId: 7n, projectIds: [] })).toBe(7n);
  });
});

describe('checkPersonalStageNotLinkedToProjects (:219-222)', () => {
  test('a personal stage linked to a project is rejected', () => {
    expect(checkPersonalStageNotLinkedToProjects({ userId: 7n, projectIds: [4n] })).toBe(
      'A personal stage cannot be linked to a project because it is only visible to its corresponding user.',
    );
  });

  test('a personal stage without projects passes', () => {
    expect(checkPersonalStageNotLinkedToProjects({ userId: 7n, projectIds: [] })).toBeNull();
  });

  test('a project stage without owner passes', () => {
    expect(checkPersonalStageNotLinkedToProjects({ userId: null, projectIds: [4n] })).toBeNull();
  });
});
