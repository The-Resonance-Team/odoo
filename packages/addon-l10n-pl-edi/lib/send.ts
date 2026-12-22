// Pure port of the send-side decisions of Odoo 20's l10n_pl_edi.
//
// Sources:
//   odoo-old/addons/l10n_pl_edi/models/account_move.py:64-73
//     _l10n_pl_edi_check_mandatory_fields
//   odoo-old/addons/l10n_pl_edi/models/account_move_send.py:15-39
//     _get_all_extra_edis / _get_alerts
//   odoo-old/addons/l10n_pl_edi/models/account_move_send.py:41-161
//     _call_web_service_before_invoice_pdf_render (candidate, future date,
//     error shape) and _l10n_pl_edi_try_status_fetch_from_ksef (warning)
//   odoo-old/addons/l10n_pl_edi/models/res_config_settings.py:104-114
//     _l10n_pl_edi_ksef_authenticate (input checks)

/** The KSeF extra EDI declaration (_get_all_extra_edis, account_move_send.py:17-26). */
export const PL_KSEF_EXTRA_EDI = {
  key: 'pl_ksef',
  label: 'by KSeF (e-Faktura)',
  help: 'Send the electronic invoice to the Polish National e-Invoicing System (KSeF).',
} as const;

/** is_applicable (account_move_send.py:20-23): Polish company with KSeF enabled. */
export function isPlKsefApplicable(input: {
  readonly companyCountryCode: string | null;
  readonly register: boolean;
}): boolean {
  return input.companyCountryCode === 'PL' && input.register;
}

export interface MandatoryFieldError {
  readonly message: string;
}

/**
 * _l10n_pl_edi_check_mandatory_fields (account_move.py:64-73): VAT and a
 * complete company address are required; the messages keep Odoo's newline.
 */
export function checkMandatoryCompanyFields(input: {
  readonly hasVat: boolean;
  readonly countryCode: string | null;
  readonly street: string | null;
  readonly city: string | null;
}): Record<string, MandatoryFieldError> {
  const errors: Record<string, MandatoryFieldError> = {};
  if (!input.hasVat) {
    errors.vat_missing = { message: 'You must have a VAT number to be able to issue e-invoices\n' };
  }
  if (!input.countryCode || !input.street || !input.city) {
    errors.address_problem = { message: 'Please complete the address of your company\n' };
  }
  return errors;
}

/** is_ksef (account_move_send.py:51-52): the box is checked and no status exists yet. */
export function isKsefSendCandidate(input: {
  readonly extraEdis: readonly string[];
  readonly status: string | null;
}): boolean {
  return input.extraEdis.includes('pl_ksef') && !input.status;
}

/** The future-dated skip (account_move_send.py:78,86-88). ISO dates compare as strings. */
export function isFutureDated(invoiceDate: string | null, today: string): boolean {
  return Boolean(invoiceDate) && (invoiceDate as string) > today;
}

export interface KsefSendError {
  readonly error_title: string;
  readonly errors: readonly string[];
}

/** set_error (account_move_send.py:44-49): the error shape stored per move. */
export function ksefSendError(errorMessage: string): KsefSendError {
  return {
    error_title: 'Error when sending invoices to the KSeF',
    errors: [errorMessage],
  };
}

/** The warning of a failed post-send status check (account_move_send.py:152-161). */
export function ksefStatusFetchWarning(): KsefSendError {
  return {
    error_title: 'Warning: KSeF status check failed',
    errors: [
      "The invoice was successfully sent to KSeF but the status check failed and will be retried later, 'Check Sending' to retry immediately.",
    ],
  };
}

export interface KsefAuthenticationError {
  readonly code: 'vat' | 'certificate' | 'private-key';
  readonly message: string;
}

/**
 * The input checks of _l10n_pl_edi_ksef_authenticate
 * (res_config_settings.py:104-114): Polish VAT, then a certificate, then its
 * private key. The REST/XAdES flow that follows is out of scope.
 */
export function ksefAuthenticationError(input: {
  readonly vat: string | null;
  readonly hasCertificate: boolean;
  readonly hasPrivateKey: boolean;
  readonly certificateName?: string | null;
}): KsefAuthenticationError | null {
  if (!input.vat || !input.vat.startsWith('PL')) {
    return { code: 'vat', message: 'A polish VAT number must be set on your company.' };
  }
  if (!input.hasCertificate) {
    return {
      code: 'certificate',
      message: 'Please set up a valid KSeF Certificate, with its Private Key set',
    };
  }
  if (!input.hasPrivateKey) {
    return {
      code: 'private-key',
      message: `The selected certificate record (${input.certificateName ?? ''}) is missing a private key.`,
    };
  }
  return null;
}
