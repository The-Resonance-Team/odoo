import { NotFoundException } from '@nestjs/common';

/** Record helpers shared by the web readers: projection, ordering and paging. */

import type { OrmRecord } from './web.types';

export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function decimalPlacesOf(rounding: unknown): number {
  const value = rounding === null || rounding === undefined ? 0.01 : Number(rounding);
  return value > 0 && value < 1 ? Math.ceil(Math.log10(1 / value)) : 0;
}

export function shortTimeFormat(timeFormat: string): string {
  return timeFormat.replace(/:?%S/, '');
}

export function sortable(value: unknown): string | number {
  const item = Array.isArray(value) ? value[0] : value;
  if (typeof item === 'number') return item;
  if (typeof item === 'bigint') return Number(item);
  return String(item ?? '');
}

/** Apply Odoo's order string ('name asc, id desc') to already loaded records. */
export function orderRecords(records: readonly OrmRecord[], order: unknown): OrmRecord[] {
  const sorted = [...records];
  if (typeof order !== 'string' || order.trim() === '') {
    return sorted.sort((left, right) => Number(left.id) - Number(right.id));
  }
  const terms = order.split(',').map((term) => {
    const [field, direction] = term.trim().split(/\s+/);
    return { field, direction: direction?.toLowerCase() === 'desc' ? -1 : 1 };
  });
  return sorted.sort((left, right) => {
    for (const { field, direction } of terms) {
      const a = sortable(left[field]);
      const b = sortable(right[field]);
      if (a < b) return -1 * direction;
      if (a > b) return 1 * direction;
    }
    return 0;
  });
}

export function paginate(
  records: readonly OrmRecord[],
  limit: unknown,
  offset: unknown,
): OrmRecord[] {
  const start = typeof offset === 'number' && offset >= 0 ? offset : 0;
  const take = typeof limit === 'number' && limit > 0 ? limit : undefined;
  return take === undefined ? records.slice(start) : records.slice(start, start + take);
}

/** Project one record on the requested fields, failing loudly on unexposed ones. */
export function project(
  record: OrmRecord,
  fields: readonly string[] | undefined,
  model: string,
): OrmRecord {
  if (fields === undefined) return record;
  const result: OrmRecord = { id: record.id };
  for (const field of fields) {
    if (!(field in record)) {
      throw new NotFoundException(`${model}.${field} is not exposed by the rewrite API yet`);
    }
    result[field] = record[field];
  }
  return result;
}
