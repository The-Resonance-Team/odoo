import { splitVat } from './nemhandel-identifiers';
import type { NemhandelEdiMode } from './nemhandel-participant';
import type { NemhandelProxyState } from './nemhandel-identifiers';

// Pure Nemhandel mode, company details and registration decisions from
// l10n_dk/models/res_company.py, account_edi_proxy_user.py and
// wizard/nemhandel_registration.py. No ORM: inputs are plain values.
// Sources:
//   res_company.py:95-99      _check_nemhandel_purchase_journal_id
//   res_company.py:105-115    _compute_nemhandel_purchase_journal_id
//   res_company.py:117-121    _compute_nemhandel_contact_email
//   res_company.py:143-146    _get_nemhandel_edi_mode
//   res_company.py:148-150    _get_nemhandel_webhook_endpoint
//   account_edi_proxy_user.py:485-495 _get_nemhandel_company_details
//   account_edi_proxy_user.py:497-509 _nemhandel_register_as_receiver
//   wizard/nemhandel_registration.py:57-61 _onchange_identifier_value

/** The ir.config_parameter key holding the default EDI mode. */
export const NEMHANDEL_EDI_MODE_PARAM = 'l10n_dk.edi.mode';

/**
 * _get_nemhandel_edi_mode (res_company.py:143-146): the EDI user's mode wins,
 * then the config parameter, then 'prod'.
 */
export function nemhandelEdiMode(input: {
  readonly ediUserMode: NemhandelEdiMode | null;
  readonly configParam: string | null;
}): NemhandelEdiMode {
  if (input.ediUserMode) return input.ediUserMode;
  if (
    input.configParam === 'demo' ||
    input.configParam === 'test' ||
    input.configParam === 'prod'
  ) {
    return input.configParam;
  }
  return 'prod';
}

/**
 * _get_nemhandel_webhook_endpoint (res_company.py:148-150): urljoin of the
 * base url and the absolute '/nemhandel/webhook' path.
 */
export function nemhandelWebhookEndpoint(baseUrl: string): string {
  return new URL('/nemhandel/webhook', baseUrl).toString();
}

export interface NemhandelCompanyDetails {
  readonly nemhandel_company_name: string;
  readonly nemhandel_company_cvr: string;
  readonly nemhandel_country_code: string;
  readonly nemhandel_phone_number: string | null;
  readonly nemhandel_contact_email: string | null;
  readonly nemhandel_webhook_endpoint: string;
  readonly nemhandel_webhook_token: string;
}

/**
 * _get_nemhandel_company_details (account_edi_proxy_user.py:485-495): the
 * registration payload. The CVR is the VAT number part of split_vat.
 */
export function nemhandelCompanyDetails(input: {
  readonly displayName: string;
  readonly vat: string | null;
  readonly countryCode: string;
  readonly phoneNumber: string | null;
  readonly contactEmail: string | null;
  readonly webhookEndpoint: string;
  readonly webhookToken: string;
}): NemhandelCompanyDetails {
  return {
    nemhandel_company_name: input.displayName,
    nemhandel_company_cvr: splitVat(input.vat).vatNumber,
    nemhandel_country_code: input.countryCode,
    nemhandel_phone_number: input.phoneNumber,
    nemhandel_contact_email: input.contactEmail,
    nemhandel_webhook_endpoint: input.webhookEndpoint,
    nemhandel_webhook_token: input.webhookToken,
  };
}

/**
 * _nemhandel_register_as_receiver (account_edi_proxy_user.py:504-509):
 * registering with a CVR endpoint requires the company VAT to carry the same
 * number. Returns the validation message, or null when they agree.
 */
export function nemhandelRegistrationCvrError(input: {
  readonly identifierType: string | null;
  readonly identifierValue: string | null;
  readonly companyVat: string | null;
}): string | null {
  const companyVatNumber = splitVat(input.companyVat).vatNumber;
  if (input.identifierType === '0184' && companyVatNumber !== (input.identifierValue ?? '')) {
    return 'If you try to register with your CVR, please make sure your company has the same VAT';
  }
  return null;
}

/**
 * _onchange_identifier_value (wizard/nemhandel_registration.py:57-61): the
 * endpoint value keeps only alphanumeric characters. Python's str.isalnum is
 * approximated with Unicode letters and numbers.
 */
export function sanitizeNemhandelIdentifier(value: string | null): string | null {
  if (!value) return value;
  return [...value].filter((char) => /[\p{L}\p{N}]/u.test(char)).join('');
}

/**
 * _compute_nemhandel_purchase_journal_id (res_company.py:105-115): when no
 * journal is set and the proxy state is neither not_registered nor rejected,
 * Odoo searches the first purchase journal of the company and flags it.
 */
export function nemhandelPurchaseJournalPlan(input: {
  readonly currentJournalId: number | null;
  readonly proxyState: NemhandelProxyState;
}): { readonly search: boolean; readonly markAsNemhandel: boolean } {
  if (
    input.currentJournalId === null &&
    input.proxyState !== 'not_registered' &&
    input.proxyState !== 'rejected'
  ) {
    return { search: true, markAsNemhandel: true };
  }
  return { search: false, markAsNemhandel: false };
}

/**
 * _check_nemhandel_purchase_journal_id (res_company.py:95-99): receiving
 * Nemhandel documents needs a purchase journal. Returns the message or null.
 */
export function nemhandelPurchaseJournalError(journalType: string | null): string | null {
  if (journalType && journalType !== 'purchase') {
    return 'A purchase journal must be used to receive Nemhandel documents.';
  }
  return null;
}

/**
 * _compute_nemhandel_contact_email (res_company.py:117-121): a missing
 * Nemhandel contact email falls back on the company email.
 */
export function nemhandelContactEmailDefault(input: {
  readonly current: string | null;
  readonly companyEmail: string | null;
}): string | null {
  return input.current ?? input.companyEmail;
}
