// Pure ports of Odoo 20 hr.leave.accrual.level checks and computes.
// Recordsets, ORM context, mail and SQL stay in the caller: these functions
// only decide a value or return the message Odoo would raise.
// Source: odoo-old/addons/hr_holidays/models/hr_leave_accrual_plan_level.py
//   _check_dates                         :176-184
//   _check_maximum_leaves                :187-190
//   _compute_sequence                    :193-201
//   _compute_can_modify_value_type       :204-206
//   _inverse_added_value_type            :208-211
//   _compute_added_value_type            :214-219
//   _set_day                             :221-224
//   _compute_first_month_day             :227-228
//   _compute_second_month_day            :231-232
//   _compute_yearly_day                  :235-236
//   _compute_maximum_leave               :239-242
//   _compute_action_with_unused_accruals :245-248
//   _compute_carryover_options           :251-254
//   _compute_accrual_validity            :257-260
//   _compute_milestone_date              :263-266
//   _inverse_milestone_date              :268-271
//   _compute_yearly_gain                 :274-297

import { daysInMonth } from './date-utils';
import type {
  AccrualLevelCheckValues,
  AccrualLevelValues,
  AddedValueType,
  CarryoverOptions,
  MilestoneDate,
  UnusedAccrualAction,
  YearlyGainValues,
} from './accrual-level-types';

// ---------------------------------------------------------------------------
// Checks (hr_leave_accrual_plan_level.py:176-190)
// ---------------------------------------------------------------------------

/**
 * _check_dates: weekly needs a weekday, bimonthly needs first_day below
 * second_day. Odoo raises the last error of the recordset; one level is
 * checked at a time here.
 */
export function checkLevelDates(level: AccrualLevelCheckValues): string | null {
  if (level.frequency === 'weekly' && !level.weekDay) {
    return 'Weekday must be selected to use the frequency weekly';
  }
  if (level.frequency === 'bimonthly' && Number(level.firstDay) >= Number(level.secondDay)) {
    return 'The first day must be lower than the second day.';
  }
  return null;
}

/** _check_maximum_leaves: a balance cap needs a positive maximum. */
export function checkMaximumLeaves(
  level: Pick<AccrualLevelValues, 'capAccruedTime' | 'maximumLeave'>,
): string | null {
  if (level.capAccruedTime && level.maximumLeave <= 0) {
    return 'You cannot have a balance cap on accrued time set to 0.';
  }
  return null;
}

// ---------------------------------------------------------------------------
// Computes and inverses (hr_leave_accrual_plan_level.py:193-297)
// ---------------------------------------------------------------------------

/** _compute_sequence: a start delay in days; months and years are approximations. */
export function computeSequence(
  level: Pick<AccrualLevelValues, 'startCount' | 'startType'>,
): number {
  const multipliers = { day: 1, month: 30, year: 365 } as const;
  return level.startCount * multipliers[level.startType];
}

/** _compute_can_modify_value_type: only the first level of a plan can. */
export function computeCanModifyValueType(values: {
  readonly levelId?: bigint;
  readonly planLevelIds: readonly { readonly id?: bigint }[];
}): boolean {
  return values.planLevelIds.length > 0 && values.planLevelIds[0]?.id === values.levelId;
}

/** _inverse_added_value_type: the first level writes its type back on the plan. */
export function inverseAddedValueType(values: {
  readonly levelId?: bigint;
  readonly planLevelIds: readonly { readonly id?: bigint }[];
  readonly addedValueType: AddedValueType;
}): AddedValueType | null {
  if (computeCanModifyValueType(values)) {
    return values.addedValueType;
  }
  return null;
}

/** _compute_added_value_type: later levels follow the first one, else the default. */
export function computeAddedValueType(values: {
  readonly levelId?: bigint;
  readonly planLevelIds: readonly ({ readonly id?: bigint } & {
    readonly addedValueType?: AddedValueType;
  })[];
  readonly addedValueType?: AddedValueType | null;
}): AddedValueType {
  const first = values.planLevelIds[0];
  if (values.planLevelIds.length > 0 && first?.id !== values.levelId) {
    return first?.addedValueType ?? 'day';
  }
  return values.addedValueType || 'day';
}

