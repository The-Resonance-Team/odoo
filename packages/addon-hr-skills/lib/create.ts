// Pure selection and deduplication of
// hr.individual.skill.mixin._create_individual_skills.
// Source: odoo-old/addons/hr_skills/models/hr_individual_skill_mixin.py
// (pinned 67611077d3ee): :297-416.
// The caller performs the searches (existing rows and certification types),
// then turns the plan into CREATE commands and runs the expire plan on
// archiveIds.

import type { CreateIndividualSkillValues, IndividualSkillRef } from './types';

export interface CreateIndividualSkillsValues {
  /** The right leaves of the CREATE commands. */
  readonly valsList: readonly CreateIndividualSkillValues[];
  /**
   * The rows the existing-skills search returns: same linked record and skill,
   * active or certified (`valid_to` empty or in the future).
   */
  readonly existingSkills: readonly IndividualSkillRef[];
  /** Ids of the `hr.skill.type` rows of `valsList` flagged certification. */
  readonly certificationTypeIds: ReadonlySet<bigint>;
  /** `self._can_edit_certification_validity_period()`. */
  readonly canEditCertificationValidityPeriod: boolean;
}

export interface CreateIndividualSkillsPlan {
  /** Existing ids to expire before creating the new skills. */
  readonly archiveIds: readonly bigint[];
  /** The values to create, in input order after deduplication. */
  readonly creates: readonly CreateIndividualSkillValues[];
}

function linkedSkillKey(linkedId: bigint, skillId: bigint): string {
  return `${linkedId}|${skillId}`;
}

function certificationKey(
  linkedId: bigint,
  skillId: bigint,
  skillLevelId: bigint | null,
  validFrom: string | null,
  validTo: string | null,
): string {
  return `${linkedId}|${skillId}|${skillLevelId ?? 'False'}|${validFrom ?? 'False'}|${validTo ?? 'False'}`;
}

/**
 * `_create_individual_skills` (:297-416) for the decisions before the DML:
 * exact duplicates (same linked record, skill and validity range) are dropped;
 * a certification identical to an existing one (level and range included) is
 * dropped; a regular skill archives the existing skills of the same linked
 * record and skill; everything else is created. The grouping, the certification
 * set and the archive recordset are replayed from the searched rows.
 */
export function planCreateIndividualSkills(
  values: CreateIndividualSkillsValues,
): CreateIndividualSkillsPlan {
  const grouped = new Map<string, IndividualSkillRef[]>();
  for (const skill of values.existingSkills) {
    const key = linkedSkillKey(skill.linkedId, skill.skillId);
    const group = grouped.get(key);
    if (group) group.push(skill);
    else grouped.set(key, [skill]);
  }

  const certificationSet = new Set<string>();
  for (const skill of values.existingSkills) {
    if (!skill.isCertification) continue;
    certificationSet.add(
      certificationKey(
        skill.linkedId,
        skill.skillId,
        skill.skillLevelId,
        skill.validFrom,
        skill.validTo,
      ),
    );
  }

  const seenSkills = new Set<string>();
  const archiveIds: bigint[] = [];
  const archived = new Set<bigint>();
  const creates: CreateIndividualSkillValues[] = [];

  for (const vals of values.valsList) {
    const isCertificate =
      values.canEditCertificationValidityPeriod &&
      values.certificationTypeIds.has(vals.skillTypeId);

    const skillKey = certificationKey(
      vals.linkedId,
      vals.skillId,
      null,
      vals.validFrom,
      vals.validTo,
    );
    if (seenSkills.has(skillKey)) continue;
    seenSkills.add(skillKey);

    if (isCertificate) {
      const key = certificationKey(
        vals.linkedId,
        vals.skillId,
        vals.skillLevelId,
        vals.validFrom,
        vals.validTo,
      );
      if (certificationSet.has(key)) continue;
    } else {
      for (const existing of grouped.get(linkedSkillKey(vals.linkedId, vals.skillId)) ?? []) {
        if (archived.has(existing.id)) continue;
        archived.add(existing.id);
        archiveIds.push(existing.id);
      }
    }
    creates.push(vals);
  }

  return { archiveIds, creates };
}
