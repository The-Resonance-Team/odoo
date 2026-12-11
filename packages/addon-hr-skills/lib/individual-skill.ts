// Pure computes, defaults, onchanges and checks of hr.individual.skill.mixin.
// Source: odoo-old/addons/hr_skills/models/hr_individual_skill_mixin.py
// (pinned 67611077d3ee):
//   _get_passive_fields                 :20-34
//   _can_edit_certification_validity_period :36-40
//   _default_skill_type_id             :42-45
//   level_progress, color, levels_count, is_certification :54-62
//   _check_date                        :196-205
//   _check_skill_type                  :207-212
//   _check_skill_level                 :214-219
//   _compute_certification_skill_type_count :221-224
//   _onchange_is_certification         :226-230
//   _compute_skill_id                  :232-238
//   _compute_skill_level_id            :240-247
//   _compute_display_name              :249-252
//   _onchange_valid_date               :254-256
// The `_order` declaration (:14) is ported as compareIndividualSkillOrder.

import type { CalendarDate } from '@odoo/addon-hr';

import type { SkillLevelRef, SkillTypeRef } from './types';

/** `_get_passive_fields` (:20-34): the base mixin adds no passive field. */
export function getPassiveFields(): readonly string[] {
  return [];
}

/** `_can_edit_certification_validity_period` (:36-40): true for the base mixin. */
export function canEditCertificationValidityPeriod(): boolean {
  return true;
}

/**
 * `_default_skill_type_id` (:42-45): the first certification type when the
 * context asks for a certificate skill, else the first type. `skillTypes` are
 * the rows `search` would return, in `hr.skill.type` order
 * (`sequence, name`, active only); the search stays in the caller.
 */
export function selectDefaultSkillTypeId(
  skillTypes: readonly SkillTypeRef[],
  certificateSkill: boolean,
): bigint | null {
  const candidates = certificateSkill
    ? skillTypes.filter((skillType) => skillType.isCertification)
    : skillTypes;
  return candidates[0]?.id ?? null;
}

/** `level_progress` (:54): related `skill_level_id.level_progress`; an empty level is 0. */
export function computeLevelProgress(level: SkillLevelRef | null): number {
  return level?.levelProgress ?? 0;
}

/** `color` (:55): related `skill_type_id.color`; an empty type is 0. */
export function computeColor(skillType: SkillTypeRef | null): number {
  return skillType?.color ?? 0;
}

/** `levels_count` (:58): related `skill_type_id.levels_count`; an empty type is 0. */
export function computeLevelsCount(skillType: SkillTypeRef | null): number {
  return skillType?.levelsCount ?? 0;
}

/** `is_certification` (:61-62): related `skill_type_id.is_certification`. */
export function computeIsCertification(skillType: SkillTypeRef | null): boolean {
  return skillType?.isCertification ?? false;
}

export interface IndividualSkillOrderValues {
  /** `skill_type_id.sequence`, the first key of `hr.skill.type._order`. */
  readonly skillTypeSequence: number;
  /** `skill_type_id.name`, the second key of `hr.skill.type._order`. */
  readonly skillTypeName: string;
  /** `skill_level_id.level_progress`, the key of `hr.skill.level._order`. */
  readonly skillLevelProgress: number;
}

/**
 * `_order = "skill_type_id, skill_level_id desc"` (:14). Ordering on a
 * many2one delegates to the comodel's `_order` (odoo/orm/models.py
 * `_order_field_to_sql`): `hr.skill.type` orders by sequence then name, and
 * the descending level reverses `hr.skill.level`'s level progress. Equal keys
 * keep the input order; the SQL collation of names is not reproduced.
 */
export function compareIndividualSkillOrder(
  left: IndividualSkillOrderValues,
  right: IndividualSkillOrderValues,
): number {
  if (left.skillTypeSequence !== right.skillTypeSequence) {
    return left.skillTypeSequence < right.skillTypeSequence ? -1 : 1;
  }
  if (left.skillTypeName !== right.skillTypeName) {
    return left.skillTypeName < right.skillTypeName ? -1 : 1;
  }
  if (left.skillLevelProgress !== right.skillLevelProgress) {
    return left.skillLevelProgress > right.skillLevelProgress ? -1 : 1;
  }
  return 0;
}

/** `_compute_certification_skill_type_count` (:221-224): the search_count is the caller's. */
export function computeCertificationSkillTypeCount(skillTypes: readonly SkillTypeRef[]): number {
  return skillTypes.filter((skillType) => skillType.isCertification).length;
}

