// Pure port of the hr.applicant application count.
// Source: odoo-old/addons/hr_recruitment/models/hr_applicant.py (pinned
// 67611077d3ee)
//   _compute_application_count :274-316
// The search over similar applicants stays in the caller: its rows are an
// input, built from _get_similar_applicants_domain(ignore_talent=True).

import type { SimilarApplicantValues } from './similar-applicant';

export interface SimilarApplicantRow extends SimilarApplicantValues {
  readonly id: bigint;
  readonly poolApplicantId: bigint | null;
}

export interface ApplicationCountValues extends SimilarApplicantValues {
  readonly poolApplicantId: bigint | null;
  /**
   * The rows `_get_similar_applicants_domain(ignore_talent=True)` would
   * return: the same email, sanitized phone, LinkedIn, pool applicant or id,
   * with `talent_pool_ids = False` and `active_test=False`.
   */
  readonly matchingApplicants: readonly SimilarApplicantRow[];
}

function addTo(map: Map<string, Set<bigint>>, key: string | null, id: bigint): void {
  if (!key) return;
  const ids = map.get(key) ?? new Set<bigint>();
  ids.add(id);
  map.set(key, ids);
}

/**
 * `_compute_application_count` (:274-316): the number of applications that
 * share this application's normalized email, sanitized phone, LinkedIn or
 * pool applicant. Faithful quirks: the applicant itself is counted (the
 * search matches its id), archived rows are included (`active_test=False`),
 * and a talent (talent_pool_ids set) is excluded by `ignore_talent`, so its
 * count can be 0.
 */
export function computeApplicationCount(values: ApplicationCountValues): number {
  const emails = new Map<string, Set<bigint>>();
  const phones = new Map<string, Set<bigint>>();
  const linkedins = new Map<string, Set<bigint>>();
  const poolApplicants = new Map<bigint, Set<bigint>>();
  for (const applicant of values.matchingApplicants) {
    addTo(emails, applicant.emailNormalized, applicant.id);
    addTo(phones, applicant.partnerPhoneSanitized, applicant.id);
    addTo(linkedins, applicant.linkedinProfile, applicant.id);
    if (applicant.poolApplicantId != null) {
      const ids = poolApplicants.get(applicant.poolApplicantId) ?? new Set<bigint>();
      ids.add(applicant.id);
      poolApplicants.set(applicant.poolApplicantId, ids);
    }
  }

  const relatedIds = new Set<bigint>();
  if (values.emailNormalized) {
    for (const id of emails.get(values.emailNormalized) ?? []) relatedIds.add(id);
  }
  if (values.partnerPhoneSanitized) {
    for (const id of phones.get(values.partnerPhoneSanitized) ?? []) relatedIds.add(id);
  }
  if (values.linkedinProfile) {
    for (const id of linkedins.get(values.linkedinProfile) ?? []) relatedIds.add(id);
  }
  if (values.poolApplicantId != null) {
    for (const id of poolApplicants.get(values.poolApplicantId) ?? []) relatedIds.add(id);
  }
  return relatedIds.size;
}
