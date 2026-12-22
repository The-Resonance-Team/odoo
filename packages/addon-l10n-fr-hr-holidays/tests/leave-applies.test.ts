import { describe, expect, test } from 'bun:test';

import type { FrenchLeaveAppliesInput } from '../index';
import { l10nFrLeaveApplies } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_fr_hr_holidays/models/hr_leave.py
//   _l10n_fr_leave_applies :17-28
// No Odoo test isolates the predicate; the cases follow its five conditions.

const base: FrenchLeaveAppliesInput = {
  hasEmployee: true,
  companyCountryCode: 'FR',
  employeeCalendarIsFlexible: false,
  employeeCalendarId: 2n,
  companyCalendarId: 1n,
  workEntryTypeId: 7n,
  referenceWorkEntryTypeId: 7n,
};

describe('l10nFrLeaveApplies (_l10n_fr_leave_applies, :17-28)', () => {
  test('applies with an employee, a French company, another non-flexible schedule and the reference type', () => {
    expect(l10nFrLeaveApplies(base)).toBe(true);
  });

  test('needs an employee', () => {
    expect(l10nFrLeaveApplies({ ...base, hasEmployee: false })).toBe(false);
  });

  test('needs a French company', () => {
    expect(l10nFrLeaveApplies({ ...base, companyCountryCode: 'BE' })).toBe(false);
    expect(l10nFrLeaveApplies({ ...base, companyCountryCode: null })).toBe(false);
  });

  test('a flexible schedule is excluded', () => {
    expect(l10nFrLeaveApplies({ ...base, employeeCalendarIsFlexible: true })).toBe(false);
  });

  test('the employee schedule must differ from the company one', () => {
    expect(l10nFrLeaveApplies({ ...base, employeeCalendarId: 1n })).toBe(false);
    expect(l10nFrLeaveApplies({ ...base, employeeCalendarId: null, companyCalendarId: null })).toBe(
      false,
    );
  });

  test('the time type must be the company reference type', () => {
    expect(l10nFrLeaveApplies({ ...base, workEntryTypeId: 8n })).toBe(false);
    expect(l10nFrLeaveApplies({ ...base, workEntryTypeId: null })).toBe(false);
  });

  test('an unresolved reference type never matches', () => {
    expect(
      l10nFrLeaveApplies({ ...base, workEntryTypeId: null, referenceWorkEntryTypeId: null }),
    ).toBe(false);
  });
});
