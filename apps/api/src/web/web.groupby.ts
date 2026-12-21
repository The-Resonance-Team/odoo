import { BadRequestException } from '@nestjs/common';

import type { FieldMetadata, FieldMap } from './web.fields';
import type { OrmRecord } from './web.types';

/** One groupby entry: 'field' or 'field:granularity'. */
export interface GroupbySpec {
  readonly spec: string;
  readonly field: string;
  readonly granularity?: string;
}

/** One aggregate entry: 'field:agg' ('__count' has no field). */
export interface AggregateSpec {
  readonly spec: string;
  readonly field: string;
  readonly fn: string;
}

/** A group before formatting: one raw key per groupby level and its records. */
export interface GroupRow {
  readonly values: unknown[];
  readonly records: OrmRecord[];
}

/** odoo/orm/models.py READ_GROUP_TIME_GRANULARITY keys. */
const TIME_GRANULARITIES = ['hour', 'day', 'week', 'month', 'quarter', 'year'];

/** odoo/orm/models.py READ_GROUP_NUMBER_GRANULARITY keys. */
const NUMBER_GRANULARITIES = [
  'year_number',
  'quarter_number',
  'month_number',
  'iso_week_number',
  'day_of_year',
  'day_of_month',
  'day_of_week',
  'hour_number',
  'minute_number',
  'second_number',
];

/** odoo/orm/models.py READ_GROUP_AGGREGATE keys plus the recordset alias. */
const AGGREGATES = new Set([
  'sum',
  'avg',
  'max',
  'min',
  'bool_and',
  'bool_or',
  'array_agg',
  'array_agg_distinct',
  'count',
  'count_distinct',
  'recordset',
]);

/**
 * A groupby list of field specs. web_read_group requires at least one item;
 * formatted_read_group accepts an empty list (one row of aggregates).
 */
export function parseGroupby(value: unknown, fields: FieldMap): GroupbySpec[] {
  if (!Array.isArray(value)) {
    throw new BadRequestException('groupby must be a list');
  }
  return value.map((item) => {
    if (typeof item !== 'string')
      throw new BadRequestException('groupby must be a list of strings');
    const [field, granularity] = item.split(':');
    const metadata = fields[field];
    if (metadata === undefined)
      throw new BadRequestException(`Cannot group by ${field}: unknown field`);
    if (item.includes('.'))
      throw new BadRequestException(`Cannot group by ${item}: dotted paths are not served`);
    if (granularity !== undefined) {
      if (metadata.type !== 'date' && metadata.type !== 'datetime') {
        throw new BadRequestException(`${field} is not a date field, cannot group by granularity`);
      }
      if (
        !TIME_GRANULARITIES.includes(granularity) &&
        !NUMBER_GRANULARITIES.includes(granularity)
      ) {
        throw new BadRequestException(`${granularity} is not a valid granularity`);
      }
    }
    return { spec: item, field, granularity };
  });
}

/** The aggregates of a read_group call, '__count' always included (as Odoo does). */
export function parseAggregates(value: unknown, fields: FieldMap): AggregateSpec[] {
  if (value !== undefined && value !== null && value !== false && !Array.isArray(value)) {
    throw new BadRequestException('aggregates must be a list');
  }
  const specs: AggregateSpec[] = [];
  for (const item of (value as unknown[] | undefined) ?? []) {
    if (typeof item !== 'string')
      throw new BadRequestException('aggregates must be a list of strings');
    if (item === '__count') {
      specs.push({ spec: item, field: '', fn: 'count' });
      continue;
    }
    // '<field>:<aggregate>[:currency]' - the currency suffix keeps the client key.
    const [field, fn = ''] = item.split(':');
    if (fields[field] === undefined)
      throw new BadRequestException(`Cannot aggregate ${field}: unknown field`);
    if (!AGGREGATES.has(fn))
      throw new BadRequestException(`${fn || item} is not a valid aggregate`);
    specs.push({ spec: item, field, fn: fn === 'recordset' ? 'array_agg' : fn });
  }
  if (!specs.some((aggregate) => aggregate.spec === '__count')) {
    specs.push({ spec: '__count', field: '', fn: 'count' });
  }
  return specs;
}

const pad = (value: number): string => String(value).padStart(2, '0');

