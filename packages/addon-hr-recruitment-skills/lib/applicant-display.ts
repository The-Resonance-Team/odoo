// Pure ports of the hr.applicant display name and matching-score search.
// Source: odoo-old/addons/hr_recruitment_skills/models/hr_applicant.py
// (pinned 67611077d3ee)
//   _compute_display_name :215-223
//   name_search          :225-236
// The base display name is reused from addon-hr-recruitment
// (hr_recruitment _compute_display_name); the search itself and the limit
// slicing of the ORM stay in the caller.

import { computeDisplayName } from '@odoo/addon-hr-recruitment';

import {
  computeMatchingScores,
  type JobRequirements,
  type SkillProgress,
} from './applicant-matching';
import { formatScorePercent } from './python-number';

export interface ApplicantDisplayNameValues {
  /** `env.context['show_partner_name']` of the base hr_recruitment compute. */
  readonly showPartnerName: boolean;
  readonly partnerName: string | null;
  /** `applicant.name`, the fallback after the base display name. */
  readonly name: string | null;
  readonly showMatchingScoreInName: boolean;
  /** `matching_job_id` in context when set; null when the applicant's job is used. */
  readonly job: JobRequirements | null;
  readonly currentSkills: readonly SkillProgress[];
  readonly applicantTypeScore: number | null;
  /** `applicant.matching_score`, used when no matching job is in context. */
  readonly storedMatchingScore: number;
}

/**
 * `_compute_display_name` (:215-223): the base name, then under
 * `show_matching_score_in_name` and a truthy score the suffix
 * `" \t --<score:.0f>%--"` (Python half-to-even formatting), trimmed. A null
 * base and name render as Python's False.
 */
export function computeApplicantDisplayName(values: ApplicantDisplayNameValues): string | null {
  const base = computeDisplayName({
    showPartnerName: values.showPartnerName,
    partnerName: values.partnerName,
  });
  if (!values.showMatchingScoreInName) return base;
  const score = values.job
    ? computeMatchingScores({
        job: values.job,
        currentSkills: values.currentSkills,
        applicantTypeScore: values.applicantTypeScore,
      }).matchingScore
    : values.storedMatchingScore;
  if (!score) return base;
  const label = base ?? values.name;
  return `${label ?? 'False'} \t --${formatScorePercent(score)}%--`.trim();
}

export interface ApplicantNameSearchRow {
  readonly id: bigint;
  readonly displayName: string;
  readonly matchingScore: number;
  readonly currentSkills: readonly SkillProgress[];
  readonly applicantTypeScore: number | null;
}

export interface ApplicantNameSearchValues {
  /** The rows the search domain returns, before sorting. */
  readonly applicants: readonly ApplicantNameSearchRow[];
  readonly job: JobRequirements | null;
  readonly limit: number;
}

/**
 * `name_search` (:225-236) under `show_matching_score_in_name`: sort the
 * searched applicants by their matching score (computed with the context job,
 * else the stored score) descending and keep `limit`. Python's sorted is
 * stable, so equal scores keep the search order. The domain and the
 * search itself are the caller's.
 */
export function rankApplicantsForNameSearch(
  values: ApplicantNameSearchValues,
): { readonly id: bigint; readonly displayName: string }[] {
  return values.applicants
    .map((applicant) => ({
      applicant,
      score: values.job
        ? computeMatchingScores({
            job: values.job,
            currentSkills: applicant.currentSkills,
            applicantTypeScore: applicant.applicantTypeScore,
          }).matchingScore
        : applicant.matchingScore,
    }))
    .sort((left, right) => right.score - left.score)
    .slice(0, values.limit)
    .map(({ applicant }) => ({ id: applicant.id, displayName: applicant.displayName }));
}
