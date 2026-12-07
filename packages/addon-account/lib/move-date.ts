// Pure port of Odoo 20 account.move._compute_date.
// Source: odoo-old/addons/account/models/account_move.py:901-921.
// The field assignment is returned instead of written; the line_ids.date and
// name recomputes Odoo schedules are ORM side effects and are not ported.

import type { CalendarDate } from './calendar-date';
import { getAccountingDate } from './accounting-date';
import type { CompanyLockDates, LockDateViolation } from './lock-dates';
import { isInvoice, isSaleDocument } from './move-type';
import type { FiscalYearEnd } from './sequence-date';

export interface MoveDateInput extends FiscalYearEnd {
  readonly invoiceDate?: CalendarDate | null;
  readonly date?: CalendarDate | null;
  readonly moveType: string;
  readonly hasTax: boolean;
  readonly today: CalendarDate;
  readonly journalType?: string | null;
  readonly highestName?: string | null;
  readonly relaxedLastSequence?: string | null;
  readonly lockDates?: CompanyLockDates;
  readonly violatedLockDates?: readonly LockDateViolation[] | null;
}

/**
 * _compute_date (account_move.py:906-921): the accounting date of a move.
 * Invoices use invoice_date (or date); purchase documents run it through
 * _get_accounting_date first, while sale documents keep it unless a lock date
 * is violated.
 */
export function computeMoveDate(input: MoveDateInput): CalendarDate {
  const accountingDateSource = input.invoiceDate || input.date;
  if (!accountingDateSource || !isInvoice(input.moveType, true)) {
    return input.date || input.today;
  }
  let accountingDate = accountingDateSource;
  if (!isSaleDocument(input.moveType, true)) {
    accountingDate = getAccountingDate({
      ...input,
      invoiceDate: accountingDateSource,
    });
  }
  if (accountingDate !== (input.date ?? null)) {
    return accountingDate;
  }
  return input.date || input.today;
}
