// Errors of the French time off ports.
// Source: odoo-old/addons/l10n_fr_hr_holidays/models/hr_leave.py (UserError)
// and models/res_company.py (ValidationError). Odoo raises; the port raises one
// typed error carrying the same English message.

/** Why a French time off computation cannot run. */
export type FrenchLeaveErrorCode = 'no-work-hours' | 'missing-reference-work-entry-type';

export class FrenchLeaveError extends Error {
  constructor(
    readonly code: FrenchLeaveErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'FrenchLeaveError';
  }
}

/** hr_leave.py:37-38. */
export const NO_WORK_HOURS_ERROR =
  "An employee can't take paid time off in a period without any work hours.";

/** res_company.py:23-24. */
export const MISSING_REFERENCE_WORK_ENTRY_TYPE_ERROR =
  'You must first define a reference time type for the company.';
