import type { PrismaService } from '@odoo/pkg-db';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

function decimalToNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'object' && value !== null && 'toNumber' in value) {
    const decimal = value as { toNumber: () => number };
    return decimal.toNumber();
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/**
 * resource.calendar (resource_calendar.py), served from the ResourceCalendar table.
 * Minimal read surface: identity, company, hours/rate summary, and schedule links.
 */
export const resourceCalendarModel: ModelDescriptor = {
  model: 'resource.calendar',
  order: 'name, id',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    active: { type: 'boolean', string: 'Active' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    calendar_type: {
      type: 'selection',
      string: 'Calendar Type',
      selection: [
        ['fixed', 'Fixed'],
        ['variable', 'Variable'],
        ['undefined', 'Undefined'],
      ],
    },
    hours_per_day: { type: 'float', string: 'Average Hour per Day' },
    hours_per_week: { type: 'float', string: 'Hours per Week' },
    days_per_week: { type: 'float', string: 'Days per Week' },
    full_time_required_hours: { type: 'float', string: 'Full Time Equivalent' },
    work_time_rate: { type: 'float', string: 'Work Time Rate' },
    reference_calendar_id: {
      type: 'many2one',
      string: 'Reference Calendar',
      relation: 'resource.calendar',
    },
    attendance_ids: {
      type: 'one2many',
      string: 'Working Time',
      relation: 'resource.calendar.attendance',
    },
    leave_ids: {
      type: 'one2many',
      string: 'Time Off',
      relation: 'resource.calendar.leaves',
    },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.resourceCalendar.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        active: true,
        calendarType: true,
        hoursPerDay: true,
        hoursPerWeek: true,
        daysPerWeek: true,
        fullTimeRequiredHours: true,
        workTimeRate: true,
        company: { select: { id: true, name: true } },
        referenceCalendar: { select: { id: true, name: true } },
        resourceCalendarAttendances: { select: { id: true }, orderBy: { id: 'asc' } },
        resourceCalendarLeaveses: { select: { id: true }, orderBy: { id: 'asc' } },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    return new Map(
      rows.map((row) => {
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name,
          display_name: row.name,
          active: row.active ?? true,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          calendar_type: row.calendarType,
          hours_per_day: decimalToNumber(row.hoursPerDay),
          hours_per_week: decimalToNumber(row.hoursPerWeek),
          days_per_week: decimalToNumber(row.daysPerWeek),
          full_time_required_hours: row.fullTimeRequiredHours ?? 0,
          work_time_rate: row.workTimeRate ?? 0,
          reference_calendar_id: row.referenceCalendar
            ? [Number(row.referenceCalendar.id), row.referenceCalendar.name]
            : false,
          attendance_ids: row.resourceCalendarAttendances.map((attendance) =>
            Number(attendance.id),
          ),
          leave_ids: row.resourceCalendarLeaveses.map((leave) => Number(leave.id)),
        };
        return [row.id, record] as const;
      }),
    );
  },
};
