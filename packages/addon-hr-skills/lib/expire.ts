// Pure decision of hr.individual.skill.mixin._expire_individual_skills.
// Source: odoo-old/addons/hr_skills/models/hr_individual_skill_mixin.py
// (pinned 67611077d3ee): :258-295.
// The returned ORM commands ([2, id] unlink and [1, id, {'valid_to': ...}])
// are the caller's; this port returns which records each command targets.

import type { CalendarDate } from '@odoo/addon-hr';

import { addDays } from './calendar-date';
import { findOverlappingIndividualSkills } from './overlap';
import type { IndividualSkillRef } from './types';

export interface ExpireIndividualSkillsValues {
  /** The recordset `self` being expired. */
  readonly skills: readonly IndividualSkillRef[];
  /** `fields.Date.context_today(self)`. */
  readonly today: CalendarDate;
  /**
   * The rows the overlap search would return, `self` included; the search and
   * its domain stay in the caller.
   */
  readonly existingSkills: readonly IndividualSkillRef[];
  /** `self._can_edit_certification_validity_period()`. */
  readonly canEditCertificationValidityPeriod: boolean;
}

export interface ExpireIndividualSkillsPlan {
  /** Ids Odoo unlinks (`[2, id]`). */
  readonly removeIds: readonly bigint[];
  /** Ids Odoo archives by writing yesterday as `valid_to` (`[1, id, ...]`). */
  readonly archiveIds: readonly bigint[];
}

/**
 * `_expire_individual_skills` (:258-295): a skill started yesterday or later,
 * or already stopped, is removed; the others are archived at yesterday. An
 * archive candidate whose shortened range would overlap another skill is
 * removed instead. Order follows the input recordset.
 */
export function planExpireIndividualSkills(
  values: ExpireIndividualSkillsValues,
): ExpireIndividualSkillsPlan {
  const yesterday = addDays(values.today, -1);
  const removeIds: bigint[] = [];
  const archive: IndividualSkillRef[] = [];
  for (const skill of values.skills) {
    if (skill.validFrom >= yesterday || (skill.validTo !== null && skill.validTo <= yesterday)) {
      removeIds.push(skill.id);
    } else {
      archive.push(skill);
    }
  }

  if (archive.length === 0) return { removeIds, archiveIds: [] };

  const candidates = archive.map((skill) => ({ ...skill, validTo: yesterday }));
  const overlapping = findOverlappingIndividualSkills(
    candidates,
    values.existingSkills,
    values.canEditCertificationValidityPeriod,
  );
  const overlappedIds = new Set<bigint>();
  for (const { newSkills } of overlapping) {
    for (const skill of newSkills) overlappedIds.add(skill.id);
  }
  const changed = archive.filter((skill) => overlappedIds.has(skill.id));
  const changedIds = new Set(changed.map((skill) => skill.id));
  removeIds.push(...changed.map((skill) => skill.id));
  return {
    removeIds,
    archiveIds: archive.filter((skill) => !changedIds.has(skill.id)).map((skill) => skill.id),
  };
}
