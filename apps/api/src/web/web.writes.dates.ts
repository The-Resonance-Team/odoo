import { BadRequestException } from '@nestjs/common';

import { formatDate, formatDatetime } from './web.records';

/**
 * Parses Odoo's wire date/datetime into the Prisma Date column.
 * Odoo sends 'YYYY-MM-DD' for Date and 'YYYY-MM-DD HH:MM:SS' (UTC) for Datetime,
 * and false/null to clear an optional value. Invalid strings are rejected rather
 * than coerced into a JS Date's forgiving rollover (e.g. 2026-02-30).
 */
export function parseOdooDateValue(
  value: unknown,
  model: string,
  name: string,
  type: 'date' | 'datetime',
): Date | null {
  const label = `${model}.${name}`;
  if (value === false || value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new BadRequestException(`${label} expects an Odoo ${type} string or false`);
  }
  if (type === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new BadRequestException(`${label} expects a YYYY-MM-DD date string or false`);
    }
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isFinite(parsed.getTime()) || formatDate(parsed) !== value) {
      throw new BadRequestException(`${label} is not a valid date`);
    }
    return parsed;
  }
  if (!/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z)?$/.test(value)) {
    throw new BadRequestException(
      `${label} expects a YYYY-MM-DD HH:MM:SS datetime string or false`,
    );
  }
  const iso = value.replace(' ', 'T').endsWith('Z')
    ? value.replace(' ', 'T')
    : `${value.replace(' ', 'T')}Z`;
  const parsed = new Date(iso);
  if (
    !Number.isFinite(parsed.getTime()) ||
    formatDatetime(parsed) !== value.slice(0, 19).replace('T', ' ')
  ) {
    throw new BadRequestException(`${label} is not a valid datetime`);
  }
  return parsed;
}
