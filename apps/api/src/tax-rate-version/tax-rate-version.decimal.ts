import type { TaxRateVersionInput } from '@odoo/pkg-tax/rate-version';

import { fail } from './tax-rate-version.errors';

/** Stored version identity plus its exact decimal amount text. */
export interface VersionRowLike {
  id: string;
  amountType: TaxRateVersionInput['amountType'];
  amountDecimal: string;
}

export const AMOUNT_TYPES: ReadonlySet<string> = new Set([
  'percent',
  'division',
  'fixed',
  'code',
  'group',
]);

/** Decimal text PostgreSQL numeric output or String(number) can produce here. */
export const DECIMAL_PATTERN = /^-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?$/;

/** Plain decimal text exactly as PostgreSQL numeric output renders a stored value (no exponent). */
const PLAIN_DECIMAL_PATTERN = /^-?(0|[1-9][0-9]*)(\.[0-9]+)?$/;

/** PostgreSQL numeric implementation limits (docs 8.1): digits before / after the decimal point. */
const PG_NUMERIC_MAX_INTEGER_DIGITS = 131_072;
const PG_NUMERIC_MAX_FRACTION_DIGITS = 16_383;

interface NormalizedDecimal {
  coefficient: bigint;
  exponent10: number;
}

/** Exact normalized decimal value (coefficient times 10^exponent10) for plain or exponent text. */
function normalizeDecimal(text: string): NormalizedDecimal {
  const match = /^(-?)([0-9]+)(?:\.([0-9]+))?(?:[eE]([+-]?[0-9]+))?$/.exec(text);
  if (match === null) return { coefficient: 0n, exponent10: 0 };
  const fraction = match[3] ?? '';
  let coefficient = BigInt(`${match[1]}${match[2]}${fraction}`);
  let exponent10 = (match[4] === undefined ? 0 : Number.parseInt(match[4], 10)) - fraction.length;
  if (coefficient === 0n) return { coefficient: 0n, exponent10: 0 };
  while (coefficient % 10n === 0n) {
    coefficient /= 10n;
    exponent10 += 1;
  }
  return { coefficient, exponent10 };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function assertId(value: unknown, label: string): bigint {
  if (typeof value !== 'bigint' || value <= 0n) {
    fail('invalid_request', `${label} must be a positive bigint, got ${String(value)}`);
  }
  return value as bigint;
}

/**
 * Validate proposed amount decimal TEXT exactly as the target DECIMAL
 * column will store it, returning the JS number built only for internal
 * pure-preview validation (TaxRateVersionInput is never persisted).
 * Rejects unrepresentable_amount for: non-string or non-plain text
 * (exponent, leading zeros, plus sign would be normalized by PostgreSQL
 * and not stored byte-for-byte), digit/scale counts beyond the numeric
 * implementation limits, negative zero, non-finite JS numbers, and any
 * text whose exact decimal value differs from String(Number(text)) —
 * i.e. anything the number-based pure preview would silently round.
 * Trailing fraction zeros are value-equal and PostgreSQL preserves
 * scale, so they round-trip semantically and store byte-for-byte.
 */
export function validateProposedAmountDecimal(value: unknown, label: string): number {
  if (typeof value !== 'string' || !PLAIN_DECIMAL_PATTERN.test(value)) {
    fail('unrepresentable_amount', `${label} must be plain decimal text, got ${String(value)}`);
  }
  const unsigned = value.startsWith('-') ? value.slice(1) : value;
  const dot = unsigned.indexOf('.');
  const integerDigits = dot === -1 ? unsigned.length : dot;
  const fractionDigits = dot === -1 ? 0 : unsigned.length - dot - 1;
  if (
    integerDigits > PG_NUMERIC_MAX_INTEGER_DIGITS ||
    fractionDigits > PG_NUMERIC_MAX_FRACTION_DIGITS
  ) {
    fail(
      'unrepresentable_amount',
      `${label} exceeds DECIMAL column limits (${integerDigits} integer digits, ${fractionDigits} fraction digits)`,
    );
  }
  if (/^-0+(\.[0]+)?$/.test(value)) {
    fail('unrepresentable_amount', `${label} negative zero would not be stored byte-for-byte`);
  }
  const number = Number(value);
  if (!Number.isFinite(number)) {
    fail('unrepresentable_amount', `${label} is not representable as a finite number`);
  }
  const given = normalizeDecimal(value);
  const canonical = normalizeDecimal(String(number));
  if (given.coefficient !== canonical.coefficient || given.exponent10 !== canonical.exponent10) {
    fail(
      'unrepresentable_amount',
      `${label} does not round-trip exactly through a JS number; refusing to round a financial amount`,
    );
  }
  return number;
}

/** Finite JS number for stored decimal text, or fail closed; used only for pure-preview validation. */
export function decimalToNumber(text: unknown, label: string): number {
  if (typeof text !== 'string' || !DECIMAL_PATTERN.test(text)) {
    fail('unrepresentable_amount', `${label} ${String(text)} is not finite decimal text`);
  }
  const value = Number(text);
  if (!Number.isFinite(value)) {
    fail('unrepresentable_amount', `${label} ${text} is not representable as a finite number`);
  }
  return value;
}

export function toVersionInput(row: {
  amount_type?: string;
  amountType?: TaxRateVersionInput['amountType'];
  amount: string;
  effective_from?: string | null;
  effectiveFrom?: string | null;
  effective_to?: string | null;
  effectiveTo?: string | null;
}): TaxRateVersionInput {
  return {
    amount: decimalToNumber(row.amount, 'stored tax rate amount'),
    amountType: (row.amount_type ?? row.amountType) as TaxRateVersionInput['amountType'],
    effectiveFrom: (row.effective_from ?? row.effectiveFrom ?? null) as string | null,
    effectiveTo: (row.effective_to ?? row.effectiveTo ?? null) as string | null,
  };
}