export interface IsCertificationOnchangeValues {
  readonly isCertification: boolean;
  /** The current `valid_to`. */
  readonly validTo: CalendarDate | null;
  /** `fields.Date.context_today(self)` in the record timezone. */
  readonly today: CalendarDate;
}

export interface IsCertificationOnchangeResult {
  readonly validFrom: CalendarDate;
  readonly validTo: CalendarDate | null;
}

/**
 * `_onchange_is_certification` (:226-230): the validity start resets to today
 * and an uncertified skill loses its validity stop; a certification keeps it.
 */
export function computeIsCertificationOnchange(
  values: IsCertificationOnchangeValues,
): IsCertificationOnchangeResult {
  return {
    validFrom: values.today,
    validTo: values.isCertification ? values.validTo : null,
  };
}

/**
 * `_compute_skill_id` (:232-238): the first skill of the type, in
 * `hr.skill._order`; no type (or no skill) clears it. The ordered ids are the
 * caller's read.
 */
export function computeSkillId(
  skillTypeId: bigint | null,
  skillIds: readonly bigint[],
): bigint | null {
  return skillTypeId === null ? null : (skillIds[0] ?? null);
}

/**
 * `_compute_skill_level_id` (:240-247): no skill clears the level; otherwise
 * the first level flagged `default_level`, else the first level. `levels` are
 * in `hr.skill.level._order` (level progress) and belong to the skill's type.
 */
export function computeSkillLevelId(
  skillId: bigint | null,
  levels: readonly SkillLevelRef[],
): bigint | null {
  if (skillId === null) return null;
  const defaultLevel = levels.find((level) => level.defaultLevel);
  return defaultLevel?.id ?? levels[0]?.id ?? null;
}

/**
 * `_compute_display_name` (:249-252): `"<skill>: <level>"`. Python renders
 * an empty many2one as `False`, kept here for parity.
 */
export function computeDisplayName(skillName: string | null, levelName: string | null): string {
  return `${skillName ?? 'False'}: ${levelName ?? 'False'}`;
}

/**
 * `_onchange_valid_date` (:254-256): warn only when both dates are set and the
 * stop date is before the start date.
 */
export function computeDisplayWarningMessage(
  validFrom: CalendarDate | null,
  validTo: CalendarDate | null,
): boolean {
  return validTo !== null && validFrom !== null && validTo < validFrom;
}

export interface DateCheckSkill {
  readonly displayName: string;
  readonly validFrom: CalendarDate;
  readonly validTo: CalendarDate | null;
}

/**
 * `_check_date` (:196-205): one line per skill whose stop date is before its
 * start date. Odoo concatenates the lines without a separator and raises
 * ValidationError; the port returns the message.
 */
export function checkDate(skills: readonly DateCheckSkill[]): string | null {
  let errorMessage = '';
  for (const skill of skills) {
    if (skill.validTo !== null && skill.validFrom > skill.validTo) {
      errorMessage += `• ${skill.displayName} from ${skill.validFrom} to ${skill.validTo}`;
    }
  }
  if (!errorMessage) return null;
  return `The following skills have their valid stop date prior to their valid start date:\n${errorMessage}`;
}

export interface SkillTypeCheckValues {
  readonly skillId: bigint;
  readonly skillName: string;
  readonly skillTypeName: string;
  /** `skill_type_id.skill_ids`. */
  readonly skillTypeSkillIds: readonly bigint[];
}

/**
 * `_check_skill_type` (:207-212): the skill must belong to the skill type's
 * skills. Odoo raises ValidationError; the port returns the message.
 */
export function checkSkillType(values: SkillTypeCheckValues): string | null {
  return values.skillTypeSkillIds.includes(values.skillId)
    ? null
    : `The skill ${values.skillName} and skill type ${values.skillTypeName} don't match`;
}

export interface SkillLevelCheckValues {
  readonly skillLevelId: bigint;
  readonly skillLevelName: string;
  readonly skillTypeName: string;
  /** `skill_type_id.skill_level_ids`. */
  readonly skillTypeLevelIds: readonly bigint[];
}

/**
 * `_check_skill_level` (:214-219): the level must belong to the skill type's
 * levels. Odoo raises ValidationError; the port returns the message.
 */
export function checkSkillLevel(values: SkillLevelCheckValues): string | null {
  return values.skillTypeLevelIds.includes(values.skillLevelId)
    ? null
    : `The skill level ${values.skillLevelName} is not valid for skill type: ${values.skillTypeName}`;
}
