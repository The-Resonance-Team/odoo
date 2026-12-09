// Pure ports of the hr.employee company, work-location and work-address
// computes. Source: odoo-old/addons/hr/models/hr_version.py:202-254 (fields
// hr.employee inherits through _inherits) and hr_employee.py:2423-2429 for
// the company-change onchange.
// Odoo case: odoo-old/addons/hr/tests/test_hr_version.py
// test_work_address_follows_work_location.

export interface VersionCompanyValues {
  /** The version's current company_id. */
  readonly versionCompanyId: bigint | null;
  /** Whether the version is linked to an employee. */
  readonly hasEmployee: boolean;
  /** employee_id.company_id. */
  readonly employeeCompanyId: bigint | null;
}

/**
 * _compute_company_id (hr_version.py:202-206): a version's company is its
 * employee's company. Without an employee the stored value is left as is.
 */
export function computeVersionCompanyId(values: VersionCompanyValues): bigint | null {
  return values.hasEmployee ? values.employeeCompanyId : values.versionCompanyId;
}

export interface WorkLocationValues {
  /** The version's current work_location_id. */
  readonly currentWorkLocationId: bigint | null;
  /** current work_location_id.company_id. */
  readonly currentWorkLocationCompanyId: bigint | null;
  /** The version's company_id. */
  readonly companyId: bigint | null;
  /** company_id.parent_ids: the company and its ancestors (res_company.py:191-196). */
  readonly companyParentIds: readonly bigint[];
  /** Whether the user may read hr.work.location. */
  readonly hasWorkLocationReadAccess: boolean;
  /** The office work locations found in the company's parent companies. */
  readonly officeWorkLocationIds: readonly bigint[];
}

/**
 * _compute_work_location_id (hr_version.py:217-228): an existing work
 * location is kept when it belongs to the company or one of its parents;
 * otherwise the only office location of those companies is selected, and
 * none when there is not exactly one or the user cannot read them. The
 * search and the access check are the caller's.
 */
export function computeWorkLocationId(values: WorkLocationValues): bigint | null {
  if (
    values.currentWorkLocationId !== null &&
    values.currentWorkLocationCompanyId !== null &&
    values.companyParentIds.includes(values.currentWorkLocationCompanyId)
  ) {
    return values.currentWorkLocationId;
  }
  if (values.companyId === null || !values.hasWorkLocationReadAccess) return null;
  return values.officeWorkLocationIds.length === 1 ? values.officeWorkLocationIds[0] : null;
}

export interface AddressValues {
  /** work_location_id.address_id. */
  readonly workLocationAddressId: bigint | null;
  /** (company_id or env.company).partner_id.address_get(['default'])['default']. */
  readonly defaultAddressId: bigint | null;
}

/**
 * _compute_address_id (hr_version.py:208-215): the work location's address,
 * or the company's default address without one. The address_get query behind
 * the default is the caller's; addon-base formats the selected partner address.
 */
export function computeVersionAddressId(values: AddressValues): bigint | null {
  return values.workLocationAddressId || values.defaultAddressId;
}

export interface CountryStateValues {
  readonly privateCountryId: bigint | null;
  /** res.country.state ids per country. */
  readonly stateIdsByCountryId: ReadonlyMap<bigint, readonly bigint[]>;
  /** res.country.state.search([]) ids. */
  readonly allStateIds: readonly bigint[];
}

/**
 * _compute_allowed_country_state_ids (hr_version.py:246-254): the private
 * country's states, or every state when there is no private country. The
 * country search is the caller's.
 */
export function computeAllowedCountryStateIds(values: CountryStateValues): bigint[] {
  if (values.privateCountryId === null) return [...values.allStateIds];
  return [...(values.stateIdsByCountryId.get(values.privateCountryId) ?? [])];
}

export interface CompanyChangeWarning {
  readonly title: string;
  readonly message: string;
}

/**
 * _onchange_company_id (hr_employee.py:2423-2429): changing the company of an
 * existing employee only warns; the onchange returns no warning for a new
 * record. The message is the English source text; translation is the caller's.
 */
export function checkCompanyChange(input: {
  readonly isNewRecord: boolean;
}): CompanyChangeWarning | null {
  if (input.isNewRecord) return null;
  return {
    title: 'Warning',
    message:
      'To avoid multi company issues (losing the access to your previous contracts, leaves, ...), you should create another employee in the new company instead.',
  };
}
