// Pure port of the French applicability predicate.
// Source: odoo-old/addons/l10n_fr_hr_holidays/models/hr_leave.py
//   _l10n_fr_leave_applies :17-28
// Every recordset read is a plain input; the company reference work entry type
// is resolved first (res_company.py:19-26, see reference-work-entry-type.ts).

/** One hr.leave reduced to what `_l10n_fr_leave_applies` reads. */
export interface FrenchLeaveAppliesInput {
  /** `employee_id` is set. */
  readonly hasEmployee: boolean;
  /** `company_id.country_id.code`. */
  readonly companyCountryCode: string | null;
  /** `resource_calendar_id._is_flexible()`. */
  readonly employeeCalendarIsFlexible: boolean;
  readonly employeeCalendarId: bigint | null;
  readonly companyCalendarId: bigint | null;
  /** `work_entry_type_id`. */
  readonly workEntryTypeId: bigint | null;
  /** `company_id._get_fr_reference_work_entry_type()`, already resolved. */
  readonly referenceWorkEntryTypeId: bigint | null;
}

/**
 * `_l10n_fr_leave_applies` (hr_leave.py:17-28): the French rules apply only to
 * a leave of one employee in a French company, on a non-flexible schedule that
 * differs from the company's, with the company's reference time type. Odoo's
 * reference getter may raise before the comparison; a null reference never
 * matches here.
 */
export function l10nFrLeaveApplies(input: FrenchLeaveAppliesInput): boolean {
  return (
    input.hasEmployee &&
    input.companyCountryCode === 'FR' &&
    !input.employeeCalendarIsFlexible &&
    input.employeeCalendarId !== input.companyCalendarId &&
    input.referenceWorkEntryTypeId !== null &&
    input.workEntryTypeId === input.referenceWorkEntryTypeId
  );
}