function toDate(value: unknown): Date | undefined {
  if (typeof value !== 'string' || value === '') return undefined;
  const date = new Date(value.replace(' ', 'T') + (value.includes('T') ? '' : 'Z'));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** ISO week number and week-year, as Odoo's week label uses them. */
function isoWeek(date: Date): { week: number; year: number } {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const weekday = (day.getUTCDay() + 6) % 7;
  day.setUTCDate(day.getUTCDate() - weekday + 3);
  const weekYear = day.getUTCFullYear();
  const firstThursday = new Date(Date.UTC(weekYear, 0, 4));
  const firstWeekday = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstWeekday + 3);
  const week = 1 + Math.round((day.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
  return { week, year: weekYear };
}

/** The start of the date bucket and the next bucket start. */
export function bucketBounds(date: Date, granularity: string): { start: Date; end: Date } {
  const start = new Date(date);
  start.setUTCHours(0, 0, 0, 0);
  switch (granularity) {
    case 'hour': {
      start.setUTCHours(date.getUTCHours());
      return { start, end: new Date(start.getTime() + 3600 * 1000) };
    }
    case 'day':
      return { start, end: new Date(start.getTime() + 24 * 3600 * 1000) };
    case 'week': {
      start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
      return { start, end: new Date(start.getTime() + 7 * 24 * 3600 * 1000) };
    }
    case 'month': {
      start.setUTCDate(1);
      const end = new Date(start);
      end.setUTCMonth(end.getUTCMonth() + 1);
      return { start, end };
    }
    case 'quarter': {
      start.setUTCDate(1);
      start.setUTCMonth(Math.floor(start.getUTCMonth() / 3) * 3);
      const end = new Date(start);
      end.setUTCMonth(end.getUTCMonth() + 3);
      return { start, end };
    }
    default: {
      start.setUTCDate(1);
      start.setUTCMonth(0);
      const end = new Date(start);
      end.setUTCFullYear(end.getUTCFullYear() + 1);
      return { start, end };
    }
  }
}

/** The serialized bucket start Odoo puts in the group value and the domain. */
export function serializeDate(date: Date, type: string): string {
  const day = `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  return type === 'date'
    ? day
    : `${day} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

/** The integer date part of a number granularity (Postgres EXTRACT semantics). */
function dateNumber(date: Date, granularity: string): number {
  switch (granularity) {
    case 'year_number':
      return date.getUTCFullYear();
    case 'quarter_number':
      return Math.floor(date.getUTCMonth() / 3) + 1;
    case 'month_number':
      return date.getUTCMonth() + 1;
    case 'iso_week_number':
      return isoWeek(date).week;
    case 'day_of_year': {
      const start = Date.UTC(date.getUTCFullYear(), 0, 1);
      return Math.floor((date.getTime() - start) / (24 * 3600 * 1000)) + 1;
    }
    case 'day_of_month':
      return date.getUTCDate();
    case 'day_of_week':
      return date.getUTCDay();
    case 'hour_number':
      return date.getUTCHours();
    case 'minute_number':
      return date.getUTCMinutes();
    default:
      return date.getUTCSeconds();
  }
}

/** The babel-style label Odoo's READ_GROUP_DISPLAY_FORMAT produces, in English. */
export function groupLabel(start: Date, granularity: string): string {
  const monthShort = start.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  const monthLong = start.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
  const day = `${pad(start.getUTCDate())} ${monthShort} ${start.getUTCFullYear()}`;
  switch (granularity) {
    case 'hour':
      return `${pad(start.getUTCHours())}:00 ${day}`;
    case 'day':
      return day;
    case 'week': {
      const { week, year } = isoWeek(start);
      return `W${week} ${year}`;
    }
    case 'month':
      return `${monthLong} ${start.getUTCFullYear()}`;
    case 'quarter':
      return `Q${Math.floor(start.getUTCMonth() / 3) + 1} ${start.getUTCFullYear()}`;
    default:
      return String(start.getUTCFullYear());
  }
}

/** The groupby key of one record: the raw value, or the date bucket start. */
export function groupKey(record: OrmRecord, spec: GroupbySpec, metadata: FieldMetadata): unknown {
  const value = record[spec.field] ?? false;
  if (spec.granularity === undefined || value === false) return value;
  const date = toDate(Array.isArray(value) ? value[0] : value);
  if (date === undefined) return value;
  if (NUMBER_GRANULARITIES.includes(spec.granularity)) return dateNumber(date, spec.granularity);
  return serializeDate(bucketBounds(date, spec.granularity).start, metadata.type);
}

/**
 * Group records by one or more groupby specs (Odoo's _read_group rows),
 * preserving the loaded record order for the aggregates.
 */
export function groupRecords(
  records: readonly OrmRecord[],
  specs: readonly GroupbySpec[],
  fields: FieldMap,
): GroupRow[] {
  const groups = new Map<string, GroupRow>();
  for (const record of records) {
    const values = specs.map((spec) => groupKey(record, spec, fields[spec.field]));
    const key = JSON.stringify(values);
    const existing = groups.get(key);
    if (existing) existing.records.push(record);
    else groups.set(key, { values, records: [record] });
  }
  return [...groups.values()];
}
