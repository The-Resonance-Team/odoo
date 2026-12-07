// Pure port of Odoo 20 account.move._get_accounting_date.
// Source: odoo-old/addons/account/models/account_move.py:7557-7594.
// Lock dates are passed in effective form; see lock-dates.ts.

import {
  addDays,
  type CalendarDate,
  makeCalendarDate,
  maxCalendarDate,
  minCalendarDate,
  monthRange,
  parseCalendarDate,
  yearEnd,
} from './calendar-date';
import { getViolatedLockDates, type CompanyLockDates, type LockDateViolation } from './lock-dates';
import { isSaleDocument } from './move-type';
import { deduceSequenceNumberReset } from './sequence-format';
import type { FiscalYearEnd } from './sequence-date';

export interface AccountingDateInput extends FiscalYearEnd {
  /** The invoice date (or move date) to account on. */
  readonly invoiceDate: CalendarDate;
  /** _affect_tax_report(): whether any line affects the tax report. */
  readonly hasTax: boolean;
  /** fields.Date.context_today(self). */
  readonly today: CalendarDate;
  readonly moveType: string;
  readonly journalType?: string | null;
  /** self.highest_name or _get_last_sequence(relaxed=True). */
  readonly highestName?: string | null;
  readonly relaxedLastSequence?: string | null;
  readonly lockDates?: CompanyLockDates;
  /** Precomputed _get_violated_lock_dates result; an empty list is recomputed like Odoo's `or`. */
  readonly violatedLockDates?: readonly LockDateViolation[] | null;
}

/**
 * _get_accounting_date (account_move.py:7557-7594). For sale documents only a
 * violated lock date moves the date; for other documents a past period is
 * moved to the end of its month or year depending on the sequence reset.
 */
export function getAccountingDate(input: AccountingDateInput): CalendarDate {
  const lockDates =
    input.violatedLockDates && input.violatedLockDates.length > 0
      ? input.violatedLockDates
      : getViolatedLockDates({
          accountingDate: input.invoiceDate,
          hasTax: input.hasTax,
          journalType: input.journalType,
          lockDates: input.lockDates,
        });
  const today = input.today;
  const highestName = input.highestName || input.relaxedLastSequence || null;
  const numberReset = deduceSequenceNumberReset(highestName);
  let invoiceDate = input.invoiceDate;
  if (lockDates.length > 0) {
    invoiceDate = addDays(lockDates[lockDates.length - 1].date, 1);
  }
  if (isSaleDocument(input.moveType, true)) {
    if (lockDates.length > 0) {
      if (!highestName || numberReset === 'month') {
        return minCalendarDate(today, monthRange(invoiceDate)[1]);
      }
      if (numberReset === 'year') {
        return minCalendarDate(today, yearEnd(invoiceDate));
      }
    }
  } else {
    if (!highestName || numberReset === 'month' || numberReset === 'year_range_month') {
      const todayParts = parseCalendarDate(today);
      const invoiceParts = parseCalendarDate(invoiceDate);
      if (
        todayParts.year > invoiceParts.year ||
        (todayParts.year === invoiceParts.year && todayParts.month > invoiceParts.month)
      ) {
        return monthRange(invoiceDate)[1];
      }
      return maxCalendarDate(invoiceDate, today);
    }
    if (numberReset === 'year') {
      const invoiceParts = parseCalendarDate(invoiceDate);
      if (parseCalendarDate(today).year > invoiceParts.year) {
        return makeCalendarDate(invoiceParts.year, 12, 31);
      }
      return maxCalendarDate(invoiceDate, today);
    }
  }
  return invoiceDate;
}
