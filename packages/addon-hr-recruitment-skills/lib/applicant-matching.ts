// Pure ports of the hr.applicant skill matching.
// Source: odoo-old/addons/hr_recruitment_skills/models/hr_applicant.py
// (pinned 67611077d3ee)
//   _compute_matching_skill_ids :50-69
//   _compute_matching_score    :71-77
//   _get_matching_scores       :79-105
// The matching_job_id context lookup and the field assignments stay in the
// caller: it resolves the effective job (matching job or applicant job) and
// passes it in.

import { pythonRound } from './python-number';

/** One `hr.job.skill` row: `skill_id` and its `level_progress`. */
export interface SkillProgress {
  readonly skillId: bigint;
  readonly levelProgress: number;
}

/** The effective job requirements: `job_skill_ids` and `expected_degree`. */
export interface JobRequirements {
  readonly skills: readonly SkillProgress[];
  /** `expected_degree.score`; null is no expected degree (Odoo's empty record). */
  readonly expectedDegreeScore: number | null;
}

export interface MatchingSkillValues {
  /** The matching job when set in context, else the applicant's job; null when none. */
  readonly job: JobRequirements | null;
  /** `current_applicant_skill_ids` (the validity selection already applied). */
  readonly currentSkills: readonly { readonly skillId: bigint }[];
  /** `type_id.score`; null is Odoo's empty many2one, read as 0. */
  readonly applicantTypeScore: number | null;
}

export interface MatchingSkillResult {
  /** `matching_skill_ids`: unique current skill ids present in the job skills. */
  readonly matchingSkillIds: readonly bigint[];
  /** `missing_skill_ids`: unique job skill ids the applicant has no current skill for. */
  readonly missingSkillIds: readonly bigint[];
  readonly isDegreeScoreMatching: boolean;
}

function hasRequirements(job: JobRequirements): boolean {
  return job.skills.length > 0 || job.expectedDegreeScore !== null;
}

function jobSkillMap(job: JobRequirements): Map<bigint, number> {
  const map = new Map<bigint, number>();
  for (const skill of job.skills) {
    // A dict comprehension: a duplicated skill id keeps the last level.
    map.set(skill.skillId, skill.levelProgress);
  }
  return map;
}

function unique(ids: readonly bigint[]): bigint[] {
  const result: bigint[] = [];
  for (const id of ids) {
    if (!result.includes(id)) result.push(id);
  }
  return result;
}

/**
 * `_compute_matching_skill_ids` (:50-69): without a job or without any job
 * skill or expected degree every result is empty/false. Otherwise the
 * matching ids are the current skills whose skill is required (recordset
 * union order), the missing ids are the job skills minus those matching, and
 * the degree matches when the applicant's degree score reaches the job's.
 */
export function computeMatchingSkillIds(values: MatchingSkillValues): MatchingSkillResult {
  if (!values.job || !hasRequirements(values.job)) {
    return { matchingSkillIds: [], missingSkillIds: [], isDegreeScoreMatching: false };
  }
  const map = jobSkillMap(values.job);
  const matchingSkillIds = unique(
    values.currentSkills.filter((skill) => map.has(skill.skillId)).map((skill) => skill.skillId),
  );
  const missingSkillIds = unique(values.job.skills.map((skill) => skill.skillId)).filter(
    (skillId) => !matchingSkillIds.includes(skillId),
  );
  const isDegreeScoreMatching =
    values.job.expectedDegreeScore !== null &&
    (values.applicantTypeScore ?? 0) >= values.job.expectedDegreeScore;
  return { matchingSkillIds, missingSkillIds, isDegreeScoreMatching };
}

export interface MatchingScoreValues {
  readonly job: JobRequirements | null;
  /** `current_applicant_skill_ids` with their `level_progress`. */
  readonly currentSkills: readonly SkillProgress[];
  readonly applicantTypeScore: number | null;
}

export interface MatchingScores {
  readonly degreeScore: number;
  readonly skillsScore: number;
  readonly matchingScore: number;
}

/**
 * `_get_matching_scores` (:79-105) as assigned by `_compute_matching_score`
 * (:71-77): the job total is its skill progress plus `expected_degree.score *
 * 100`; the degree part only counts when that job degree is above 1; each
 * matching skill counts `min(level_progress, job level * 2)`; each part is
 * `round(100 * part / total)` with Python's half-to-even rounding and the
 * matching score is their sum (it can exceed 100).
 */
export function computeMatchingScores(values: MatchingScoreValues): MatchingScores {
  const scores: MatchingScores = { degreeScore: 0, skillsScore: 0, matchingScore: 0 };
  if (!values.job || !hasRequirements(values.job)) return scores;

  const jobDegree = (values.job.expectedDegreeScore ?? 0) * 100;
  const jobTotal =
    values.job.skills.reduce((total, skill) => total + skill.levelProgress, 0) + jobDegree;
  if (!jobTotal) return scores;

  const map = jobSkillMap(values.job);
  const matchingSkills = values.currentSkills.filter((skill) => map.has(skill.skillId));
  const applicantDegree = jobDegree > 1 ? (values.applicantTypeScore ?? 0) * 100 : 0;
  const skillsTotal = matchingSkills.reduce(
    (total, skill) => total + Math.min(skill.levelProgress, (map.get(skill.skillId) ?? 0) * 2),
    0,
  );

  const degreeScore = pythonRound((100 * applicantDegree) / jobTotal);
  const skillsScore = pythonRound((100 * skillsTotal) / jobTotal);
  return { degreeScore, skillsScore, matchingScore: degreeScore + skillsScore };
}
