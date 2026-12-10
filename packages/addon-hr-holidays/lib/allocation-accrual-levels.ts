// Pure ports of Odoo 20 hr.leave.allocation accrual level selection.
// The accrual cron loop (_process_accrual_plans) and its writes stay in the
// caller.
// Source: odoo-old/addons/hr_holidays/models/hr_leave_allocation.py
//   _get_current_accrual_plan_levels           :531-564
//   _get_current_accrual_plan_level_idx        :566-574
//   _get_current_accrual_plan_level_idx_for_accrual :576-593
//   _get_lvls_boundaries                      :782-801
//   _get_next_lvl_start                       :803-812

import { addCalendarDays, type CalendarDate } from './date-utils';
import { getNextDate, getStartDate } from './accrual-level-dates';
import type { AccrualLevelValues } from './accrual-level-types';

export interface LevelAtDate {
  readonly level: AccrualLevelValues;
  readonly index: number;
}

export interface AccrualLevelsAtDate {
  readonly currentLevel: LevelAtDate;
  readonly previousLevel?: LevelAtDate;
}

export interface AccrualLevelsForAccrual extends AccrualLevelsAtDate {
  readonly accrualLevel: LevelAtDate;
}

export type TransitionMode = 'immediately' | 'end_of_accrual';

/**
 * _get_lvls_boundaries: the start date of each level for this allocation.
 * A level starts start_count start_type after date_from; with the transition
 * mode 'end_of_accrual', the levels after the first start on their first
 * accrual date on or after that date.
 */
export function computeLvlsBoundaries(values: {
  readonly dateFrom: CalendarDate;
  readonly transitionMode: TransitionMode;
  readonly levels: readonly AccrualLevelValues[];
}): CalendarDate[] {
  if (values.levels.length === 0) return [];
  if (values.transitionMode === 'immediately') {
    return values.levels.map((level) => getStartDate(level, values.dateFrom));
  }
  const boundaries = [getStartDate(values.levels[0], values.dateFrom)];
  for (const level of values.levels.slice(1)) {
    const expectedLevelStart = getStartDate(level, values.dateFrom);
    boundaries.push(getNextDate(level, addCalendarDays(expectedLevelStart, -1)));
  }
  return boundaries;
}

/** _get_next_lvl_start: the start of the following level, null for the last one. */
export function getNextLvlStart(values: {
  readonly levelIdx: number;
  readonly boundaries: readonly CalendarDate[];
}): CalendarDate | null {
  if (values.levelIdx >= values.boundaries.length - 1) return null;
  return values.boundaries[values.levelIdx + 1] ?? null;
}

/**
 * _get_current_accrual_plan_levels: the level in effect on target_date, both
 * levels on a transition. null before the first level, after date_to, or
 * without levels.
 */
export function getCurrentAccrualPlanLevels(values: {
  readonly targetDate: CalendarDate;
  readonly dateTo?: CalendarDate | null;
  readonly levels: readonly AccrualLevelValues[];
  readonly boundaries: readonly CalendarDate[];
}): AccrualLevelsAtDate | null {
  if (values.levels.length === 0 || values.boundaries.length === 0) return null;
  if (values.dateTo && values.targetDate > values.dateTo) return null;
  if (values.targetDate < values.boundaries[0]) return null;

  let currentIdx = 0;
  let currentStart = values.boundaries[0];
  for (let index = 0; index < values.boundaries.length; index += 1) {
    if (values.targetDate >= values.boundaries[index]) {
      currentIdx = index;
      currentStart = values.boundaries[index];
    }
  }
  const currentLevel = { level: values.levels[currentIdx], index: currentIdx };
  if (currentIdx > 0 && values.targetDate === currentStart) {
    return {
      previousLevel: { level: values.levels[currentIdx - 1], index: currentIdx - 1 },
      currentLevel,
    };
  }
  return { currentLevel };
}

/** _get_current_accrual_plan_level_idx: the level in effect, the starting one on a transition. */
export function getCurrentAccrualPlanLevelIdx(values: {
  readonly targetDate: CalendarDate;
  readonly dateTo?: CalendarDate | null;
  readonly levels: readonly AccrualLevelValues[];
  readonly boundaries: readonly CalendarDate[];
}): LevelAtDate | null {
  return getCurrentAccrualPlanLevels(values)?.currentLevel ?? null;
}

/**
 * _get_current_accrual_plan_level_idx_for_accrual: the level in effect and the
 * level accruing. They differ on a transition when the plan accrues at the end
 * of the period: the period that ends is accrued with the previous level.
 */
export function getCurrentAccrualPlanLevelIdxForAccrual(values: {
  readonly targetDate: CalendarDate;
  readonly dateTo?: CalendarDate | null;
  readonly levels: readonly AccrualLevelValues[];
  readonly boundaries: readonly CalendarDate[];
  readonly accruedGainTime: 'start' | 'end';
}): AccrualLevelsForAccrual | null {
  const levelsAtDate = getCurrentAccrualPlanLevels(values);
  if (!levelsAtDate) return null;
  const accrualLevel =
    values.accruedGainTime === 'end' && levelsAtDate.previousLevel
      ? levelsAtDate.previousLevel
      : levelsAtDate.currentLevel;
  return { ...levelsAtDate, accrualLevel };
}
