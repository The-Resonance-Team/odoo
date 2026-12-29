import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const calendarRow = (overrides: Record<string, unknown> = {}) => ({
  id: 1n,
  name: 'Standard 40 hours/week',
  active: true,
  calendarType: 'fixed',
  hoursPerDay: { toNumber: () => 8 },
  hoursPerWeek: { toNumber: () => 40 },
  daysPerWeek: { toNumber: () => 5 },
  fullTimeRequiredHours: 40,
  workTimeRate: 100,
  company: { id: 2n, name: 'Acme' },
  referenceCalendar: null,
  resourceCalendarAttendances: [{ id: 10n }, { id: 11n }],
  resourceCalendarLeaveses: [{ id: 20n }],
  ...overrides,
});

// Odoo 20: resource.calendar reads through the generic model surface.
describe('resource.calendar adapter', () => {
  test('read projects the requested fields with Odoo names', async () => {
    const prisma = prismaWith({ resourceCalendar: { findMany: async () => [calendarRow()] } });
    expect(
      await callModel(prisma, {
        model: 'resource.calendar',
        method: 'read',
        args: [[1], ['name', 'display_name', 'company_id', 'hours_per_week', 'calendar_type']],
      }),
    ).toEqual([
      {
        id: 1,
        name: 'Standard 40 hours/week',
        display_name: 'Standard 40 hours/week',
        company_id: [2, 'Acme'],
        hours_per_week: 40,
        calendar_type: 'fixed',
      },
    ]);
  });

  test('read maps relations, numeric fields, and one2many ids', async () => {
    const prisma = prismaWith({
      resourceCalendar: {
        findMany: async () => [
          calendarRow({
            id: 3n,
            name: 'Part time',
            hoursPerDay: 4,
            hoursPerWeek: 20,
            daysPerWeek: 5,
            fullTimeRequiredHours: 40,
            workTimeRate: 50,
            company: null,
            referenceCalendar: { id: 1n, name: 'Standard 40 hours/week' },
            resourceCalendarAttendances: [],
            resourceCalendarLeaveses: [],
            active: false,
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'resource.calendar',
      method: 'read',
      args: [
        [3],
        [
          'active',
          'company_id',
          'reference_calendar_id',
          'hours_per_day',
          'days_per_week',
          'work_time_rate',
          'attendance_ids',
          'leave_ids',
        ],
      ],
    })) as Record<string, unknown>[];
    expect(records[0]).toEqual({
      id: 3,
      active: false,
      company_id: false,
      reference_calendar_id: [1, 'Standard 40 hours/week'],
      hours_per_day: 4,
      days_per_week: 5,
      work_time_rate: 50,
      attendance_ids: [],
      leave_ids: [],
    });
  });

  test('search_read filters the domain and projects fields', async () => {
    const prisma = prismaWith({
      resourceCalendar: {
        findMany: async () => [
          calendarRow({ id: 1n, name: 'Standard 40 hours/week' }),
          calendarRow({ id: 2n, name: 'Night shift', calendarType: 'variable' }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'resource.calendar',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['name', '=', 'Night shift']], fields: ['name', 'calendar_type'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 2, name: 'Night shift', calendar_type: 'variable' }]);
  });

  test('name_search returns id/name pairs for the autocomplete', async () => {
    const prisma = prismaWith({
      resourceCalendar: {
        findMany: async () => [
          calendarRow({ id: 1n, name: 'Standard 40 hours/week' }),
          calendarRow({ id: 2n, name: 'Night shift' }),
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'resource.calendar',
        method: 'name_search',
        args: [],
        kwargs: { name: 'night' },
      }),
    ).toEqual([[2, 'Night shift']]);
  });
});
