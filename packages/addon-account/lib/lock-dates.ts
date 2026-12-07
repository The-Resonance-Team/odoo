// Pure port of Odoo 20 company lock-date selection.
// Source: odoo-old/addons/account/models/company.py.
// The caller resolves the user_* lock dates (parent companies and active
// account.lock_exception records are database state) and passes the effective
// values; this module only applies Odoo's comparison rules.

import { type CalendarDate, compareCalendarDates } from './calendar-date';

/** The five lock-date fields of res.company, in Odoo's LOCK_DATE_FIELDS naming. */
export type LockDateField =
  | 'fiscalyear_lock_date'
  | 'sale_lock_date'
  | 'purchase_lock_date'
  | 'tax_lock_date'
  | 'hard_lock_date';

/**
 * Effective user lock dates, i.e. Odoo's user_fiscalyear_lock_date,
 * user_sale_lock_date, user_purchase_lock_date, user_tax_lock_date and
 * user_hard_lock_date after parent-company maxima and lock exceptions.
 */
export interface CompanyLockDates {
  readonly fiscalyearLockDate?: CalendarDate | null;
  readonly saleLockDate?: CalendarDate | null;
  readonly purchaseLockDate?: CalendarDate | null;
  readonly taxLockDate?: CalendarDate | null;
  readonly hardLockDate?: CalendarDate | null;
}

export interface LockDateViolation {
  readonly date: CalendarDate;
  readonly field: LockDateField;
}

export interface ViolatedLockDatesInput {
  readonly accountingDate: CalendarDate | null;
  readonly hasTax: boolean;
  readonly journalType?: string | null;
  readonly lockDates?: CompanyLockDates;
}

/**
 * _get_violated_lock_dates (company.py:875-891) over _get_lock_date_violations
 * (company.py:827-863) and _get_violated_soft_lock_date (company.py:806-824).
 * The result is ordered chronologically, then by field name, like Python's
 * tuple sort.
 */
export function getViolatedLockDates(input: ViolatedLockDatesInput): readonly LockDateViolation[] {
  const { accountingDate, hasTax, journalType, lockDates = {} } = input;
  if (!accountingDate) {
    return [];
  }
  const violations: LockDateViolation[] = [];
  const softChecks: readonly [LockDateField, CalendarDate | null | undefined, boolean][] = [
    ['fiscalyear_lock_date', lockDates.fiscalyearLockDate, true],
    ['sale_lock_date', lockDates.saleLockDate, journalType === 'sale'],
    ['purchase_lock_date', lockDates.purchaseLockDate, journalType === 'purchase'],
    ['tax_lock_date', lockDates.taxLockDate, hasTax],
  ];
  for (const [field, lockDate, toCheck] of softChecks) {
    if (!toCheck || !lockDate) {
      continue;
    }
    if (compareCalendarDates(accountingDate, lockDate) <= 0) {
      violations.push({ date: lockDate, field });
    }
  }
  if (lockDates.hardLockDate && compareCalendarDates(accountingDate, lockDates.hardLockDate) <= 0) {
    violations.push({ date: lockDates.hardLockDate, field: 'hard_lock_date' });
  }
  return violations.sort((left, right) => {
    const byDate = compareCalendarDates(left.date, right.date);
    return byDate !== 0 ? byDate : left.field < right.field ? -1 : left.field > right.field ? 1 : 0;
  });
}

export interface UserFiscalLockDateInput {
  readonly journalType?: string | null;
  readonly lockDates?: CompanyLockDates;
}

/**
 * _get_user_fiscal_lock_date (company.py:794-805): the maximum of the fiscal
 * and hard lock dates, plus the sale or purchase lock date for the journal.
 * Returns null when no lock date applies.
 */
export function getUserFiscalLockDate(input: UserFiscalLockDateInput = {}): CalendarDate | null {
  const { journalType, lockDates = {} } = input;
  const candidates = [lockDates.fiscalyearLockDate, lockDates.hardLockDate];
  if (journalType === 'sale') {
    candidates.push(lockDates.saleLockDate);
  } else if (journalType === 'purchase') {
    candidates.push(lockDates.purchaseLockDate);
  }
  let result: CalendarDate | null = null;
  for (const candidate of candidates) {
    if (candidate && (result === null || compareCalendarDates(candidate, result) > 0)) {
      result = candidate;
    }
  }
  return result;
}
