// Pure ZATCA API constants and response decisions.
// Source: odoo-old/addons/l10n_sa_edi/models/account_journal.py
//   ZATCA_API_URLS                     :19-31
//   SANDBOX_AUTH                       :33-42
//   ERROR_MESSAGE                      :44
//   _l10n_sa_ready_to_submit_einvoices  :96-104
//   _l10n_sa_csr_required_fields        :106-108
//   _l10n_sa_get_csid_error             :132-151
//   _l10n_sa_get_production_CSID        :216-256
//   _l10n_sa_edi_create_new_chain       :383-390
//   _l10n_sa_get_api_clearance_url      :495-499
//   _l10n_sa_api_get_pcsid              :537-559
//   _l10n_sa_is_successful_response     :561-566
//   _l10n_sa_prepare_error_vals         :568-577
//   _l10n_sa_get_response_for_bad_request :579-597
//   _l10n_sa_call_api                  :599-638
//   _l10n_sa_api_headers               :640-648
//   _l10n_sa_authorization_header      :650-656
// and odoo-old/addons/l10n_sa_edi/wizard/l10n_sa_edi_otp_wizard.py:17-28

export const ZATCA_API_URLS = {
  sandbox: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/developer-portal/',
  preprod: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/simulation/',
  prod: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/core/',
  apis: {
    ccsid: 'compliance',
    pcsid: 'production/csids',
    compliance: 'compliance/invoices',
    reporting: 'invoices/reporting/single',
    clearance: 'invoices/clearance/single',
  },
} as const;

/** Shared sandbox credentials from Odoo (only used against the ZATCA sandbox). */
export const SANDBOX_AUTH = {
  binarySecurityToken:
    'TUlJRDFEQ0NBM21nQXdJQkFnSVRid0FBZTNVQVlWVTM0SS8rNVFBQkFBQjdkVEFLQmdncWhrak9QUVFEQWpCak1SVXdFd1lLQ1pJbWlaUHlMR1FCR1JZRmJHOWpZV3d4RXpBUkJnb0praWFKay9Jc1pBRVpGZ05uYjNZeEZ6QVZCZ29Ka2lhSmsvSXNaQUVaRmdkbGVIUm5ZWHAwTVJ3d0dnWURWUVFERXhOVVUxcEZTVTVXVDBsRFJTMVRkV0pEUVMweE1CNFhEVEl5TURZeE1qRTNOREExTWxvWERUSTBNRFl4TVRFM05EQTFNbG93U1RFTE1Ba0dBMVVFQmhNQ1UwRXhEakFNQmdOVkJBb1RCV0ZuYVd4bE1SWXdGQVlEVlFRTEV3MW9ZWGxoSUhsaFoyaHRiM1Z5TVJJd0VBWURWUVFERXdreE1qY3VNQzR3TGpFd1ZqQVFCZ2NxaGtqT1BRSUJCZ1VyZ1FRQUNnTkNBQVRUQUs5bHJUVmtvOXJrcTZaWWNjOUhEUlpQNGI5UzR6QTRLbTdZWEorc25UVmhMa3pVMEhzbVNYOVVuOGpEaFJUT0hES2FmdDhDL3V1VVk5MzR2dU1ObzRJQ0p6Q0NBaU13Z1lnR0ExVWRFUVNCZ0RCK3BId3dlakViTUJrR0ExVUVCQXdTTVMxb1lYbGhmREl0TWpNMGZETXRNVEV5TVI4d0hRWUtDWkltaVpQeUxHUUJBUXdQTXpBd01EYzFOVGc0TnpBd01EQXpNUTB3Q3dZRFZRUU1EQVF4TVRBd01SRXdEd1lEVlFRYURBaGFZWFJqWVNBeE1qRVlNQllHQTFVRUR3d1BSbTl2WkNCQ2RYTnphVzVsYzNNek1CMEdBMVVkRGdRV0JCU2dtSVdENmJQZmJiS2ttVHdPSlJYdkliSDlIakFmQmdOVkhTTUVHREFXZ0JSMllJejdCcUNzWjFjMW5jK2FyS2NybVRXMUx6Qk9CZ05WSFI4RVJ6QkZNRU9nUWFBL2hqMW9kSFJ3T2k4dmRITjBZM0pzTG5waGRHTmhMbWR2ZGk1ellTOURaWEowUlc1eWIyeHNMMVJUV2tWSlRsWlBTVU5GTFZOMVlrTkJMVEV1WTNKc01JR3RCZ2dyQmdFRkJRY0JBUVNCb0RDQm5UQnVCZ2dyQmdFRkJRY3dBWVppYUhSMGNEb3ZMM1J6ZEdOeWJDNTZZWFJqWVM1bmIzWXVjMkV2UTJWeWRFVnVjbTlzYkM5VVUxcEZhVzUyYjJsalpWTkRRVEV1WlhoMFoyRjZkQzVuYjNZdWJHOWpZV3hmVkZOYVJVbE9WazlKUTBVdFUzVmlRMEV0TVNneEtTNWpjblF3S3dZSUt3WUJCUVVITUFHR0gyaDBkSEE2THk5MGMzUmpjbXd1ZW1GMFkyRXVaMjkyTG5OaEwyOWpjM0F3RGdZRFZSMFBBUUgvQkFRREFnZUFNQjBHQTFVZEpRUVdNQlFHQ0NzR0FRVUZCd01DQmdnckJnRUZCUWNEQXpBbkJna3JCZ0VFQVlJM0ZRb0VHakFZTUFvR0NDc0dBUVVGQndNQ01Bb0dDQ3NHQVFVRkJ3TURNQW9HQ0NxR1NNNDlCQU1DQTBrQU1FWUNJUUNWd0RNY3E2UE8rTWNtc0JYVXovdjFHZGhHcDdycVNhMkF4VEtTdjgzOElBSWhBT0JOREJ0OSszRFNsaWpvVmZ4enJkRGg1MjhXQzM3c21FZG9HV1ZyU3BHMQ==',
  secret: 'Xlj15LyMCgSC66ObnEO/qVPfhSbs3kDTjWnGheYhfSs=',
} as const;

