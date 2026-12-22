import { describe, expect, test } from 'bun:test';

import {
  FrenchLeaveError,
  getFrReferenceWorkEntryType,
  MISSING_REFERENCE_WORK_ENTRY_TYPE_ERROR,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_fr_hr_holidays/models/res_company.py
//   _get_fr_reference_work_entry_type :19-26
// The env.ref default lookup (hr_work_entry.fr_work_entry_type_legal_leave) is
// the caller's; its result is the default id.

describe('getFrReferenceWorkEntryType (_get_fr_reference_work_entry_type, :19-26)', () => {
  test('the configured reference type wins', () => {
    expect(
      getFrReferenceWorkEntryType({
        referenceWorkEntryTypeId: 7n,
        defaultWorkEntryTypeId: 9n,
      }),
    ).toBe(7n);
  });

  test('falls back on the legal leave default', () => {
    expect(
      getFrReferenceWorkEntryType({ referenceWorkEntryTypeId: null, defaultWorkEntryTypeId: 9n }),
    ).toBe(9n);
  });

  test('without either type Odoo raises ValidationError, here a FrenchLeaveError', () => {
    let error: unknown;
    try {
      getFrReferenceWorkEntryType({ referenceWorkEntryTypeId: null, defaultWorkEntryTypeId: null });
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(FrenchLeaveError);
    expect((error as FrenchLeaveError).code).toBe('missing-reference-work-entry-type');
    expect((error as FrenchLeaveError).message).toBe(MISSING_REFERENCE_WORK_ENTRY_TYPE_ERROR);
    expect(MISSING_REFERENCE_WORK_ENTRY_TYPE_ERROR).toBe(
      'You must first define a reference time type for the company.',
    );
  });
});
