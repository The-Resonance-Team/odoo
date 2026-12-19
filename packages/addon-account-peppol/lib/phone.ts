// Pure port of the Odoo 20 account_peppol phone-number handling.
// Source: odoo-old/addons/account_peppol/models/res_company.py
//   _sanitize_peppol_phone_number  :114-136
//   _check_account_peppol_phone_number :160-164
//   _compute_account_peppol_phone_number :236-245
// The phonenumbers library is an external dependency and is not ported; the
// caller supplies its validity check.

/** The error text of _sanitize_peppol_phone_number (res_company.py:117-119). */
export const PEPPOL_PHONE_ERROR =
  'Please enter the mobile number in the correct international format.\n' +
  'For example: +32123456789, where +32 is the country code.';

export type PhoneSanitizeResult =
  | { readonly ok: true; readonly value: string | null }
  | { readonly ok: false; readonly error: string };

/**
 * _sanitize_peppol_phone_number (res_company.py:114-136): an empty number is
 * fine; otherwise it must start with '+' (added when missing) and pass the
 * caller's libphonenumber validity check. Odoo raises; the port returns.
 */
export function sanitizePeppolPhoneNumber(
  phoneNumber: string | null | undefined,
  isValidNumber: (e164: string) => boolean,
): PhoneSanitizeResult {
  if (!phoneNumber) {
    return { ok: true, value: null };
  }
  const normalized = phoneNumber.startsWith('+') ? phoneNumber : `+${phoneNumber}`;
  if (!isValidNumber(normalized)) {
    return { ok: false, error: PEPPOL_PHONE_ERROR };
  }
  return { ok: true, value: normalized };
}

/** _check_account_peppol_phone_number (res_company.py:160-164). */
export function checkAccountPeppolPhoneNumber(
  phoneNumber: string | null | undefined,
  isValidNumber: (e164: string) => boolean,
): string | null {
  if (!phoneNumber) {
    return null;
  }
  const result = sanitizePeppolPhoneNumber(phoneNumber, isValidNumber);
  return result.ok ? null : result.error;
}

/**
 * _compute_account_peppol_phone_number (res_company.py:236-245): keep the
 * current value, otherwise precompute the raw company phone only when it is a
 * valid Peppol number.
 */
export function computeAccountPeppolPhoneNumber(
  current: string | null | undefined,
  phone: string | null | undefined,
  isValidNumber: (e164: string) => boolean,
): string | null {
  if (current) {
    return current;
  }
  if (!phone) {
    return null;
  }
  return sanitizePeppolPhoneNumber(phone, isValidNumber).ok ? phone : null;
}
