// Pure ports of the hr.applicant talent-pool computes and check.
// Source: odoo-old/addons/hr_recruitment/models/hr_applicant.py (pinned
// 67611077d3ee)
//   _check_talent_pool_required     :167-171
//   _compute_talent_pool_count     :180-228
//   _compute_is_pool              :318-320
//   _compute_is_applicant_in_pool :352-394
// Recordsets, searches and ORM wiring stay in the caller: each function takes
// plain values, and the rows an Odoo search would return are inputs.

import type { SimilarApplicantValues } from './similar-applicant';

export interface TalentPoolRequiredValues {
  readonly id: bigint;
  /** `pool_applicant_id`. */
  readonly poolApplicantId: bigint | null;
  /** `talent_pool_ids`. */
  readonly talentPoolIds: readonly bigint[];
}

/**
 * `_check_talent_pool_required` (:167-171): a talent (an application whose
 * pool applicant is itself) must belong to at least one talent pool. Odoo
 * raises `ValidationError`; the port returns the message or null.
 */
export function checkTalentPoolRequired(values: TalentPoolRequiredValues): string | null {
  if (values.poolApplicantId === values.id && values.talentPoolIds.length === 0) {
    return 'Talent must belong to at least one Talent Pool.';
  }
  return null;
}

/**
 * `_compute_is_pool` (:318-320): `is_pool_applicant = talent_pool_ids`, the
 * truthiness of the many2many.
 */
export function computeIsPool(talentPoolIds: readonly bigint[]): boolean {
  return talentPoolIds.length > 0;
}

export interface InPoolApplicantValues extends SimilarApplicantValues {
  /** `len(applicant.pool_applicant_id.talent_pool_ids)` for this row. */
  readonly poolTalentCount: number;
}

export interface TalentPoolCountValues {
  /** The stored `is_applicant_in_pool`, from `computeIsApplicantInPool`. */
  readonly isApplicantInPool: boolean;
  /** `len(pool_applicant_id.talent_pool_ids)`; null without pool_applicant_id. */
  readonly poolApplicantTalentCount: number | null;
  /** `email_from`, the guard of the email branch. */
  readonly emailFrom: string | null;
  readonly emailNormalized: string | null;
  readonly partnerPhoneSanitized: string | null;
  readonly linkedinProfile: string | null;
  /** The rows `_get_similar_applicants_domain() & in-pool` would return. */
  readonly inPoolApplicants: readonly InPoolApplicantValues[];
}

/** Python's `defaultdict(int)` read: a missing (or null) key is 0. */
function lookup(map: ReadonlyMap<string, number>, key: string | null): number {
  return key == null ? 0 : (map.get(key) ?? 0);
}

/**
 * `_compute_talent_pool_count` (:180-228): the number of pools this
 * application is linked to. A direct link (pool_applicant_id) counts the pools
 * of that talent; an indirect one (same normalized email, sanitized phone or
 * LinkedIn) takes the count of the matching in-pool applicant. Faithful
 * quirks: the email branch also requires `email_from`, and when several
 * in-pool rows share a key the last row's count wins (a dict assignment).
 */
export function computeTalentPoolCount(values: TalentPoolCountValues): number {
  if (!values.isApplicantInPool) {
    // (self - pool_applicants).talent_pool_count = 0
    return 0;
  }
  if (values.poolApplicantTalentCount != null) {
    // directly linked: len(pool_applicant_id.talent_pool_ids)
    return values.poolApplicantTalentCount;
  }

  const emails = new Map<string, number>();
  const phones = new Map<string, number>();
  const linkedins = new Map<string, number>();
  for (const applicant of values.inPoolApplicants) {
    if (applicant.emailNormalized) {
      emails.set(applicant.emailNormalized, applicant.poolTalentCount);
    }
    if (applicant.partnerPhoneSanitized) {
      phones.set(applicant.partnerPhoneSanitized, applicant.poolTalentCount);
    }
    if (applicant.linkedinProfile) {
      linkedins.set(applicant.linkedinProfile, applicant.poolTalentCount);
    }
  }

  if (values.emailFrom) {
    const count = lookup(emails, values.emailNormalized);
    if (count) return count;
  }
  if (values.partnerPhoneSanitized) {
    const count = lookup(phones, values.partnerPhoneSanitized);
    if (count) return count;
  }
  if (values.linkedinProfile) {
    const count = lookup(linkedins, values.linkedinProfile);
    if (count) return count;
  }
  return 0;
}

export interface IsApplicantInPoolValues extends SimilarApplicantValues {
  readonly talentPoolIds: readonly bigint[];
  readonly poolApplicantId: bigint | null;
  /** The rows `_get_similar_applicants_domain() & in-pool` would return. */
  readonly inPoolApplicants: readonly SimilarApplicantValues[];
}

/**
 * `_compute_is_applicant_in_pool` (:352-394): directly in a pool when the
 * application has talent_pool_ids or a pool_applicant_id, indirectly when it
 * shares a normalized email, sanitized phone or LinkedIn with an in-pool row.
 * Odoo builds the sets from one search over the whole recordset; the row is
 * therefore per record here and the search result is the caller's input.
 */
export function computeIsApplicantInPool(values: IsApplicantInPoolValues): boolean {
  if (values.talentPoolIds.length > 0 || values.poolApplicantId != null) {
    // direct = filtered(lambda a: a.talent_pool_ids or a.pool_applicant_id)
    return true;
  }

  const emails = new Set<string>();
  const phones = new Set<string>();
  const linkedins = new Set<string>();
  for (const applicant of values.inPoolApplicants) {
    if (applicant.emailNormalized) emails.add(applicant.emailNormalized);
    if (applicant.partnerPhoneSanitized) phones.add(applicant.partnerPhoneSanitized);
    if (applicant.linkedinProfile) linkedins.add(applicant.linkedinProfile);
  }

  return (
    (values.emailNormalized != null && emails.has(values.emailNormalized)) ||
    (values.partnerPhoneSanitized != null && phones.has(values.partnerPhoneSanitized)) ||
    (values.linkedinProfile != null && linkedins.has(values.linkedinProfile))
  );
}
