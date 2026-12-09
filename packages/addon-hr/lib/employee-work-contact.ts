// Pure ports of the hr.employee work-contact compute and inverse.
// Source: odoo-old/addons/hr/models/hr_employee.py:1217-1235 and :1247-1284.
// Odoo cases: odoo-old/addons/hr/tests/test_hr_employee.py
// (test_user_contact_phone_sync, test_change_work_email_after_removing_user,
// test_employee_update_work_contact_id).

export interface WorkContactDetailsValues {
  readonly hasWorkContact: boolean;
  /** len(work_contact_id.employee_ids). */
  readonly contactEmployeeCount: number;
  readonly contactPhone?: string | null;
  readonly contactEmail?: string | null;
}

export interface WorkContactDetails {
  readonly workPhone: string | null;
  readonly workEmail: string | null;
}

/**
 * _compute_work_contact_details (hr_employee.py:1247-1254): work phone and
 * email follow the work contact when that partner belongs to at most one
 * employee; otherwise the fields are left untouched (null result).
 */
export function computeWorkContactDetails(
  values: WorkContactDetailsValues,
): WorkContactDetails | null {
  if (!values.hasWorkContact || values.contactEmployeeCount > 1) return null;
  return {
    workPhone: values.contactPhone ?? null,
    workEmail: values.contactEmail ?? null,
  };
}

export interface WorkContactWriteValues {
  readonly hasWorkContact: boolean;
  /** len(work_contact_id.employee_ids). */
  readonly contactEmployeeCount: number;
  readonly contactEmail?: string | null;
  readonly contactPhone?: string | null;
  readonly workEmail?: string | null;
  readonly privateEmail?: string | null;
  readonly workPhone?: string | null;
  readonly hasUser: boolean;
  /** Whether the work contact already has users. */
  readonly contactHasUsers: boolean;
}

export interface WorkContactWrite {
  /** The employee is queued for _create_work_contacts. */
  readonly createWorkContact: boolean;
  /** The values written on the work contact, null when nothing is written. */
  readonly partnerUpdate: {
    readonly email?: string | null;
    readonly phone?: string | null;
  } | null;
}

/** Odoo stores an empty Char as False; the port uses null for it. */
function odooChar(value: string | null | undefined): string | null {
  return value ? value : null;
}

/**
 * _inverse_work_contact_details (hr_employee.py:1255-1284): without a work
 * contact the employee is queued for _create_work_contacts; otherwise the
 * contact is updated only when it belongs to at most one employee, only with
 * the values that differ (email is work_email or private_email), and never
 * when the employee has no user but the contact already has one. The write,
 * sudo and partner creation are the caller's.
 */
export function computeWorkContactWrite(values: WorkContactWriteValues): WorkContactWrite {
  if (!values.hasWorkContact) {
    return { createWorkContact: true, partnerUpdate: null };
  }
  if (values.contactEmployeeCount > 1) {
    return { createWorkContact: false, partnerUpdate: null };
  }
  const email = odooChar(values.workEmail) ?? odooChar(values.privateEmail);
  const phone = odooChar(values.workPhone);
  const partnerUpdate: { email?: string | null; phone?: string | null } = {};
  if (odooChar(values.contactEmail) !== email) partnerUpdate.email = email;
  if (odooChar(values.contactPhone) !== phone) partnerUpdate.phone = phone;
  if (Object.keys(partnerUpdate).length === 0) {
    return { createWorkContact: false, partnerUpdate: null };
  }
  if (!values.hasUser && values.contactHasUsers) {
    return { createWorkContact: false, partnerUpdate: null };
  }
  return { createWorkContact: false, partnerUpdate };
}

export interface WorkContactCreationValues {
  readonly name: string | null;
  readonly workEmail: string | null;
  readonly workPhone: string | null;
  readonly companyId: bigint | null;
}

/**
 * The partner values built by _create_work_contacts (hr_employee.py:1229-1233).
 * The image is out of scope; creating and linking the partner is the caller's.
 */
export function computeWorkContactCreationValues(values: {
  readonly name?: string | null;
  readonly workEmail?: string | null;
  readonly workPhone?: string | null;
  readonly companyId: bigint | null;
}): WorkContactCreationValues {
  return {
    name: values.name ?? null,
    workEmail: values.workEmail ?? null,
    workPhone: values.workPhone ?? null,
    companyId: values.companyId,
  };
}

/**
 * _create_work_contacts (hr_employee.py:1225-1226): the method raises when any
 * employee already has a work contact. Returns Odoo's message or null.
 */
export function checkWorkContactCreation(hasWorkContact: readonly boolean[]): string | null {
  return hasWorkContact.some(Boolean) ? 'Some employee already has a work contact' : null;
}
