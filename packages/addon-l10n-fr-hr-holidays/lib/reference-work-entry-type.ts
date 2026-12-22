// Pure port of the company reference work entry type.
// Source: odoo-old/addons/l10n_fr_hr_holidays/models/res_company.py
//   _default_work_entry_type_id :11-12
//   _get_fr_reference_work_entry_type :19-26
// The `env.ref('hr_work_entry.fr_work_entry_type_legal_leave')` lookup is the
// caller's: its result is the defaultWorkEntryTypeId input.

import { FrenchLeaveError, MISSING_REFERENCE_WORK_ENTRY_TYPE_ERROR } from './errors';

export interface FrenchReferenceWorkEntryTypeInput {
  /** `company.l10n_fr_reference_work_entry_type`. */
  readonly referenceWorkEntryTypeId: bigint | null;
  /** `_default_work_entry_type_id()`, resolved from the xmlid or null. */
  readonly defaultWorkEntryTypeId: bigint | null;
}

/**
 * `_get_fr_reference_work_entry_type` (res_company.py:19-26): the configured
 * reference type, else the legal leave default; without either Odoo raises
 * ValidationError, here a FrenchLeaveError with the same message.
 */
export function getFrReferenceWorkEntryType(input: FrenchReferenceWorkEntryTypeInput): bigint {
  if (input.referenceWorkEntryTypeId !== null) return input.referenceWorkEntryTypeId;
  if (input.defaultWorkEntryTypeId === null) {
    throw new FrenchLeaveError(
      'missing-reference-work-entry-type',
      MISSING_REFERENCE_WORK_ENTRY_TYPE_ERROR,
    );
  }
  return input.defaultWorkEntryTypeId;
}
