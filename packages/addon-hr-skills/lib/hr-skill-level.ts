// Pure port of Odoo 20 hr.skill.level master-data behavior.
// Source: odoo-old/addons/hr_skills/models/hr_skill_level.py and the
// default-level selection of hr_individual_skill_mixin.py (pinned
// 67611077d3ee). Recordsets, the ORM and DML stay in the caller.

import type { SkillLevelRef } from './types';
export interface SkillLevelOrder {
  /** `level_progress`; the column is nullable in the rewrite. */
  readonly levelProgress: number | null;
}

/**
 * `_order = "level_progress"` (:10): ascending progress. PostgreSQL ASC puts
 * NULL last; equal progress keeps the caller's order.
 */
export function compareSkillLevelOrder(a: SkillLevelOrder, b: SkillLevelOrder): number {
  if (a.levelProgress === b.levelProgress) {
    return 0;
  }
  if (a.levelProgress === null) {
    return 1;
  }
  if (b.levelProgress === null) {
    return -1;
  }
  return a.levelProgress < b.levelProgress ? -1 : 1;
}

export const LEVEL_PROGRESS_RANGE_MESSAGE = 'Progress should be a number between 0 and 100.';

/**
 * `_check_level_progress` (:23-26): `CHECK(level_progress BETWEEN 0 AND 100)`.
 * A NULL passes the SQL check, and NaN is rejected as PostgreSQL rejects it.
 */
export function checkLevelProgress(levelProgress: number | null): string | null {
  if (levelProgress === null) {
    return null;
  }
  if (!(levelProgress >= 0 && levelProgress <= 100)) {
    return LEVEL_PROGRESS_RANGE_MESSAGE;
  }
  return null;
}

/**
 * `_compute_technical_is_new_default` (:30-31): always false. The field is
 * only set by the front-end, so the compute never carries information.
 */
export function computeTechnicalIsNewDefault(): false {
  return false;
}

export type { SkillLevelRef } from './types';

/**
 * `_compute_skill_level_id` (hr_individual_skill_mixin.py:241-247): without a
 * skill the level is empty; otherwise the default level, else the first level
 * in `_order`. `levels` are in `_order`; with several default levels the port
 * keeps the first, while Odoo's many2one assignment raises ValueError.
 */
export function computeSkillLevelId(
  skillId: bigint | null,
  levels: readonly SkillLevelRef[],
): bigint | null {
  if (skillId === null) {
    return null;
  }
  const defaultLevel = levels.find((level) => level.defaultLevel);
  return (defaultLevel ?? levels[0])?.id ?? null;
}

/**
 * `create` (:33-39) and `write` (:41-45): when a level becomes the default,
 * every other level of its skill type is cleared. Returns the ids to write
 * `default_level = False`; the caller calls it only when the changed level is
 * default. Creating several defaults in one call keeps the first one: the
 * clearing write updates the record cache, so a later level of the batch
 * already reads `default_level` as false when the loop reaches it.
 */
export function getDefaultLevelClearIds(
  levelId: bigint,
  skillTypeLevels: readonly { readonly id: bigint }[],
): bigint[] {
  return skillTypeLevels.filter((level) => level.id !== levelId).map((level) => level.id);
}
