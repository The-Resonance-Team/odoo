// Pure ports of the hr.job recruitment recruiter defaults and favorites.
// Source: odoo-old/addons/hr_recruitment/models/hr_job.py (pinned 67611077d3ee).
// The user/group reads, the sudo writes and the mail subscriptions stay in the
// caller.

import { isRecruiterEligible } from '@odoo/addon-hr';

export interface RecruitmentRecruiterCandidate {
  readonly userId: bigint | null;
  /** `user_id.share`. */
  readonly userShare: boolean;
  /** `user_id.group_ids`. */
  readonly groupIds: readonly bigint[];
}

/**
 * `_recruiter_domain` (:33-42): a recruiter is a set, non-share user in one of
 * the recruitment groups. This extends the hr.job predicate of addon-hr
 * (`_recruiter_domain`, hr_job.py:13-17) with `user_id.group_ids in
 * recruiter_groups`; the m2m `in` is an intersection.
 */
export function isRecruitmentRecruiterEligible(
  candidate: RecruitmentRecruiterCandidate,
  recruiterGroupIds: readonly bigint[],
): boolean {
  if (!isRecruiterEligible(candidate)) {
    return false;
  }
  return candidate.groupIds.some((groupId) => recruiterGroupIds.includes(groupId));
}

/**
 * `_get_default_favorite_recruiter_ids` (:29-31): the creator's employee is
 * the favorite recruiter of a new job, or nothing when the user has no
 * employee. Odoo returns the `(6, 0, ids)` command; the port returns the ids.
 */
export function getDefaultFavoriteRecruiterIds(employeeId: bigint | null): readonly bigint[] {
  return employeeId === null ? [] : [employeeId];
}

/**
 * `_compute_is_favorite` (:166-168): whether the current user's employee is
 * one of the job's favorite recruiters.
 */
export function computeIsFavorite(values: {
  readonly employeeId: bigint | null;
  readonly favoriteRecruiterIds: readonly bigint[];
}): boolean {
  return values.employeeId !== null && values.favoriteRecruiterIds.includes(values.employeeId);
}

export interface FavoriteJob {
  readonly id: bigint;
  readonly favoriteRecruiterIds: readonly bigint[];
}

export interface FavoriteRecruiterWrites {
  /** Jobs to link the employee to (`Command.link`). */
  readonly favoritedJobIds: readonly bigint[];
  /** Jobs to unlink the employee from (`Command.unlink`). */
  readonly unfavoritedJobIds: readonly bigint[];
}

/**
 * `_inverse_is_favorite` (:170-183): toggling the flag links the employee on
 * the jobs where it is not a favorite and unlinks it where it is. No employee
 * is a no-op. Odoo unions recordsets (deduplicated, job order); the port keeps
 * the first input order and every job on exactly one side.
 */
export function planFavoriteRecruiterWrites(
  jobs: readonly FavoriteJob[],
  employeeId: bigint | null,
): FavoriteRecruiterWrites {
  const favoritedJobIds: bigint[] = [];
  const unfavoritedJobIds: bigint[] = [];
  if (employeeId === null) {
    return { favoritedJobIds, unfavoritedJobIds };
  }
  const seen = new Set<bigint>();
  for (const job of jobs) {
    if (seen.has(job.id)) {
      continue;
    }
    seen.add(job.id);
    if (job.favoriteRecruiterIds.includes(employeeId)) {
      unfavoritedJobIds.push(job.id);
    } else {
      favoritedJobIds.push(job.id);
    }
  }
  return { favoritedJobIds, unfavoritedJobIds };
}
