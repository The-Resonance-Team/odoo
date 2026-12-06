// ADR 0011: the document date that selects the tax rate version, chosen by
// document type. Pure: the caller injects `today` (the service computes it),
// so there is no clock and no I/O here. Intentional new behavior of this
// rewrite, not Odoo parity: Odoo taxes have one rate and no effective dates.
//
// The date contract is the pkg-tax rate-version module's: a 'YYYY-MM-DD'
// string naming a real calendar day in the AD domain 0001-01-01..9999-12-31
// (assertValidDate from the public rate-version entry).

import { assertValidDate } from '@odoo/pkg-tax/rate-version';

import { fail } from './tax-document-date.errors';

import type { DocumentInput } from './tax-document-date.types';

/** The move types that follow the invoice date rule (approved decision). */
const INVOICE_MOVE_TYPES: ReadonlySet<string> = new Set([
  'out_invoice',
  'in_invoice',
  'out_refund',
  'in_refund',
]);

/**
 * 'YYYY-MM-DD', AD 0001..9999, a real calendar day. The pkg-tax rate-version
 * contract is the single implementation (assertValidDate); this module maps
 * its error to the local error type so callers keep one error family.
 */
function assertRealDay(value: string, label: string): string {
  try {
    assertValidDate(value, label);
  } catch (error) {
    fail('invalid_date', error instanceof Error ? error.message : String(error), error);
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
    case 'pos_order':
      if (document.dateOrder === null) {
        fail('invalid_date', 'pos_order date_order is required to resolve the document date');
      }
      return dayInTimezone(document.dateOrder, document.partnerTimezone, 'date_order');
    default:
      return fail(
        'unsupported_document_type',
        `unsupported document kind: ${String((document as { kind?: unknown }).kind)}`,
      );
  }
}
