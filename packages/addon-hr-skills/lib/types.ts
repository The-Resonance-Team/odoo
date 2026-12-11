// Shared value types for the hr.individual.skill.mixin ports.
// Source: odoo-old/addons/hr_skills/models/hr_individual_skill_mixin.py
// (pinned 67611077d3ee).

import type { CalendarDate } from '@odoo/addon-hr';

/** `hr.skill.level` values read by the mixin (`_order = "level_progress"`). */
export interface SkillLevelRef {
  readonly id: bigint;
  readonly name: string;
  readonly levelProgress: number;
  readonly defaultLevel: boolean;
}

/** `hr.skill.type` values read by the mixin (`_order = "sequence, name"`). */
export interface SkillTypeRef {
  readonly id: bigint;
  readonly name: string;
  readonly sequence: number;
  readonly isCertification: boolean;
  readonly color: number;
  readonly levelsCount: number;
  /** `skill_ids`, in `hr.skill` order (`sequence, name`). */
  readonly skillIds: readonly bigint[];
}

/**
 * One `hr.individual.skill.mixin` record. `linkedId` is the id behind
 * `_linked_field_name()` (`employee_id`, `job_id`, ...). Dates are Odoo
 * `fields.Date` values; `null` is Odoo's empty value (`False`).
 */
export interface IndividualSkillRef {
  readonly id: bigint;
  readonly linkedId: bigint;
  readonly skillId: bigint;
  readonly skillLevelId: bigint | null;
  readonly skillTypeId: bigint;
  readonly validFrom: CalendarDate;
  readonly validTo: CalendarDate | null;
  readonly isCertification: boolean;
  /** `display_name`, `"<skill>: <level>"`. */
  readonly displayName: string;
}

/** Right leaf of a CREATE command on the mixin. */
export interface CreateIndividualSkillValues {
  readonly linkedId: bigint;
  readonly skillId: bigint;
  readonly skillLevelId: bigint;
  readonly skillTypeId: bigint;
  readonly validFrom: CalendarDate | null;
  readonly validTo: CalendarDate | null;
}
