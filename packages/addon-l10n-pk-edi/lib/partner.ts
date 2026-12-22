// FBR registration status of partners and companies.
// Source: odoo-old/addons/l10n_pk_edi/models/res_partner.py and
// odoo-old/addons/l10n_pk_edi/models/res_company.py at Odoo 20 commit 67611077d3ee.
// The IAP call is out of scope: the response is passed in, and a UserError is
// returned as an error message instead of raised.

import { pyStr, pyTruthy } from './py';

export type PkFbrCustomerStatus = 'not_checked' | 'registered' | 'unregistered';

// Odoo reads `error.get('message', "Unknown error")`: the default applies only when
// the key is absent, so an explicit None or '' is kept and stringified like Python.
function errorMessage(message: string | null | undefined): string {
  return message === undefined ? 'Unknown error' : pyStr(message);
}

/** The subset of an IAP registration response these decisions read. */
export interface PkRegistrationResponse {
  readonly REGISTRATION_TYPE?: string | null;
  readonly error?: { readonly message?: string | null } | null;
}

/**
 * button_check_fbr_customer_registration mapping (models/res_partner.py:89-92):
 * the lowercased FBR registration type when it is 'registered' or
 * 'unregistered', 'not_checked' otherwise.
 */
export function fbrCustomerStatusFromRegistrationType(
  registrationType: string | null | undefined,
): PkFbrCustomerStatus {
  const regType = String(registrationType ?? '').toLowerCase();
  return regType === 'registered' || regType === 'unregistered' ? regType : 'not_checked';
}

export interface PkCustomerCheckInput {
  /** `partner.vat`. */
  readonly vat: string | false | null;
  /** The registration call's result, or null when no token is configured (Odoo returns None). */
  readonly response: PkRegistrationResponse | null;
}

export interface PkCustomerCheckResult {
  /** The status to write, or null when Odoo raises before writing. */
  readonly status: PkFbrCustomerStatus | null;
  /** Odoo's UserError message, or null. */
  readonly error: string | null;
}

/**
 * button_check_fbr_customer_registration (models/res_partner.py:78-94): no VAT
 * or no response leaves 'not_checked'; an error response raises 'Unknown
 * error' as the fallback message; otherwise the FBR type is mapped.
 */
export function checkFbrCustomerStatus(input: PkCustomerCheckInput): PkCustomerCheckResult {
  if (!input.vat) {
    return { status: 'not_checked', error: null };
  }
  const response = input.response;
  if (!response) {
    return { status: 'not_checked', error: null };
  }
  if (pyTruthy(response.error)) {
    return { status: null, error: errorMessage(response.error?.message) };
  }
  return {
    status: fbrCustomerStatusFromRegistrationType(response.REGISTRATION_TYPE),
    error: null,
  };
}

export interface PkVatRegistrationResult {
  readonly registered: boolean;
  readonly error: string | null;
}

/**
 * _l10n_pk_edi_check_vat_registered (models/res_company.py:66-80): an error
 * response raises its message (fallback 'Unknown error'), otherwise FBR
 * registered the business when REGISTRATION_TYPE is 'registered'
 * (case-insensitive).
 */
export function checkVatRegistration(response: PkRegistrationResponse): PkVatRegistrationResult {
  if (pyTruthy(response.error)) {
    return { registered: false, error: errorMessage(response.error?.message) };
  }
  return {
    registered: String(response.REGISTRATION_TYPE ?? '').toLowerCase() === 'registered',
    error: null,
  };
}