/**
 * _set_day: clamp a day selection to the month length. 2020 is a leap year,
 * so February has 29 days, as in Odoo's monthrange(2020, month).
 */
export function setDay(values: { readonly day: string; readonly month: string }): string {
  return String(Math.min(daysInMonth(2020, Number(values.month)), Number(values.day)));
}

/** _compute_first_month_day. */
export function computeFirstMonthDay(
  level: Pick<AccrualLevelValues, 'firstMonthDay' | 'firstMonth'>,
): string {
  return setDay({ day: level.firstMonthDay, month: level.firstMonth });
}

/** _compute_second_month_day. */
export function computeSecondMonthDay(
  level: Pick<AccrualLevelValues, 'secondMonthDay' | 'secondMonth'>,
): string {
  return setDay({ day: level.secondMonthDay, month: level.secondMonth });
}

/** _compute_yearly_day. */
export function computeYearlyDay(
  level: Pick<AccrualLevelValues, 'yearlyDay' | 'yearlyMonth'>,
): string {
  return setDay({ day: level.yearlyDay, month: level.yearlyMonth });
}

/** _compute_maximum_leave: without a cap the maximum is reset to 0. */
export function computeMaximumLeave(
  level: Pick<AccrualLevelValues, 'capAccruedTime' | 'maximumLeave'>,
): number {
  return level.capAccruedTime ? level.maximumLeave : 0;
}

/** _compute_action_with_unused_accruals: no carry-over means the time is lost. */
export function computeActionWithUnusedAccruals(values: {
  readonly canBeCarryover: boolean;
  readonly actionWithUnusedAccruals: UnusedAccrualAction;
}): UnusedAccrualAction {
  return values.canBeCarryover ? values.actionWithUnusedAccruals : 'lost';
}

/** _compute_carryover_options: lost time cannot be limited. */
export function computeCarryoverOptions(values: {
  readonly actionWithUnusedAccruals: UnusedAccrualAction;
  readonly carryoverOptions: CarryoverOptions;
}): CarryoverOptions {
  return values.actionWithUnusedAccruals === 'lost' ? 'unlimited' : values.carryoverOptions;
}

/** _compute_accrual_validity: lost time has no validity period. */
export function computeAccrualValidity(values: {
  readonly actionWithUnusedAccruals: UnusedAccrualAction;
  readonly accrualValidity: boolean;
}): boolean {
  return values.actionWithUnusedAccruals === 'lost' ? false : values.accrualValidity;
}

/** _compute_milestone_date: a zero start count means the level starts at creation. */
export function computeMilestoneDate(
  level: Pick<AccrualLevelValues, 'startCount' | 'milestoneDate'>,
): MilestoneDate {
  return level.startCount === 0 ? 'creation' : level.milestoneDate;
}

/** _inverse_milestone_date: creation resets the start count. */
export function inverseMilestoneDate(
  level: Pick<AccrualLevelValues, 'milestoneDate' | 'startCount'>,
): number {
  return level.milestoneDate === 'creation' ? 0 : level.startCount;
}

/**
 * _compute_yearly_gain: the gain of a year for each frequency. Daily gains use
 * the worked days of the week when the plan is based on worked time, else 365.
 */
export function computeYearlyGain(values: YearlyGainValues): number {
  switch (values.frequency) {
    case 'hourly':
      return values.addedValue * 52 * values.hoursPerWeek;
    case 'daily':
      return values.isBasedOnWorkedTime
        ? values.addedValue * 52 * values.daysPerWeek
        : values.addedValue * 365;
    case 'weekly':
      return values.addedValue * 52;
    case 'monthly':
      return values.addedValue * 12;
    case 'bimonthly':
      return values.addedValue * 24;
    case 'yearly':
      return values.addedValue;
    case 'biyearly':
      return values.addedValue * 2;
    default:
      return 0;
  }
}
