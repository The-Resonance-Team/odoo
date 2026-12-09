import { ReadInputError } from '../common/read-input';

const MODEL_NAME = /^[a-z0-9_]+(?:\.[a-z0-9_]+)*$/;

export function assertResModel(value: unknown): string {
  if (typeof value !== 'string' || !MODEL_NAME.test(value)) {
    throw new ReadInputError('resModel must be an Odoo model name, got ' + String(value));
  }
  return value;
}

export function assertLanguage(value: unknown): string {
  if (value === undefined) return 'en_US';
  if (typeof value !== 'string' || value.length === 0) {
    throw new ReadInputError('language must be a non-empty string, got ' + String(value));
  }
  return value;
}

export function assertInstant(value: unknown): Date {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new ReadInputError('now must be a valid Date');
  }
  return value;
}

export function assertTimeZone(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.length === 0) {
    throw new ReadInputError('timeZone must be an IANA timezone, got ' + String(value));
  }
  try {
    // Formats nothing; an unknown zone throws RangeError.
    Intl.DateTimeFormat('en-US', { timeZone: value }).format();
  } catch {
    throw new ReadInputError('timeZone must be an IANA timezone, got ' + value);
  }
  return value;
}

export function assertOptionalBoolean(value: unknown, label: string): boolean | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'boolean') {
    throw new ReadInputError(label + ' must be a boolean, got ' + String(value));
  }
  return value;
}
