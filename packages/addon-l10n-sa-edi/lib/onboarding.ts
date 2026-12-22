// Pure ZATCA certificate/onboarding decisions, split from the API helpers.
// Source: odoo-old/addons/l10n_sa_edi/models/account_journal.py
//   _l10n_sa_get_production_CSID      :216-256
//   _l10n_sa_api_get_pcsid           :537-559
//   _l10n_sa_api_get_compliance_CSID :415-430
//   _l10n_sa_run_compliance_checks   :282-283
// and odoo-old/addons/l10n_sa_edi/wizard/l10n_sa_edi_otp_wizard.py:17-28

import { ERROR_MESSAGE } from './api';

export type ProductionCsidAction =
  | { readonly action: 'request' }
  | { readonly action: 'renew' }
  | { readonly action: 'error'; readonly message: string };

/**
 * _l10n_sa_get_production_CSID (account_journal.py:229-246): an existing
 * production CSID is renewed only once expired, otherwise Odoo refuses.
 */
export function productionCsidAction(input: {
  readonly hasProductionCsid: boolean;
  readonly validity: Date | null;
  readonly now: Date;
}): ProductionCsidAction {
  if (!input.hasProductionCsid) {
    return { action: 'request' };
  }
  if (input.validity && input.validity.getTime() < input.now.getTime()) {
    return { action: 'renew' };
  }
  return {
    action: 'error',
    message: `The Journal is valid until (${input.validity ? input.validity.toISOString() : 'null'}) and can only be renewed upon expiry.`,
  };
}

/** _l10n_sa_api_get_pcsid (account_journal.py:544-554): a stale certificate outside sandbox blocks. */
export function pcsidValidityError(certificateIsValid: boolean, apiMode: string): string | null {
  if (!certificateIsValid && apiMode !== 'sandbox') {
    return 'The Journal is not valid anymore. Please Renew it.';
  }
  return null;
}

/** The OTP guard of _l10n_sa_api_get_compliance_CSID (account_journal.py:419-421). */
export const INVALID_OTP_MESSAGE = 'The OTP is invalid. Please try again.';

/** The OTP guard and CSR precheck of _l10n_sa_api_get_compliance_CSID (account_journal.py:415-430). */
export function ccsidRequestError(input: {
  readonly otp: string | null | undefined;
  readonly hasCsr: boolean;
}): string | null {
  if (!input.otp) {
    return INVALID_OTP_MESSAGE;
  }
  if (!input.hasCsr) {
    return ERROR_MESSAGE;
  }
  return null;
}

/** The country guard of _l10n_sa_run_compliance_checks (account_journal.py:282-283). */
export function complianceCountryError(
  countryCode: string | null | undefined,
  companyName: string,
): string | null {
  if (countryCode !== 'SA') {
    return `Please change the (${companyName})'s country to Saudi Arabia and try again.`;
  }
  return null;
}

/** default_get of the OTP wizard (l10n_sa_edi_otp_wizard.py:17-21). */
export function otpDefault(apiMode: string, renewal: boolean): string | null {
  if (apiMode === 'sandbox') {
    return renewal ? '123456' : '123345';
  }
  return null;
}

export type OtpValidatePlan =
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'renew' }
  | { readonly kind: 'onboard' };

/** validate of the OTP wizard (l10n_sa_edi_otp_wizard.py:23-28). */
export function otpValidatePlan(otp: string | null | undefined, renewal: boolean): OtpValidatePlan {
  if (!otp) {
    return { kind: 'error', message: 'Please provide an OTP to complete the onboarding process' };
  }
  return { kind: renewal ? 'renew' : 'onboard' };
}