export const ERROR_MESSAGE = 'Something went wrong. Please onboard the journal again.';

/** The compliance-check fixture names of _l10n_sa_get_compliance_files (account_journal.py:258-270). */
export const COMPLIANCE_FILES = [
  'standard/invoice.xml',
  'standard/credit.xml',
  'standard/debit.xml',
  'simplified/invoice.xml',
  'simplified/credit.xml',
  'simplified/debit.xml',
] as const;

/** A 303 response means the wrong endpoint was called (account_journal.py:625-626). */
export const MIXED_UP_CLEARANCE_REPORTING_MESSAGE =
  'Clearance and reporting seem to have been mixed up. ';

/** A non-JSON ZATCA response (account_journal.py:632-633). */
export const JSON_DECODE_ERROR = 'JSON response from ZATCA could not be decoded';

/** _l10n_sa_ready_to_submit_einvoices (account_journal.py:96-104): a production CSID exists. */
export function readyToSubmitEInvoices(productionCsidJson: string | null | undefined): boolean {
  return Boolean(productionCsidJson);
}

/** _l10n_sa_csr_required_fields (account_journal.py:106-108). */
export const CSR_REQUIRED_FIELDS = [
  'l10n_sa_private_key_id',
  'vat',
  'name',
  'city',
  'country_id',
  'state_id',
  'street',
] as const;

export interface CsidRef {
  readonly error?: string | null;
  readonly errors?: readonly (string | { readonly message?: string | null })[] | null;
  readonly type?: string | null;
  readonly status?: string | null;
  readonly message?: string | null;
  readonly binarySecurityToken?: string | null;
}

export const UNKNOWN_CSID_ERROR = 'Unknown response returned from ZATCA. Please check the logs.';

/**
 * _l10n_sa_get_csid_error (account_journal.py:132-151): the first error field
 * wins, then the errors list joined with a leading break, then an error
 * type/status, and finally a response without a security token.
 */
export function csidError(csid: CsidRef): string {
  if (csid.error) {
    return csid.error;
  }
  if (csid.errors && csid.errors.length) {
    return (
      ' <br/>' +
      csid.errors
        .map((error) => (typeof error === 'string' ? error : (error.message ?? '')))
        .join(' <br/>- ')
    );
  }
  const type = (csid.type ?? '').toLowerCase();
  const status = (csid.status ?? '').toLowerCase();
  if (type === 'error' || status === 'error') {
    return csid.message || UNKNOWN_CSID_ERROR;
  }
  if (!csid.binarySecurityToken) {
    return UNKNOWN_CSID_ERROR;
  }
  return '';
}

