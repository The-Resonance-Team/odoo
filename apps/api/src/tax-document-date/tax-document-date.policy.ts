// ADR 0011: the document date that selects the tax rate version, chosen by
// document type. Pure: the caller injects `today` (the service computes it),
// so there is no clock and no I/O here. Intentional new behavior of this
// rewrite, not Odoo parity: Odoo taxes have one rate and no effective dates.
//
// The date contract mirrors the pkg-tax rate-version module: a 'YYYY-MM-DD'
// string naming a real calendar day in the AD domain 0001-01-01..9999-12-31.
// pkg-tax does not export its validator from the rate-version entry, so this
// module carries an equivalent check rather than reach into pkg-tax/lib.

import { fail } from './tax-document-date.errors';

import type { DocumentInput } from './tax-document-date.types';

/** The move types that follow the invoice date rule (approved decision). */
const INVOICE_MOVE_TYPES: ReadonlySet<string> = new Set([
  'out_invoice',
  'in_invoice',
  'out_refund',
  'in_refund',
]);

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

/** 'YYYY-MM-DD', AD 0001..9999, a real calendar day. Fails closed otherwise. */
function assertRealDay(value: string, label: string): string {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    fail('invalid_date', `${label} must be a 'YYYY-MM-DD' date string, got ${String(value)}`);
  }
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    fail('invalid_date', `${label} is not a real calendar day: ${value}`);
  }
  return value;
}

function asDate(value: unknown, label: string): Date {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    fail('invalid_date', `${label} is not a valid date`);
  }
  return value;
}

/** A `@db.Date` column: Prisma returns UTC midnight, so the ISO day is the day. */
function dayOfDateColumn(value: Date, label: string): string {
  return assertRealDay(asDate(value, label).toISOString().slice(0, 10), label);
}

/**
 * A Timestamptz instant to a calendar day in `timezone`. Null or empty means
 * UTC (the Odoo `res.partner.tz` rule). An invalid IANA name fails closed.
 */
function dayInTimezone(instant: Date, timezone: string | null, label: string): string {
  const valid = asDate(instant, label);
  const zone = timezone === null || timezone.trim() === '' ? 'UTC' : timezone;
  let day: string;
  try {
    day = new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(valid);
  } catch {
    fail(
      'invalid_timezone',
      `${label}: partner timezone '${zone}' is not a valid IANA timezone name`,
    );
  }
  return assertRealDay(day, label);
}

/**
 * Resolves the document date that selects the tax rate version (ADR 0011).
 *
 * - account.move invoice family (out_invoice, in_invoice, out_refund,
 *   in_refund): `taxable_supply_date` when present, else `invoice_date`;
 *   when both are null a draft uses `today` and a posted/cancel move uses
 *   its accounting `date`.
 * - account.move other types (entry, out_receipt, in_receipt): accounting
 *   `date`.
 * - sale.order / purchase.order: `date_order` converted to a calendar day in
 *   the partner timezone (UTC fallback).
 */
export function resolveDocumentDate(document: DocumentInput, today: string): string {
  assertRealDay(today, 'today');
  switch (document.kind) {
    case 'account_move': {
      const { moveType, state, date, invoiceDate, taxableSupplyDate } = document;
      if (INVOICE_MOVE_TYPES.has(moveType)) {
        if (taxableSupplyDate !== null && taxableSupplyDate !== undefined) {
          return dayOfDateColumn(taxableSupplyDate, 'taxable_supply_date');
        }
        if (invoiceDate !== null && invoiceDate !== undefined) {
          return dayOfDateColumn(invoiceDate, 'invoice_date');
        }
        return state === 'draft' ? today : dayOfDateColumn(date, 'date');
      }
      return dayOfDateColumn(date, 'date');
    }
    case 'sale_order':
    case 'purchase_order':
      return dayInTimezone(document.dateOrder, document.partnerTimezone, 'date_order');
    default:
      return fail(
        'unsupported_document_type',
        `unsupported document kind: ${String((document as { kind?: unknown }).kind)}`,
      );
  }
}
