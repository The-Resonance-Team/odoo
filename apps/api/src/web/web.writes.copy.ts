import { formatDate, formatDatetime } from './web.records';
import { parseOdooDateValue } from './web.writes.dates';

import type { ModelDescriptor } from './web.models';
import type { ModelWrites } from './web.writes';

/** Pick source field values that are safe to duplicate through create(). */
export function copyValues(
  descriptor: ModelDescriptor,
  writes: ModelWrites,
  source: Record<string, unknown>,
  defaults: Record<string, unknown>,
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [name, field] of Object.entries(descriptor.fields)) {
    if (name === 'id' || name === 'display_name') continue;
    if (field.type === 'one2many' || field.type === 'many2many') continue;
    if (field.readonly === true) continue;
    const column =
      writes.translatedColumns?.[name] ?? writes.columns[name] ?? writes.many2one[name];
    if (column === undefined) continue;
    if (!(name in source)) continue;
    const value = source[name];
    if (field.type === 'many2one') {
      values[name] = value;
    } else if (field.type === 'boolean') {
      if (typeof value === 'boolean') values[name] = value;
    } else if (field.type === 'integer') {
      if (typeof value === 'number' && Number.isInteger(value)) values[name] = value;
    } else if (field.type === 'float' || field.type === 'monetary') {
      if (typeof value === 'number' && Number.isFinite(value)) values[name] = value;
    } else if (field.type === 'date' || field.type === 'datetime') {
      const parsed = parseOdooDateValue(value, descriptor.model, name, field.type);
      if (parsed !== null) {
        values[name] = field.type === 'date' ? formatDate(parsed) : formatDatetime(parsed);
      }
    } else if (
      field.type === 'char' ||
      field.type === 'text' ||
      field.type === 'html' ||
      field.type === 'selection'
    ) {
      if (typeof value === 'string') values[name] = value;
    }
  }
  for (const [name, value] of Object.entries(defaults)) {
    values[name] = value;
  }
  return values;
}
