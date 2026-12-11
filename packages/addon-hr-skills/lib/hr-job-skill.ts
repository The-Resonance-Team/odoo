// Pure port of the hr.job.skill skill extension of hr.job.
// Source: odoo-old/addons/hr_skills/models/hr_job_skill.py and the
// hr.individual.skill.mixin defaults it inherits
// (hr_individual_skill_mixin.py), pinned 67611077d3ee. Recordsets, the ORM
// and DML stay in the caller.

/** `_rec_name` (:10). */
export const JOB_SKILL_REC_NAME = 'skill_id';

/** `_linked_field_name` (:19-20): the skill links to a job. */
export const JOB_SKILL_LINKED_FIELD = 'job_id';

/** `_can_edit_certification_validity_period` (:22-23): job skills cannot edit a certification's validity period. */
export function canEditCertificationValidityPeriod(): false {
  return false;
}

/** `valid_from` default `fields.Date.context_today` (mixin :56). */
export function computeValidFromDefault(contextToday: string): string {
  return contextToday;
}

export interface SkillTypeCandidate {
  readonly id: bigint;
  readonly isCertification: boolean;
}

export interface DefaultSkillTypeValues {
  /** Context key `certificate_skill` (mixin :42-45). */
  readonly certificateSkill: boolean;
  /** `hr.skill.type` rows in `_order = sequence, name`, the search's order. */
  readonly skillTypes: readonly SkillTypeCandidate[];
}

/**
 * `_default_skill_type_id` (mixin :42-45): with the certificate context, the
 * first certification type; otherwise the first type in `_order`. The ORM
 * search and its limit stay in the caller.
 */
export function getDefaultSkillTypeId(values: DefaultSkillTypeValues): bigint | null {
  const candidates = values.certificateSkill
    ? values.skillTypes.filter((type) => type.isCertification)
    : values.skillTypes;
  return candidates[0]?.id ?? null;
}

/**
 * `_compute_skill_id` (mixin :233-239): the first skill of the type, or null
 * when the type is unset or has no skill.
 */
export function computeSkillId(
  skillTypeId: bigint | null,
  skillIds: readonly bigint[],
): bigint | null {
  if (skillTypeId === null) {
    return null;
  }
  return skillIds[0] ?? null;
}

export interface IndividualSkillDisplayNameValues {
  readonly skillName: string;
  readonly skillLevelName: string;
}

/**
 * `_compute_display_name` (mixin :250-252): "skill: level". `_rec_name` is
 * `skill_id` (:10), but this compute overrides the base display name.
 */
export function computeIndividualSkillDisplayName(
  values: IndividualSkillDisplayNameValues,
): string {
  return `${values.skillName}: ${values.skillLevelName}`;
}
