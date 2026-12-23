// The validation errors the l10n_rs_edi partner constraints raise.
// Source: odoo-old/addons/l10n_rs_edi/models/res_partner.py
//   _check_l10n_rs_edi_public_funds      :19-24 (ValidationError)
//   _check_l10n_rs_edi_registration_number :26-31 (ValidationError)
// The message text is the English source text; callers translate it.

export type RsEdiErrorCode = 'public-funds-id' | 'registration-number';

export class RsEdiError extends Error {
  readonly code: RsEdiErrorCode;

  constructor(code: RsEdiErrorCode, message: string) {
    super(message);
    this.name = 'RsEdiError';
    this.code = code;
  }
}

/** The translated message of res_partner.py:24. */
export const PUBLIC_FUNDS_ID_ERROR = 'Public Funds ID(JBKJS) must be exactly five digits';

/** The translated message of res_partner.py:31. */
export const REGISTRATION_NUMBER_ERROR = 'Customer identification number should be 8 or 13 digits';

/**
 * _check_l10n_rs_edi_public_funds (res_partner.py:19-24): an empty value is
 * valid; otherwise it must be at least five characters and all digits. The
 * field's `size=5` is a UI limit, not part of this check, so longer values
 * pass exactly as in Odoo.
 */
export function validatePublicFundsId(publicFundsId: string | null | undefined): void {
  if (publicFundsId && (publicFundsId.length < 5 || !/^\d+$/.test(publicFundsId))) {
    throw new RsEdiError('public-funds-id', PUBLIC_FUNDS_ID_ERROR);
  }
}

/**
 * _check_l10n_rs_edi_registration_number (res_partner.py:26-31): an empty
 * value is valid; otherwise it must be exactly 8 or 13 digits.
 */
export function validateRegistrationNumber(registrationNumber: string | null | undefined): void {
  if (
    registrationNumber &&
    (![8, 13].includes(registrationNumber.length) || !/^\d+$/.test(registrationNumber))
  ) {
    throw new RsEdiError('registration-number', REGISTRATION_NUMBER_ERROR);
  }
}
