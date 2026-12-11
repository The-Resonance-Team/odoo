// Pure port of _get_work_entries_values, the date/datetime wrapper of the
// hr.version work entry generation.
// Source: odoo-old/addons/hr_work_entry/models/hr_version.py:505-532
// (pinned 67611077d3ee).

import type { CalendarDate } from '@odoo/addon-resource';
import { addCalendarDays } from '@odoo/addon-resource';
import type { VersionRef, WorkEntryVal } from './types';
import { localStartOfDay } from './local-datetime';
import type { VersionGenerationInput } from './version-generation';
import { getVersionWorkEntriesValues } from './version-generation';

export interface WorkEntriesValuesInput extends Omit<
  VersionGenerationInput,
  'dateStart' | 'dateStop'
> {
  readonly dateStart: Date | CalendarDate;
  readonly dateStop: Date | CalendarDate;
}

export function getWorkEntriesValues(input: WorkEntriesValuesInput): WorkEntryVal[] {
  const { dateStart, dateStop } = input;
  if (dateStart instanceof Date) {
    return getVersionWorkEntriesValues({
      ...input,
      dateStart,
      dateStop: dateStop as Date,
    });
  }
  const stopDay = dateStop as CalendarDate;
  const versionsByTz = new Map<string, VersionRef[]>();
  for (const version of input.versions) {
    const versions = versionsByTz.get(version.tz) ?? [];
    versions.push(version);
    versionsByTz.set(version.tz, versions);
  }
  const result: WorkEntryVal[] = [];
  for (const [versionTz, versions] of versionsByTz) {
    const tz = versionTz || 'UTC';
    result.push(
      ...getVersionWorkEntriesValues({
        ...input,
        versions,
        dateStart: localStartOfDay(dateStart, tz),
        dateStop: localStartOfDay(addCalendarDays(stopDay, 1), tz),
      }),
    );
  }
  return result;
}
