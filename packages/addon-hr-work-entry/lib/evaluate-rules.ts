// _evaluate_rules: run the rules in sequence over the source pipeline.
// Source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:1101-1274
// (pinned 67611077d3ee).

import { Intervals } from '@odoo/addon-resource';

import { addDays, endOfDay, startOfDay } from './datetime';
import { buildRuleDayIntervals } from './day-intervals';
import { evaluatePeriod } from './evaluate-period';
import { dummyIntervals, splitByWindow } from './interval-ops';
import { rulePeriodKey } from './periods';
import {
  emptyWorkIntervals,
  type EmployeeRef,
  type EvaluateRulesSource,
  type PipelineInterval,
  type SourceRuleInterval,
  type TimeRule,
  type WorkEntryTypeRef,
  type WorkIntervalsByCalendar,
  type WorkIntervalsByType,
} from './rule-types';

export interface EvaluateRulesInput {
  readonly rules: readonly TimeRule[];
  readonly sources: readonly EvaluateRulesSource[];
  readonly employees: readonly EmployeeRef[];
  /** Evaluated period start, naive local (only the date is used). */
  readonly start: Date;
  /** Evaluated period end, naive local (only the date is used). */
  readonly end: Date;
  readonly workIntervalsByCalendar: WorkIntervalsByCalendar;
  readonly getScheduleCalendar: (rule: TimeRule) => number | null;
  /** _get_applicable_employees, already applied to each rule. */
  readonly getApplicableEmployeeIds: (
    rule: TimeRule,
    employees: readonly EmployeeRef[],
  ) => readonly number[];
  /** The work entry types, for include_public_holidays_in_duration. */
  readonly workEntryTypes?: ReadonlyMap<number, WorkEntryTypeRef>;
  /**
   * `schedule.calendar_id._is_duration_based()`. The ORM reads the first
   * attendance's calendar; the caller supplies it per employee and calendar.
   */
  readonly isScheduleDurationBased?: (employeeId: number, calendarId: number | false) => boolean;
}

export interface EvaluateRulesResult {
  readonly excess: Map<number, Map<number, PipelineInterval[]>>;
  readonly deficit: Map<number, Map<number, SourceRuleInterval[]>>;
  readonly activeIv: Map<number, Map<number, Intervals<Date, null>>>;
}

function emptyIntervals(): Intervals<Date, null> {
  return new Intervals<Date, null>();
}

function pushMap<K1, K2, V>(map: Map<K1, Map<K2, V[]>>, key1: K1, key2: K2, value: V): void {
  const inner = map.get(key1) ?? new Map<K2, V[]>();
  map.set(key1, inner);
  const items = inner.get(key2);
  if (items) items.push(value);
  else inner.set(key2, [value]);
}

function stackAcc(acc: readonly TimeRule[], rule: TimeRule): TimeRule[] {
  return acc.some((item) => item.id === rule.id) ? [...acc] : [...acc, rule];
}

/**
 * _evaluate_rules (:1101-1274): each applicable rule takes the intervals of
 * its condition types inside its timing window, evaluates each period and
 * reclassifies the excess so later rules see the earlier output.
 */
