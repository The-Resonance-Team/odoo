import { describe, expect, test } from 'bun:test';
import { getViolatedLockDates, getUserFiscalLockDate } from '@odoo/addon-account';

// Odoo 20 source: odoo-old/addons/account/models/company.py:794-805
// (_get_user_fiscal_lock_date), :827-863 (_get_lock_date_violations) and
// :875-891 (_get_violated_lock_dates).

const allLocks = {
  fiscalyearLockDate: '2026-01-31',
  saleLockDate: '2026-02-28',
  purchaseLockDate: '2026-03-31',
  taxLockDate: '2026-04-30',
  hardLockDate: '2026-05-31',
};

describe('getViolatedLockDates', () => {
  test('no accounting date means no lock date', () => {
    expect(
      getViolatedLockDates({ accountingDate: null, hasTax: true, lockDates: allLocks }),
    ).toEqual([]);
  });

  test('a date after every lock date is not violated', () => {
    expect(
      getViolatedLockDates({
        accountingDate: '2026-06-30',
        hasTax: true,
        journalType: 'sale',
        lockDates: allLocks,
      }),
    ).toEqual([]);
  });

  test('the fiscal and hard lock dates always apply', () => {
    const violations = getViolatedLockDates({
      accountingDate: '2026-01-15',
      hasTax: false,
      journalType: 'general',
      lockDates: allLocks,
    });
    expect(violations.map((violation) => violation.field)).toEqual([
      'fiscalyear_lock_date',
      'hard_lock_date',
    ]);
  });

  test('the sale and purchase lock dates depend on the journal type', () => {
    const sale = getViolatedLockDates({
      accountingDate: '2026-02-15',
      hasTax: false,
      journalType: 'sale',
      lockDates: allLocks,
    });
    const purchase = getViolatedLockDates({
      accountingDate: '2026-02-15',
      hasTax: false,
      journalType: 'purchase',
      lockDates: allLocks,
    });
    expect(sale.map((violation) => violation.field)).toContain('sale_lock_date');
    expect(sale.map((violation) => violation.field)).not.toContain('purchase_lock_date');
    expect(purchase.map((violation) => violation.field)).toContain('purchase_lock_date');
    expect(purchase.map((violation) => violation.field)).not.toContain('sale_lock_date');
  });

  test('the tax lock date applies only when taxes are involved', () => {
    const withTax = getViolatedLockDates({
      accountingDate: '2026-04-15',
      hasTax: true,
      lockDates: allLocks,
    });
    const withoutTax = getViolatedLockDates({
      accountingDate: '2026-04-15',
      hasTax: false,
      lockDates: allLocks,
    });
    expect(withTax.map((violation) => violation.field)).toContain('tax_lock_date');
    expect(withoutTax.map((violation) => violation.field)).not.toContain('tax_lock_date');
  });

  test('violations are ordered by date and then field name', () => {
    const violations = getViolatedLockDates({
      accountingDate: '2026-01-01',
      hasTax: true,
      journalType: 'sale',
      lockDates: allLocks,
    });
    expect(violations.map((violation) => [violation.date, violation.field])).toEqual([
      ['2026-01-31', 'fiscalyear_lock_date'],
      ['2026-02-28', 'sale_lock_date'],
      ['2026-04-30', 'tax_lock_date'],
      ['2026-05-31', 'hard_lock_date'],
    ]);
  });

  test('a lock date equal to the accounting date is violated', () => {
    // _get_violated_soft_lock_date compares date <= regular lock date.
    expect(
      getViolatedLockDates({
        accountingDate: '2026-01-31',
        hasTax: false,
        lockDates: { fiscalyearLockDate: '2026-01-31' },
      }),
    ).toEqual([{ date: '2026-01-31', field: 'fiscalyear_lock_date' }]);
  });
});

describe('getUserFiscalLockDate', () => {
  test('returns the maximum of the fiscal and hard lock dates', () => {
    expect(getUserFiscalLockDate({ lockDates: allLocks })).toBe('2026-05-31');
  });

  test('adds the sale or purchase lock date for that journal type', () => {
    expect(
      getUserFiscalLockDate({
        journalType: 'purchase',
        lockDates: { fiscalyearLockDate: '2026-01-31', purchaseLockDate: '2026-06-30' },
      }),
    ).toBe('2026-06-30');
    expect(
      getUserFiscalLockDate({
        journalType: 'sale',
        lockDates: { fiscalyearLockDate: '2026-01-31', purchaseLockDate: '2026-06-30' },
      }),
    ).toBe('2026-01-31');
  });

  test('returns null without any lock date', () => {
    expect(getUserFiscalLockDate()).toBeNull();
  });
});
