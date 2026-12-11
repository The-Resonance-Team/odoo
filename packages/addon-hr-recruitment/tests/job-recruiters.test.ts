import { describe, expect, test } from 'bun:test';

import {
  computeIsFavorite,
  getDefaultFavoriteRecruiterIds,
  isRecruitmentRecruiterEligible,
  planFavoriteRecruiterWrites,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_job.py.
// _get_default_favorite_recruiter_ids :29-31, _recruiter_domain :33-42,
// _compute_is_favorite :166-168, _inverse_is_favorite :170-183.

describe('isRecruitmentRecruiterEligible (_recruiter_domain, :33-42)', () => {
  const managerGroup = 11n;
  const userGroup = 12n;
  const groups = [managerGroup, userGroup];

  test('a set non-share user in a recruitment group is eligible', () => {
    expect(
      isRecruitmentRecruiterEligible(
        { userId: 1n, userShare: false, groupIds: [userGroup] },
        groups,
      ),
    ).toBe(true);
  });

  test('a share user is not eligible', () => {
    expect(
      isRecruitmentRecruiterEligible(
        { userId: 1n, userShare: true, groupIds: [userGroup] },
        groups,
      ),
    ).toBe(false);
  });

  test('an unset user is not eligible', () => {
    expect(
      isRecruitmentRecruiterEligible(
        { userId: null, userShare: false, groupIds: [userGroup] },
        groups,
      ),
    ).toBe(false);
  });

  test('a user outside the recruitment groups is not eligible', () => {
    // ('user_id.group_ids', 'in', recruiter_groups) is an m2m intersection.
    expect(
      isRecruitmentRecruiterEligible({ userId: 1n, userShare: false, groupIds: [99n] }, groups),
    ).toBe(false);
    expect(
      isRecruitmentRecruiterEligible({ userId: 1n, userShare: false, groupIds: [] }, groups),
    ).toBe(false);
  });
});

describe('getDefaultFavoriteRecruiterIds (_get_default_favorite_recruiter_ids, :29-31)', () => {
  test('the creator employee becomes the favorite recruiter', () => {
    // [(6, 0, [employee.id])] if employee else [(6, 0, [])].
    expect(getDefaultFavoriteRecruiterIds(7n)).toEqual([7n]);
  });

  test('a user without an employee favorites nobody', () => {
    expect(getDefaultFavoriteRecruiterIds(null)).toEqual([]);
  });
});

describe('computeIsFavorite (_compute_is_favorite, :166-168)', () => {
  test('is true when the employee is a favorite recruiter', () => {
    expect(computeIsFavorite({ employeeId: 7n, favoriteRecruiterIds: [7n, 8n] })).toBe(true);
  });

  test('is false otherwise', () => {
    expect(computeIsFavorite({ employeeId: 7n, favoriteRecruiterIds: [8n] })).toBe(false);
    expect(computeIsFavorite({ employeeId: null, favoriteRecruiterIds: [7n] })).toBe(false);
  });
});

describe('planFavoriteRecruiterWrites (_inverse_is_favorite, :170-183)', () => {
  test('links the jobs where the employee is not a favorite and unlinks the others', () => {
    expect(
      planFavoriteRecruiterWrites(
        [
          { id: 1n, favoriteRecruiterIds: [7n] },
          { id: 2n, favoriteRecruiterIds: [] },
          { id: 3n, favoriteRecruiterIds: [8n] },
        ],
        7n,
      ),
    ).toEqual({ favoritedJobIds: [2n, 3n], unfavoritedJobIds: [1n] });
  });

  test('no employee is a no-op', () => {
    // if not employee: return
    expect(planFavoriteRecruiterWrites([{ id: 1n, favoriteRecruiterIds: [] }], null)).toEqual({
      favoritedJobIds: [],
      unfavoritedJobIds: [],
    });
  });

  test('a job is only planned once', () => {
    // Odoo unions recordsets, which deduplicates them.
    expect(
      planFavoriteRecruiterWrites(
        [
          { id: 1n, favoriteRecruiterIds: [] },
          { id: 1n, favoriteRecruiterIds: [] },
        ],
        7n,
      ),
    ).toEqual({ favoritedJobIds: [1n], unfavoritedJobIds: [] });
  });
});