export function evaluateRules(input: EvaluateRulesInput): EvaluateRulesResult {
  const excess = new Map<number, Map<number, PipelineInterval[]>>();
  const deficit = new Map<number, Map<number, SourceRuleInterval[]>>();
  const activeIv = new Map<number, Map<number, Intervals<Date, null>>>();
  if (input.sources.length === 0) return { excess, deficit, activeIv };

  const sourceEmployeeIds = new Set(input.sources.map((source) => source.employeeId));
  const employees = input.employees.filter((employee) => sourceEmployeeIds.has(employee.id));
  const applicableRules = input.rules.filter(
    (rule) => input.getApplicableEmployeeIds(rule, employees).length > 0,
  );
  if (applicableRules.length === 0) return { excess, deficit, activeIv };

  const baseWork: WorkIntervalsByType =
    input.workIntervalsByCalendar.get(false) ??
    input.workIntervalsByCalendar.values().next().value ??
    emptyWorkIntervals();
  const baseScheduleNoPublicLeave = new Map<number, Intervals<Date, null>>();
  for (const employee of employees) {
    const schedule = baseWork.schedule.get(employee.id) ?? emptyIntervals();
    const publicLeave = baseWork.publicLeave.get(employee.id) ?? emptyIntervals();
    baseScheduleNoPublicLeave.set(employee.id, schedule.difference(publicLeave));
  }

  const periodSources = new Map(
    input.sources.map((source) => [
      source.id,
      {
        id: source.id,
        breakHours: source.breakHours ?? 0,
        spanStart: source.spanStart,
        spanEnd: source.spanEnd,
      },
    ]),
  );

  const pipelineByEmployee = new Map<number, PipelineInterval[]>();
  for (const source of [...input.sources].sort(
    (left, right) => left.spanStart.getTime() - right.spanStart.getTime(),
  )) {
    const workEntryType =
      source.workEntryTypeId == null
        ? undefined
        : input.workEntryTypes?.get(source.workEntryTypeId);
    const includePublicHolidays = workEntryType?.includePublicHolidaysInDuration ?? false;
    const employeeSchedule =
      (includePublicHolidays ? baseWork.schedule : baseScheduleNoPublicLeave).get(
        source.employeeId,
      ) ?? emptyIntervals();
    const segments = source.getPipelineIntervalsLocal(employeeSchedule);
    const pipeline = pipelineByEmployee.get(source.employeeId) ?? [];
    for (const [segmentStart, segmentStop] of segments) {
      const active = activeIv.get(source.employeeId) ?? new Map<number, Intervals<Date, null>>();
      activeIv.set(source.employeeId, active);
      active.set(
        source.id,
        (active.get(source.id) ?? emptyIntervals()).union(
          dummyIntervals([[segmentStart, segmentStop]]),
        ),
      );
      pipeline.push({
        start: segmentStart,
        end: segmentStop,
        wet: source.workEntryTypeId,
        sourceId: source.id,
        rule: null,
        acc: [],
        pp: new Set<number>(),
      });
    }
    pipelineByEmployee.set(source.employeeId, pipeline);
  }

  for (const rule of applicableRules) {
    const calendarKey = input.getScheduleCalendar(rule) ?? false;
    const workIntervals = input.workIntervalsByCalendar.get(calendarKey) ?? emptyWorkIntervals();
    const ruleWindowByEmployee = buildRuleDayIntervals({
      rule,
      minDate: input.start,
      maxDate: input.end,
      employees: employees.map((employee) => employee.id),
      workIntervalsByType: workIntervals,
    });
    const conditionWorkEntryTypeIds = new Set(rule.conditionWorkEntryTypeIds);
    const usesSchedule = Boolean(rule.calendarSource || rule.expectedHours);

    for (const employeeId of input.getApplicableEmployeeIds(rule, employees)) {
      const employeePipeline = pipelineByEmployee.get(employeeId) ?? [];
      const ruleWindow = ruleWindowByEmployee.get(employeeId) ?? emptyIntervals();
      const matching: PipelineInterval[] = [];
      const nonMatching: PipelineInterval[] = [];
      for (const interval of employeePipeline) {
        if (interval.wet != null && conditionWorkEntryTypeIds.has(interval.wet)) {
          matching.push(interval);
        } else {
          nonMatching.push(interval);
        }
      }
      if (matching.length === 0) continue;
      const { inside, outside } = splitByWindow(matching, ruleWindow);
      if (inside.length === 0) continue;

      if (rule.workEntryTypeId == null && !usesSchedule) {
        // Premium-pay/allocation-only rule: tag the matching intervals.
        pipelineByEmployee.set(employeeId, [
          ...nonMatching,
          ...outside,
          ...inside.map((interval) => ({
            ...interval,
            rule,
            acc: interval.rule == null ? [...interval.acc] : stackAcc(interval.acc, interval.rule),
          })),
        ]);
        continue;
      }

      const schedule = (workIntervals.schedule.get(employeeId) ?? emptyIntervals())
        .difference(workIntervals.leave.get(employeeId) ?? emptyIntervals())
        .difference(workIntervals.publicLeave.get(employeeId) ?? emptyIntervals());
      const fullyFlexible = workIntervals.fullyFlexible.get(employeeId) ?? emptyIntervals();
      const period = rule.quantityPeriod ?? 'day';
      const byPeriod = new Map<
        number,
        { date: Date; items: { start: Date; end: Date; sourceId: number }[] }
      >();
      for (const interval of inside) {
        const key = rulePeriodKey(interval.start, period, rule.weekStart);
        const group = byPeriod.get(key.getTime());
        const item = { start: interval.start, end: interval.end, sourceId: interval.sourceId };
        if (group) group.items.push(item);
        else byPeriod.set(key.getTime(), { date: key, items: [item] });
      }

      const allExcess = new Map<number, SourceRuleInterval[]>();
      for (const [, group] of [...byPeriod].sort((left, right) => left[0] - right[0])) {
        const periodDate = group.date;
        const periodStop = endOfDay(periodDate);
        const periodStart =
          period === 'week' ? addDays(startOfDay(periodDate), -6) : startOfDay(periodDate);
        const periodWindow = dummyIntervals([[periodStart, periodStop]]);
        if (
          rule.calendarSource === 'employee' &&
          periodWindow.difference(fullyFlexible).length === 0
        ) {
          continue;
        }
        const scheduleInWindow = schedule.intersection(ruleWindow).intersection(periodWindow);
        const result = evaluatePeriod({
          rule,
          start: periodStart,
          stop: periodStop,
          recordIntervals: group.items,
          schedule: scheduleInWindow,
          scheduleDurationBased: input.isScheduleDurationBased?.(employeeId, calendarKey) ?? false,
          sources: periodSources,
        });
        for (const [sourceId, items] of result.deficit) {
          const inner = deficit.get(employeeId) ?? new Map<number, SourceRuleInterval[]>();
          deficit.set(employeeId, inner);
          const existing = inner.get(sourceId);
          if (existing) existing.push(...items);
          else inner.set(sourceId, [...items]);
        }
        for (const [sourceId, items] of result.excess) {
          const existing = allExcess.get(sourceId);
          if (existing) existing.push(...items);
          else allExcess.set(sourceId, [...items]);
        }
      }
      if (allExcess.size === 0) continue;

      const newInside: PipelineInterval[] = [];
      for (const interval of inside) {
        const excessItems = allExcess.get(interval.sourceId);
        if (!excessItems) {
          newInside.push(interval);
          continue;
        }
        let cursor = interval.start;
        for (const excessItem of excessItems) {
          if (excessItem.start.getTime() >= interval.end.getTime()) break;
          const clipStart = new Date(Math.max(cursor.getTime(), excessItem.start.getTime()));
          const clipEnd = new Date(Math.min(interval.end.getTime(), excessItem.end.getTime()));
          if (cursor.getTime() < clipStart.getTime()) {
            newInside.push({ ...interval, start: cursor, end: clipStart });
          }
          if (clipStart.getTime() < clipEnd.getTime()) {
            newInside.push({
              ...interval,
              start: clipStart,
              end: clipEnd,
              wet: excessItem.rule.workEntryTypeId ?? interval.wet,
              rule: excessItem.rule,
              acc:
                interval.rule == null ? [...interval.acc] : stackAcc(interval.acc, interval.rule),
            });
          }
          cursor = new Date(Math.max(cursor.getTime(), clipEnd.getTime()));
        }
        if (cursor.getTime() < interval.end.getTime()) {
          newInside.push({ ...interval, start: cursor });
        }
      }
      pipelineByEmployee.set(employeeId, [...nonMatching, ...outside, ...newInside]);
    }
  }

  for (const [employeeId, pipeline] of pipelineByEmployee) {
    for (const interval of pipeline) {
      if (interval.rule != null && interval.end.getTime() > interval.start.getTime()) {
        pushMap(excess, employeeId, interval.sourceId, interval);
      }
    }
  }

  return { excess, deficit, activeIv };
}
