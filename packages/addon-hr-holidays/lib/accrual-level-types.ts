// Plain hr.leave.accrual.level values shared by the pure ports.
// A record is reduced to the fields the pure functions read: no ORM, context
// or translation.
// Source: odoo-old/addons/hr_holidays/models/hr_leave_accrual_plan_level.py

export type AccrualFrequency =
  | 'hourly'
  | 'daily'
  | 'weekly'
  | 'bimonthly'
  | 'monthly'
  | 'biyearly'
  | 'yearly';

export type AddedValueType = 'day' | 'hour';
export type StartType = 'day' | 'month' | 'year';
export type MilestoneDate = 'creation' | 'after';
export type UnusedAccrualAction = 'lost' | 'all';
export type CarryoverOptions = 'unlimited' | 'limited';
export type AccrualValidityType = 'day' | 'month';

/** A plain hr.leave.accrual.level record: only the fields the pure parts read. */
export interface AccrualLevelValues {
  readonly id?: bigint;
  readonly sequence: number;
  readonly startCount: number;
  readonly startType: StartType;
  readonly milestoneDate: MilestoneDate;
  readonly addedValue: number;
  readonly addedValueType: AddedValueType;
  readonly frequency: AccrualFrequency;
  readonly weekDay: string;
  readonly firstDay: string;
  readonly secondDay: string;
  readonly firstMonth: string;
  readonly firstMonthDay: string;
  readonly secondMonth: string;
  readonly secondMonthDay: string;
  readonly yearlyMonth: string;
  readonly yearlyDay: string;
  readonly capAccruedTime: boolean;
  readonly maximumLeave: number;
  readonly capAccruedTimeYearly: boolean;
  readonly maximumLeaveYearly: number;
  readonly actionWithUnusedAccruals: UnusedAccrualAction;
  readonly carryoverOptions: CarryoverOptions;
  readonly maxCarriedoverDuration: number;
  readonly accrualValidity: boolean;
  readonly accrualValidityCount: number;
  readonly accrualValidityType: AccrualValidityType;
}

export type AccrualLevelDateValues = Pick<
  AccrualLevelValues,
  | 'frequency'
  | 'weekDay'
  | 'firstDay'
  | 'secondDay'
  | 'firstMonth'
  | 'firstMonthDay'
  | 'secondMonth'
  | 'secondMonthDay'
  | 'yearlyMonth'
  | 'yearlyDay'
>;

/** The fields the level checks read. */
export type AccrualLevelCheckValues = Pick<
  AccrualLevelValues,
  'frequency' | 'weekDay' | 'firstDay' | 'secondDay' | 'capAccruedTime' | 'maximumLeave'
>;

/** The values of _compute_yearly_gain. */
export interface YearlyGainValues {
  readonly frequency: AccrualFrequency;
  readonly addedValue: number;
  readonly isBasedOnWorkedTime: boolean;
  /** Company calendar hours per week. */
  readonly hoursPerWeek: number;
  /** Company calendar days per week. */
  readonly daysPerWeek: number;
}
