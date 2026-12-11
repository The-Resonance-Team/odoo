// Pure ports of the hr.job side of hr_recruitment_skills.
// Source: odoo-old/addons/hr_recruitment_skills/models/hr_job.py
// (pinned 67611077d3ee)
//   _compute_applicant_matching_score :18-44
//   _compute_display_name            :79-85
//   name_search                      :87-96
// The active_applicant_id context lookup, the m2m assignments, the search and
// the limit slicing stay in the caller.

import { formatScorePercent } from './python-number';
import type { SkillProgress } from './applicant-matching';

export interface JobApplicantMatchingValues {
  /** `active_applicant_id` from context; null when unset. */
  readonly activeApplicantId: bigint | null;
  /** `job.job_skill_ids` with their `level_progress`. */
  readonly jobSkills: readonly SkillProgress[];
  /** `job.expected_degree.score`; null is no expected degree. */
  readonly expectedDegreeScore: number | null;
  /** The browsed applicant. */
  readonly applicantCurrentSkills: readonly SkillProgress[];
  /** `applicant.type_id.score`; null is Odoo's empty many2one, read as 0. */
  readonly applicantTypeScore: number | null;
}

export interface JobApplicantMatchingResult {
  /** `applicant_matching_score`; Odoo's False is the float 0. */
  readonly applicantMatchingScore: number;
  /** `matching_applicant_skill_ids`: unique job skills the applicant has. */
  readonly matchingApplicantSkillIds: readonly bigint[];
  /** `missing_applicant_skill_ids`: the other unique job skills. */
  readonly missingApplicantSkillIds: readonly bigint[];
}

function unique(ids: readonly bigint[]): bigint[] {
  const result: bigint[] = [];
  for (const id of ids) {
    if (!result.includes(id)) result.push(id);
  }
  return result;
}

/**
 * `_compute_applicant_matching_score` (:18-44): without an active applicant
 * or without job skills everything is empty. Otherwise the score is the
 * applicant total (degree when the job degree is above 1, plus each job
 * skill's `min(applicant level, job level * 2)`) over the job total (job
 * degree plus every job skill progress), times 100, or 0 when that total is
 * 0. The matching ids are the unique job skill ids present among the
 * applicant's current skills and the missing ids are the rest.
 */
export function computeApplicantMatchingScore(
  values: JobApplicantMatchingValues,
): JobApplicantMatchingResult {
  const jobSkillIds = unique(values.jobSkills.map((skill) => skill.skillId));
  if (values.activeApplicantId === null || values.jobSkills.length === 0) {
    return {
      applicantMatchingScore: 0,
      matchingApplicantSkillIds: [],
      missingApplicantSkillIds: [],
    };
  }

  const applicantSkillMap = new Map<bigint, number>();
  for (const skill of values.applicantCurrentSkills) {
    // A dict comprehension: a duplicated skill id keeps the last level.
    applicantSkillMap.set(skill.skillId, skill.levelProgress);
  }

  const jobDegree = (values.expectedDegreeScore ?? 0) * 100;
  let jobTotal = jobDegree;
  const applicantDegree = jobDegree > 1 ? (values.applicantTypeScore ?? 0) * 100 : 0;
  let applicantTotal = applicantDegree;
  for (const skill of values.jobSkills) {
    jobTotal += skill.levelProgress;
    applicantTotal += Math.min(applicantSkillMap.get(skill.skillId) ?? 0, skill.levelProgress * 2);
  }

  const matchingApplicantSkillIds = jobSkillIds.filter((skillId) => applicantSkillMap.has(skillId));
  return {
    applicantMatchingScore: jobTotal ? (applicantTotal / jobTotal) * 100 : 0,
    matchingApplicantSkillIds,
    missingApplicantSkillIds: jobSkillIds.filter(
      (skillId) => !matchingApplicantSkillIds.includes(skillId),
    ),
  };
}

export interface JobDisplayNameValues {
  readonly showMatchingScoreInName: boolean;
  readonly displayName: string | null;
  readonly name: string | null;
  readonly applicantMatchingScore: number;
}

/**
 * `_compute_display_name` (:79-85): under `show_matching_score_in_name` and
 * a truthy matching score, append `" \t --<score:.0f>%--"` to the base name
 * and trim. The base hr.job display name is its name.
 */
export function computeJobDisplayName(values: JobDisplayNameValues): string | null {
  const base = values.displayName || values.name;
  if (!values.showMatchingScoreInName || !values.applicantMatchingScore) return base;
  return `${base ?? 'False'} \t --${formatScorePercent(values.applicantMatchingScore)}%--`.trim();
}

export interface JobNameSearchRow {
  readonly id: bigint;
  readonly displayName: string;
  readonly noOfRecruitment: number;
  readonly applicantMatchingScore: number;
}

export interface JobNameSearchValues {
  /** The rows the search_fetch domain returns, before filtering by id. */
  readonly jobs: readonly JobNameSearchRow[];
  /** `active_applicant_job_ids` from context, excluded from the result. */
  readonly excludedJobIds: readonly bigint[];
  readonly limit: number;
}

/**
 * `name_search` (:87-96) under `show_matching_score_in_name`: drop the jobs
 * in `active_applicant_job_ids`, then sort by `(no_of_recruitment > 0,
 * applicant_matching_score)` descending (Python tuple order, stable) and keep
 * `limit`.
 */
export function rankJobsForNameSearch(
  values: JobNameSearchValues,
): { readonly id: bigint; readonly displayName: string }[] {
  return values.jobs
    .filter((job) => !values.excludedJobIds.includes(job.id))
    .sort((left, right) => {
      const leftHasRecruitment = left.noOfRecruitment > 0;
      const rightHasRecruitment = right.noOfRecruitment > 0;
      if (leftHasRecruitment !== rightHasRecruitment) return leftHasRecruitment ? -1 : 1;
      return right.applicantMatchingScore - left.applicantMatchingScore;
    })
    .slice(0, values.limit)
    .map((job) => ({ id: job.id, displayName: job.displayName }));
}
