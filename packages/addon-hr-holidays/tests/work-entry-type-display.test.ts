import { describe, expect, test } from 'bun:test';

import { computeWorkEntryTypeDisplayName, requestedDisplayName } from '../index';
import type { WorkEntryTypeDisplayNameValues } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_work_entry_type.py
//   requested_display_name :390-392 and _compute_display_name :393-424.
// The English messages are Odoo's; translation is the caller's.

const displayOf = (
  overrides: Partial<WorkEntryTypeDisplayNameValues> = {},
): WorkEntryTypeDisplayNameValues => ({
  name: 'Paid Time Off',
  countryName: 'Belgium',
  companyCountryIds: [1n],
  requested: false,
  timeOffSelectable: true,
  requiresAllocation: true,
  virtualRemainingLeaves: 3,
  maxLeaves: 10,
  isPopover: false,
  unitOfMeasure: 'day',
  ...overrides,
});

describe('requestedDisplayName (:390-392)', () => {
  test('the balance is requested when the context allows it and an employee is set', () => {
    expect(requestedDisplayName({ employeeId: 1n })).toBe(true);
    expect(requestedDisplayName({ workEntryTypeDisplayName: true, employeeId: 1n })).toBe(true);
  });

  test('without an employee it is not requested', () => {
    expect(requestedDisplayName({})).toBe(false);
    expect(requestedDisplayName({ employeeId: null })).toBe(false);
  });

  test('the context flag can disable it', () => {
    expect(requestedDisplayName({ workEntryTypeDisplayName: false, employeeId: 1n })).toBe(false);
  });
});

describe('computeWorkEntryTypeDisplayName (_compute_display_name, :393-424)', () => {
  test('a single company country hides the country suffix', () => {
    // display_country_name = not bool(companies and len(mapped country) == 1)
    expect(computeWorkEntryTypeDisplayName(displayOf())).toBe('Paid Time Off');
  });

  test('several companies with the same country still hide it', () => {
    expect(computeWorkEntryTypeDisplayName(displayOf({ companyCountryIds: [1n, 1n] }))).toBe(
      'Paid Time Off',
    );
  });

  test('no company or several countries show the country', () => {
    expect(computeWorkEntryTypeDisplayName(displayOf({ companyCountryIds: [] }))).toBe(
      'Paid Time Off (Belgium)',
    );
    expect(computeWorkEntryTypeDisplayName(displayOf({ companyCountryIds: [1n, 2n] }))).toBe(
      'Paid Time Off (Belgium)',
    );
    expect(computeWorkEntryTypeDisplayName(displayOf({ companyCountryIds: [null] }))).toBe(
      'Paid Time Off (Belgium)',
    );
  });

  test('a type without country is Generic', () => {
    expect(
      computeWorkEntryTypeDisplayName(
        displayOf({ requested: true, countryName: null, companyCountryIds: [] }),
      ),
    ).toBe('Paid Time Off (3 remaining out of 10 days) (Generic)');
  });

  test('the requested balance in a popover', () => {
    expect(
      computeWorkEntryTypeDisplayName(
        displayOf({ requested: true, isPopover: true, unitOfMeasure: 'hour' }),
      ),
    ).toBe('Paid Time Off (3 hours left)');
    expect(computeWorkEntryTypeDisplayName(displayOf({ requested: true, isPopover: true }))).toBe(
      'Paid Time Off (3 days left)',
    );
  });

  test('the requested balance outside a popover', () => {
    expect(
      computeWorkEntryTypeDisplayName(displayOf({ requested: true, unitOfMeasure: 'hour' })),
    ).toBe('Paid Time Off (3 remaining out of 10 hours)');
    expect(computeWorkEntryTypeDisplayName(displayOf({ requested: true }))).toBe(
      'Paid Time Off (3 remaining out of 10 days)',
    );
  });

  test('a non-selectable or non-allocation type shows no balance', () => {
    expect(
      computeWorkEntryTypeDisplayName(displayOf({ requested: true, timeOffSelectable: false })),
    ).toBe('Paid Time Off');
    expect(
      computeWorkEntryTypeDisplayName(displayOf({ requested: true, requiresAllocation: false })),
    ).toBe('Paid Time Off');
  });

  test('amounts are rounded to two digits', () => {
    expect(
      computeWorkEntryTypeDisplayName(
        displayOf({ requested: true, virtualRemainingLeaves: 3.456, maxLeaves: 2.5 }),
      ),
    ).toBe('Paid Time Off (3.46 remaining out of 2.5 days)');
    expect(
      computeWorkEntryTypeDisplayName(displayOf({ requested: true, virtualRemainingLeaves: 0 })),
    ).toBe('Paid Time Off (0 remaining out of 10 days)');
  });

  test('large amounts use the %g exponential form', () => {
    expect(
      computeWorkEntryTypeDisplayName(
        displayOf({ requested: true, unitOfMeasure: 'hour', virtualRemainingLeaves: 1234567 }),
      ),
    ).toBe('Paid Time Off (1.23457e+06 remaining out of 10 hours)');
  });
});
