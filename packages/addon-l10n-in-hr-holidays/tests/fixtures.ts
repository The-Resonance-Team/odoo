// Scenario helpers for the l10n_in_hr_holidays tests: a small in-memory
// stand-in for the ORM flow of the Odoo tests, so their expected values can be
// transcribed. Test-only; never exported by the package.

import { iterateCalendarDays, weekdayOf } from '@odoo/addon-resource';

import {
  applySandwichToDurations,
  type CalendarDate,
  getPublicHolidayDates,
  groupPublicHolidayDatesByCompany,
  isWorkingDay,
  planNeighborDurationUpdates,
  type PublicHolidayRecord,
  type SandwichCalendar,
  type SandwichDuration,
  type SandwichLeave,
} from '../index';

/** A Mon-Fri 8-17 style calendar: the working weekdays given, none else. */
export function weekdayCalendar(
  workingWeekdays: readonly number[] = [0, 1, 2, 3, 4],
): SandwichCalendar {
  const days = new Set(workingWeekdays);
  return { worksOnDate: (date: CalendarDate) => days.has(Number(weekdayOf(date))) };
}

export function sandwichLeave(overrides: Partial<SandwichLeave> = {}): SandwichLeave {
  return {
    id: 1n,
    employeeId: 10n,
    companyId: 1n,
    companyCountryCode: 'IN',
    requestDateFrom: '2025-01-20',
    requestDateTo: '2025-01-20',
    requestDateFromPeriod: null,
    requestDateToPeriod: null,
    requestUnit: 'day',
    numberOfDays: 1,
    numberOfHours: 8,
    defaultHours: 8,
    isSandwichLeave: true,
    sandwichPolicy: 'full',
    includePublicHolidaysInDuration: false,
    limitedToOptionalDays: false,
    state: 'draft',
    calendar: weekdayCalendar(),
    ...overrides,
  };
}

/** A public holiday covering one UTC day. */
export function publicHoliday(id: bigint, date: CalendarDate, companyId = 1n): PublicHolidayRecord {
  return {
    id,
    companyId,
    dateFrom: new Date(`${date}T00:00:00Z`),
    dateTo: new Date(`${date}T23:59:59Z`),
  };
}

/**
 * The ORM flow of the Odoo sandwich tests: creating a leave computes only that
 * leave; approving, refusing or deleting refreshes its neighbours; writing a
 * field recomputes that leave.
 */
export class SandwichScenario {
  leaves: SandwichLeave[] = [];
  holidays: PublicHolidayRecord[] = [];
  companyTimezones = new Map<bigint, string | null>();
  flags = new Map<bigint, boolean>();
  private sequence = 1n;

  addHoliday(date: CalendarDate, companyId = 1n): PublicHolidayRecord {
    const holiday = publicHoliday(this.sequence++, date, companyId);
    this.holidays.push(holiday);
    return holiday;
  }

  /** The stored flag; Odoo's field default is false. */
  flag(id: bigint): boolean {
    return this.flags.get(id) ?? false;
  }

  /** The current values of a leave (the stored records replace older objects). */
  get(id: bigint): SandwichLeave {
    return this.require(id);
  }

  create(values: Partial<SandwichLeave> = {}, base?: SandwichDuration): SandwichLeave {
    const leave = sandwichLeave({ id: this.sequence++, ...values });
    const entry = this.compute(leave, base);
    const created: SandwichLeave = {
      ...leave,
      numberOfDays: entry.duration.days,
      numberOfHours: entry.duration.hours,
    };
    this.leaves.push(created);
    if (entry.containsSandwichLeaves !== null) {
      this.flags.set(created.id, entry.containsSandwichLeaves);
    }
    return created;
  }

  /** A write that triggers the duration compute on this leave only. */
  recompute(id: bigint, base?: SandwichDuration): void {
    const leave = this.require(id);
    const entry = this.compute(leave, base);
    this.store(id, entry.duration, entry.containsSandwichLeaves);
  }

  /** Approve, refuse, cancel or delete: the neighbour refresh of the recordset. */
  refresh(id: bigint): void {
    const self = this.require(id);
    const baseDurations = new Map<bigint, SandwichDuration>(
      this.leaves.map((leave) => [leave.id, this.baseDuration(leave)]),
    );
    const writes = planNeighborDurationUpdates({
      leaves: [self],
      excludedIds: [id],
      siblingLeaves: this.siblingsFor(self),
      publicHolidays: this.holidays,
      baseDurations,
      companyTimezones: this.companyTimezones,
    });
    for (const write of writes) {
      if (write.duration) {
        this.store(write.leaveId, write.duration, write.containsSandwichLeaves);
      } else {
        this.flags.set(write.leaveId, write.containsSandwichLeaves);
      }
    }
  }

  setState(id: bigint, state: string): void {
    this.update(id, { state });
    this.refresh(id);
  }

  unlink(id: bigint): void {
    this.refresh(id);
    this.leaves = this.leaves.filter((leave) => leave.id !== id);
    this.flags.delete(id);
  }

  update(id: bigint, values: Partial<SandwichLeave>): void {
    const index = this.leaves.findIndex((leave) => leave.id === id);
    if (index < 0) throw new Error(`unknown leave ${id}`);
    this.leaves[index] = { ...this.leaves[index], ...values };
  }

  private require(id: bigint): SandwichLeave {
    const leave = this.leaves.find((candidate) => candidate.id === id);
    if (!leave) throw new Error(`unknown leave ${id}`);
    return leave;
  }

  private store(id: bigint, duration: SandwichDuration, flag: boolean | null): void {
    this.update(id, { numberOfDays: duration.days, numberOfHours: duration.hours });
    if (flag !== null) this.flags.set(id, flag);
  }

  /** The _read_group siblings: same employee, active state, sandwich type, not self. */
  private siblingsFor(self: SandwichLeave): SandwichLeave[] {
    if (self.employeeId === null) return [];
    return this.leaves.filter(
      (leave) =>
        leave.id !== self.id &&
        leave.employeeId === self.employeeId &&
        leave.state !== 'cancel' &&
        leave.state !== 'refuse' &&
        leave.isSandwichLeave,
    );
  }

  private publicHolidayDates(leave: SandwichLeave): ReadonlySet<CalendarDate> {
    return getPublicHolidayDates(
      leave,
      groupPublicHolidayDatesByCompany({
        publicHolidays: this.holidays,
        companyTimezones: this.companyTimezones,
      }),
    );
  }

  private baseDuration(leave: SandwichLeave): SandwichDuration {
    const from = leave.requestDateFrom;
    const to = leave.requestDateTo;
    if (from === null || to === null) return { days: 0, hours: 0 };
    const holidayDates = this.publicHolidayDates(leave);
    let days = 0;
    for (const day of iterateCalendarDays(from, to)) {
      if (isWorkingDay(day, holidayDates, leave.calendar)) days += 1;
    }
    return { days, hours: days * 8 };
  }

  private compute(leave: SandwichLeave, base?: SandwichDuration) {
    const result = applySandwichToDurations({
      leaves: [leave],
      excludedIds: [leave.id],
      siblingLeaves: this.siblingsFor(leave),
      publicHolidays: this.holidays,
      companyTimezones: this.companyTimezones,
      baseDurations: new Map([[leave.id, base ?? this.baseDuration(leave)]]),
      hasHrHolidaysUserRight: true,
    });
    const entry = result.get(leave.id);
    if (!entry) throw new Error(`no duration for leave ${leave.id}`);
    return entry;
  }
}
