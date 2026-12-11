// Pure overlap matching of hr.individual.skill.mixin.
// Source: odoo-old/addons/hr_skills/models/hr_individual_skill_mixin.py
// (pinned 67611077d3ee):
//   _check_not_overlapping_regular_skill :66-110
//   _get_overlapping_individual_skill   :112-194
// The Domain construction and the search stay in the caller: it supplies the
// rows the search would return and receives the overlapping pairs.

import { DATE_MAX } from './calendar-date';
import type { IndividualSkillRef } from './types';

export interface OverlappingIndividualSkill {
  /** The existing record the new values collide with. */
  readonly existing: IndividualSkillRef;
  /** The new values that overlap it, in input order. */
  readonly newSkills: readonly IndividualSkillRef[];
}

function linkedSkillKey(skill: IndividualSkillRef): string {
  return `${skill.linkedId}|${skill.skillId}`;
}

function certificationKey(skill: IndividualSkillRef): string {
  return `${skill.linkedId}|${skill.skillId}|${skill.skillLevelId ?? 'False'}|${skill.validFrom}|${skill.validTo ?? 'False'}`;
}

function pushTo<K>(map: Map<K, IndividualSkillRef[]>, key: K, value: IndividualSkillRef): void {
  const values = map.get(key);
  if (values) values.push(value);
  else map.set(key, [value]);
}

/**
 * The date comparison of :175-183, clause by clause. An open `valid_to`
 * (null) reads as an open end; Odoo's second clause would compare a date to
 * `False` (a Python TypeError) when the new value has no stop date, so that
 * case is an intentional difference documented in the ledger.
 */
function datesOverlap(existing: IndividualSkillRef, candidate: IndividualSkillRef): boolean {
  const existingTo = existing.validTo;
  const candidateTo = candidate.validTo ?? DATE_MAX;
  const first =
    existing.validFrom <= candidate.validFrom &&
    (existingTo === null || existingTo >= candidate.validFrom);
  const second =
    existing.validFrom <= candidateTo && (existingTo === null || existingTo >= candidateTo);
  return first || second;
}

/**
 * `_get_overlapping_individual_skill` (:112-194) for the matching half.
 * Certifications (when the validity period is editable) match on the linked
 * record, skill, level and exact validity range; regular skills match on the
 * linked record and skill with Odoo's date clauses. A value never overlaps
 * itself, as Odoo's `id != id` domain term.
 */
export function findOverlappingIndividualSkills(
  valsList: readonly IndividualSkillRef[],
  existingSkills: readonly IndividualSkillRef[],
  canEditCertificationValidityPeriod: boolean,
): OverlappingIndividualSkill[] {
  const certifications = new Map<string, IndividualSkillRef[]>();
  const regular = new Map<string, IndividualSkillRef[]>();
  for (const vals of valsList) {
    if (canEditCertificationValidityPeriod && vals.isCertification) {
      pushTo(certifications, certificationKey(vals), vals);
    } else {
      pushTo(regular, linkedSkillKey(vals), vals);
    }
  }

  const overlapping: OverlappingIndividualSkill[] = [];
  for (const existing of existingSkills) {
    const newSkills: IndividualSkillRef[] = [];
    if (canEditCertificationValidityPeriod && existing.isCertification) {
      for (const vals of certifications.get(certificationKey(existing)) ?? []) {
        if (vals.id !== existing.id) newSkills.push(vals);
      }
    } else {
      for (const vals of regular.get(linkedSkillKey(existing)) ?? []) {
        if (vals.id !== existing.id && datesOverlap(existing, vals)) newSkills.push(vals);
      }
    }
    if (newSkills.length > 0) overlapping.push({ existing, newSkills });
  }
  return overlapping;
}

function pythonDate(value: string | null): string {
  return value ?? 'False';
}

/**
 * `_check_not_overlapping_regular_skill` (:66-110): the ValidationError text
 * built from the overlapping pairs. The caller raises it.
 */
export function checkNotOverlappingRegularSkill(
  overlapping: readonly OverlappingIndividualSkill[],
): string | null {
  if (overlapping.length === 0) return null;
  const errors = overlapping.map(
    ({ existing, newSkills }) =>
      `• ${newSkills.map((skill) => skill.displayName).join(', ')} conflicts with the existing skill/certification ${existing.displayName} from ${existing.validFrom} to ${pythonDate(existing.validTo)}`,
  );
  return `The following skills can't be created as they overlap or exactly match existing skills:\n${errors.join('\n')}`;
}
