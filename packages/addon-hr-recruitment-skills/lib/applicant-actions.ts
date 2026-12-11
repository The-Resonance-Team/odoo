// Pure ports of the hr.applicant action context.
// Source: odoo-old/addons/hr_recruitment_skills/models/hr_applicant.py
// (pinned 67611077d3ee)
//   action_job_add_applicants :165-177
// The super() action, the searches and the context assignment stay in the
// caller: it passes the rows the searches would return.

/** Recordset union: unique ids in first-seen order. */
function unionIds(...groups: readonly (readonly bigint[])[]): bigint[] {
  const result: bigint[] = [];
  for (const group of groups) {
    for (const id of group) {
      if (!result.includes(id)) result.push(id);
    }
  }
  return result;
}

export interface JobAddApplicantsContextValues {
  /** `len(self.ids)`; the context is only extended for a single applicant. */
  readonly applicantCount: number;
  readonly applicantId: bigint;
  /** `self.skill_ids.ids`. */
  readonly applicantSkillIds: readonly bigint[];
  /** `self.job_id.id`; null is Odoo's empty many2one. */
  readonly jobId: bigint | null;
  /**
   * `pool_applicant_id.linked_applicant_ids.job_id` when the applicant is a
   * pool member; null otherwise (then the similar applicants are used).
   */
  readonly poolLinkedJobIds: readonly bigint[] | null;
  /** `search(_get_similar_applicants_domain()).job_id` for a non-pool applicant. */
  readonly similarApplicantJobIds: readonly bigint[];
}

export interface JobAddApplicantsContext {
  readonly activeApplicantSkillIds: readonly bigint[];
  readonly activeApplicantId: bigint;
  readonly activeApplicantJobIds: readonly bigint[];
}

/**
 * `action_job_add_applicants` (:165-177): for a single applicant, expose its
 * skills, its id and the union of its job with the jobs of its pool's linked
 * applicants (or of the similar applicants when it is not in a pool).
 * Returns null when the context is not extended (more than one applicant).
 */
export function getJobAddApplicantsContext(
  values: JobAddApplicantsContextValues,
): JobAddApplicantsContext | null {
  if (values.applicantCount !== 1) return null;
  const relatedJobIds =
    values.poolLinkedJobIds !== null ? values.poolLinkedJobIds : values.similarApplicantJobIds;
  return {
    activeApplicantSkillIds: [...values.applicantSkillIds],
    activeApplicantId: values.applicantId,
    activeApplicantJobIds: unionIds(values.jobId === null ? [] : [values.jobId], relatedJobIds),
  };
}
