// Pure ports of the hr.job recruitment-skills actions.
// Source: odoo-old/addons/hr_recruitment_skills/models/hr_job.py
// (pinned 67611077d3ee)
//   action_search_matching_applicants :46-77
//   action_job_add_applicants         :98-103
// The action record, views, help text, searches, sequence writes and context
// assignment stay in the caller.

export type RecruitmentDomainLeaf = readonly [field: string, operator: string, value: unknown];

/**
 * `action_search_matching_applicants` (:46-77) context: the action context
 * with `matching_job_id` set, `search_default_applicants` deleted and
 * `search_default_talents` set. Odoo deletes the key unconditionally (a
 * KeyError when absent); this port throws an Error in that case.
 */
export function computeMatchingApplicantsActionContext(
  actionContext: Readonly<Record<string, unknown>>,
  jobId: bigint,
): Record<string, unknown> {
  if (!('search_default_applicants' in actionContext)) {
    throw new Error('the matching applicants action context has no search_default_applicants');
  }
  const context: Record<string, unknown> = { ...actionContext, matching_job_id: jobId };
  delete context.search_default_applicants;
  context.search_default_talents = true;
  return context;
}

/**
 * `action_search_matching_applicants` (:46-77) domain: applicants of another
 * job that have at least one of the job's skills.
 */
export function computeMatchingApplicantsDomain(
  jobId: bigint,
  jobSkillIds: readonly bigint[],
): RecruitmentDomainLeaf[] {
  return [
    ['job_id', '!=', jobId],
    ['skill_ids', 'in', jobSkillIds],
  ];
}

export interface MatchingApplicantRow {
  readonly id: bigint;
  readonly matchingScore: number;
}

/**
 * `action_search_matching_applicants` (:46-77): the searched talents sorted
 * by `matching_score DESC` are written `sequence = index`; Python's sort is
 * stable, so equal scores keep the search order.
 */
export function planMatchingApplicantSequences(
  talents: readonly MatchingApplicantRow[],
): { readonly id: bigint; readonly sequence: number }[] {
  return [...talents]
    .sort((left, right) => right.matchingScore - left.matchingScore)
    .map((talent, sequence) => ({ id: talent.id, sequence }));
}

export interface JobAddApplicantsActionValues {
  readonly jobCount: number;
  readonly jobId: bigint;
  /** `self.application_ids.ids`. */
  readonly applicationIds: readonly bigint[];
}

export interface JobAddApplicantsActionContext {
  readonly activeJobId: bigint;
  readonly activeJobApplicantIds: readonly bigint[];
}

/**
 * `action_job_add_applicants` (:98-103): for a single job, expose its id and
 * its application ids. Returns null when the context is not extended.
 */
export function getJobAddApplicantsActionContext(
  values: JobAddApplicantsActionValues,
): JobAddApplicantsActionContext | null {
  if (values.jobCount !== 1) return null;
  return {
    activeJobId: values.jobId,
    activeJobApplicantIds: [...values.applicationIds],
  };
}
