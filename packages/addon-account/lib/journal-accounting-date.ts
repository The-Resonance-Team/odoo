// Pure port of the Odoo 20 accounting-date decision used by
// account.journal._compute_accounting_date.
// Source: odoo-old/addons/account/models/account_journal.py and
// odoo-old/addons/account/models/account_move.py.

import type { MoveType, SequenceNumberReset } from './types';

export interface AccountingDateValues {
  /** The temporary move's type; `_compute_accounting_date` creates it from the journal, default 'entry'. */
  readonly moveType: MoveType;
  /** `move_date` from context, or today. */
  readonly moveDate: string;
  /** `fields.Date.context_today` at call time. */
  readonly today: string;
  /** Whether `highest_name` is set. */
  readonly hasPreviousSequence: boolean;
  /** `_deduce_sequence_number_reset(highest_name)`. */
  readonly numberReset: SequenceNumberReset;
  /** Violated lock dates, chronological; the last one wins. Omitted means none. */
  readonly lockDates?: readonly string[];
}

interface CivilDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

function parseDate(value: string): CivilDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match == null) {
    throw new Error(`invalid ISO date: ${value}`);
  }
  const date = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  // Round-trip through the calendar so an impossible day like 2019-02-30 fails.
  if (formatDate(fromDayNumber(toDayNumber(date))) !== value) {
    throw new Error(`invalid ISO date: ${value}`);
  }
  return date;
}

function formatDate(date: CivilDate): string {
  return `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
}

function toDayNumber(date: CivilDate): number {
  return Math.floor(Date.UTC(date.year, date.month - 1, date.day) / 86_400_000);
}

function fromDayNumber(dayNumber: number): CivilDate {
  const date = new Date(dayNumber * 86_400_000);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function addDays(date: CivilDate, days: number): CivilDate {
  return fromDayNumber(toDayNumber(date) + days);
}

function lastDayOfMonth(date: CivilDate): CivilDate {
  return {
    year: date.year,
    month: date.month,
    day: new Date(Date.UTC(date.year, date.month, 0)).getUTCDate(),
  };
}

function endOfYear(date: CivilDate): CivilDate {
  return { year: date.year, month: 12, day: 31 };
}

function compareDates(left: CivilDate, right: CivilDate): number {
  return toDayNumber(left) - toDayNumber(right);
}

function minDate(left: CivilDate, right: CivilDate): CivilDate {
  return compareDates(left, right) <= 0 ? left : right;
}

function maxDate(left: CivilDate, right: CivilDate): CivilDate {
  return compareDates(left, right) >= 0 ? left : right;
}

// account.move.get_sale_types(include_receipts=True) (account_move.py:7396-7398).
const SALE_DOCUMENT_TYPES: ReadonlySet<MoveType> = new Set([
  'out_invoice',
  'out_refund',
  'out_receipt',
]);

/**
 * `_compute_accounting_date` (account_journal.py:524-530), which delegates to
 * `account.move._get_accounting_date` (account_move.py:7557-7597): a move
 * dated in a locked period is moved to the first open day, then the sequence
 * reset period decides the accounting date.
 *
 * The sequence name, its reset period, the lock dates and today are caller
 * inputs; deriving them (sequences are out of this slice) is not ported.
 */
export function computeAccountingDate(input: AccountingDateValues): string {
  const today = parseDate(input.today);
  let moveDate = parseDate(input.moveDate);
  const lockDates = (input.lockDates ?? []).map(parseDate);
  if (lockDates.length > 0) {
    moveDate = addDays(lockDates[lockDates.length - 1], 1);
  }
  if (SALE_DOCUMENT_TYPES.has(input.moveType)) {
    if (lockDates.length > 0) {
      if (!input.hasPreviousSequence || input.numberReset === 'month') {
        return formatDate(minDate(today, lastDayOfMonth(moveDate)));
      }
      if (input.numberReset === 'year') {
        return formatDate(minDate(today, endOfYear(moveDate)));
      }
    }
  } else {
    if (
      !input.hasPreviousSequence ||
      input.numberReset === 'month' ||
      input.numberReset === 'year_range_month'
    ) {
      if (
        today.year > moveDate.year ||
        (today.year === moveDate.year && today.month > moveDate.month)
      ) {
        return formatDate(lastDayOfMonth(moveDate));
      }
      return formatDate(maxDate(moveDate, today));
    }
    if (input.numberReset === 'year') {
      if (today.year > moveDate.year) {
        return formatDate({ year: moveDate.year, month: 12, day: 31 });
      }
      return formatDate(maxDate(moveDate, today));
    }
  }
  return formatDate(moveDate);
}
