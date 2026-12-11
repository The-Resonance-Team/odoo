// Day or week period keys shared by _evaluate_rules and _apply_output.
// Source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:740-746 and
// :1210-1219 (pinned 67611077d3ee).

import { addDays, pythonWeekday, startOfDay } from './datetime';

function pythonModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

/**
 * The period key of a day: the day itself for daily rules, the last day of
 * the week (given `week_start`, 0 = Monday) for weekly rules.
 */
export function rulePeriodKey(day: Date, period: 'day' | 'week', weekStart?: string | null): Date {
  const base = startOfDay(day);
  if (period !== 'week') {
    return base;
  }
  const weekStartInteger = Number.parseInt(weekStart ?? '0', 10) || 0;
  const endWeekday = pythonModulo(weekStartInteger - 1, 7);
  const daysToEnd = pythonModulo(endWeekday - pythonWeekday(base), 7);
  return addDays(base, daysToEnd);
}
