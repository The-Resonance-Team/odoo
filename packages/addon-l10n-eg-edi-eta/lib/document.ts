// Port of the ETA document-type, export and send-applicability decisions and
// the access-token lifetime plan.
//
// Source: odoo-old/addons/l10n_eg_edi_eta/models/account_move.py:470-493,907-937.

/** `ETA_TOKEN_DEFAULT_LIFETIME` / `ETA_TOKEN_EXPIRY_MARGIN` (account_move.py:9-10). */
export const ETA_TOKEN_DEFAULT_LIFETIME = 3600;
export const ETA_TOKEN_EXPIRY_MARGIN = 300;

export interface EtaDocumentTypeInput {
  /** `move.move_type`: out_invoice, out_refund, in_refund, ... */
  readonly moveType: string;
  /** `debit_origin_id` is set (`account_debit_note`). */
  readonly isDebitNote?: boolean;
  /** `_l10n_eg_eta_is_export()`: the commercial partner is outside Egypt. */
  readonly isExport: boolean;
}

/**
 * `_get_l10n_eg_eta_document_type` (account_move.py:479-487): i for an
 * invoice, d for a debit note or an in_refund, c for a credit note, '' for
 * anything else, prefixed with e for an export document (ei / ec / ed).
 */
export function etaDocumentType(input: EtaDocumentTypeInput): string {
  let documentType =
    {
      out_invoice: input.isDebitNote ? 'd' : 'i',
      out_refund: 'c',
      in_refund: 'd',
    }[input.moveType] ?? '';
  if (input.isExport && documentType) documentType = `e${documentType}`;
  return documentType;
}

/**
 * `_l10n_eg_eta_is_export` (account_move.py:489-490): anything but an
 * Egyptian commercial partner, an unset country included.
 */
export function isEtaExport(countryCode: string | null | undefined): boolean {
  return countryCode !== 'EG';
}

/**
 * `_l10n_eg_eta_get_origin_move` (account_move.py:492-493): the reversed
 * entry for a credit note, else the debit origin for a debit note.
 */
export function etaOriginMove<T>(
  reversedEntryId: T | null | undefined,
  debitOriginId: T | null | undefined,
): T | null {
  return reversedEntryId || debitOriginId || null;
}

export type EtaApiMode = 'demo' | 'preproduction' | 'production';

export interface EtaApplicabilityInput {
  readonly apiMode: EtaApiMode | null | undefined;
  readonly countryCode: string | null | undefined;
  /** `move.state`. */
  readonly state: string;
  /** `l10n_eg_edi_submission_state`, or null/undefined when unset. */
  readonly submissionState: string | null | undefined;
}

/**
 * `_is_l10n_eg_edi_applicable(mode)` (account_move.py:470-477): the company is
 * in that mode, the move is an Egyptian posted invoice whose submission is
 * still to send or was rejected.
 */
export function isEtaApplicable(input: EtaApplicabilityInput, mode: EtaApiMode): boolean {
  return (
    input.apiMode === mode &&
    input.countryCode === 'EG' &&
    input.state === 'posted' &&
    (input.submissionState === 'to_send' || input.submissionState === 'rejected')
  );
}

/**
 * `int(data.get('expires_in', ETA_TOKEN_DEFAULT_LIFETIME))` with its
 * TypeError/ValueError fallback (account_move.py:926-930): a non-integer
 * value, a missing key and null all give the 3600 second default.
 */
export function parseTokenLifetime(value: unknown): number {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.trunc(value) : ETA_TOKEN_DEFAULT_LIFETIME;
  }
  if (typeof value === 'string' && /^\s*[+-]?\d+\s*$/.test(value)) return Number(value);
  return ETA_TOKEN_DEFAULT_LIFETIME;
}

/**
 * The expiry returned with the token (account_move.py:931-937): now plus the
 * lifetime less the 300 second margin, never negative.
 */
export function etaTokenExpiry(nowSeconds: number, expiresIn: number): number {
  return nowSeconds + Math.max(expiresIn - ETA_TOKEN_EXPIRY_MARGIN, 0);
}

export interface EtaSignableInput {
  readonly countryCode: string | null | undefined;
  readonly state: string;
  readonly submissionState: string | null | undefined;
}

/**
 * `action_post_sign_invoices` filter (account_move.py:172-180): an Egyptian
 * posted invoice that ETA has not accepted or tested yet.
 */
export function etaIsSignable(input: EtaSignableInput): boolean {
  return (
    input.countryCode === 'EG' &&
    input.state === 'posted' &&
    input.submissionState !== 'test' &&
    input.submissionState !== 'accepted'
  );
}

export interface EtaSigningSetupInput {
  /** How many companies the invoices belong to. */
  readonly companyCount: number;
  readonly companyName: string;
  readonly apiMode: string | null | undefined;
  readonly hasDrive: boolean;
  readonly hasCertificate: boolean;
}

/**
 * `action_post_sign_invoices` guards (account_move.py:183-200): one company at
 * a time, and outside demo mode a personal thumb drive with a certificate.
 * Returns the first Odoo error message or null.
 */
export function etaSigningSetupError(input: EtaSigningSetupInput): string | null {
  if (input.companyCount > 1) return 'Please only sign invoices from one company at a time.';
  if (input.apiMode === 'demo') return null;
  if (!input.hasDrive) return `Please setup a personal drive for company ${input.companyName}`;
  if (!input.hasCertificate) return 'Please setup the certificate on the thumb drive menu';
  return null;
}