export interface PreparedError {
  readonly error: string | null | undefined;
  readonly blockingLevel?: 'warning' | 'error';
  readonly excepted?: boolean;
  readonly jsonErrors?: unknown;
  readonly statusCode?: number;
}

/** _l10n_sa_prepare_error_vals (account_journal.py:568-577). */
export function prepareErrorVals(
  error: string | null | undefined,
  options: { readonly warning?: boolean } & Omit<PreparedError, 'error'> = {},
): PreparedError {
  const { warning, ...rest } = options;
  const warningVals: Partial<PreparedError> = warning
    ? { blockingLevel: 'warning', excepted: true }
    : {};
  return { error, ...warningVals, ...rest };
}

export interface BadRequestInput {
  readonly statusCode: number;
  readonly reason?: string | null;
  readonly data: {
    readonly validationResults?: {
      readonly errorMessages?: readonly unknown[] | null;
    } | null;
    readonly errors?: readonly (string | { readonly message?: string | null })[] | null;
    readonly error?: string | null;
  };
}

/**
 * _l10n_sa_get_response_for_bad_request (account_journal.py:579-597): a
 * validation-results response is a blocking error (the whole payload is kept
 * when it carries error messages, the HTTP reason otherwise); an errors list
 * is joined; otherwise the response error is returned.
 */
export function badRequestError(input: BadRequestInput): PreparedError {
  const { data } = input;
  if (data.validationResults) {
    const prefix = `<b>[${input.statusCode}]</b>`;
    if (data.validationResults.errorMessages) {
      return prepareErrorVals(prefix + 'Invoice submission to ZATCA returned errors', {
        blockingLevel: 'error',
        jsonErrors: data,
      });
    }
    return prepareErrorVals(prefix + (input.reason ?? ''), { blockingLevel: 'error' });
  }
  let error = '';
  if (data.errors && data.errors.length) {
    const messages = data.errors.map((entry) =>
      typeof entry === 'string' ? entry : (entry.message ?? ''),
    );
    error = messages.map((message) => `\n\t- ${message}`).join('');
  }
  return prepareErrorVals(error || data.error);
}

/** _l10n_sa_is_successful_response (account_journal.py:561-566): a 409 is a success needing no retry. */
export function isSuccessfulResponse(response: {
  readonly ok: boolean;
  readonly statusCode: number;
}): boolean {
  return response.ok || response.statusCode === 409;
}

/** _l10n_sa_get_api_clearance_url (account_journal.py:495-499). */
export function clearanceUrl(invoiceType: string | null | undefined): 'reporting' | 'clearance' {
  return invoiceType === 'simplified' ? 'reporting' : 'clearance';
}

/** urljoin of the ZATCA base URL and an API path. */
export function joinZatcaUrl(
  apiMode: keyof Omit<typeof ZATCA_API_URLS, 'apis'>,
  requestUrl: string,
): string {
  return new URL(requestUrl, ZATCA_API_URLS[apiMode]).toString();
}

export interface ChainSequenceVals {
  readonly name: string;
  readonly code: string;
  readonly implementation: 'no_gap';
}

/** _l10n_sa_edi_create_new_chain (account_journal.py:383-390). */
export function chainSequenceVals(journal: {
  readonly id: number;
  readonly name: string;
}): ChainSequenceVals {
  return {
    name: `ZATCA journal entry sequence for Journal ${journal.name} (id: ${journal.id})`,
    code: `l10n_sa_edi.account.move.${journal.id}`,
    implementation: 'no_gap',
  };
}

/** Base headers of every ZATCA call (account_journal.py:640-648). */
export function apiHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'Accept-Language': 'en',
    'Accept-Version': 'V2',
  };
}

/** _l10n_sa_authorization_header (account_journal.py:650-656): Basic base64(token:secret). */
export function authorizationHeader(csid: {
  readonly binarySecurityToken: string;
  readonly secret: string;
}): string {
  return `Basic ${Buffer.from(`${csid.binarySecurityToken}:${csid.secret}`).toString('base64')}`;
}
