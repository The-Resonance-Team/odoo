// Pure port of the KSeF API decisions of Odoo 20's l10n_pl_edi.
//
// Source: odoo-old/addons/l10n_pl_edi/tools/ksef_api_service.py
//   _get_api_url (:34-38)
//   _make_headers (:40-45)
//   _get_request_error_class (:47-57)
//   _make_request (:59-88), the status branches
//   send_invoice (:206-235), the payload shape and offlineMode flag
//   get_invoice_hash (:288-289)
//   find_invoice_in_session (:291-305)
//   get_invoices_status (:272-286), the continuation-token headers
//
// The HTTP calls, encryption, certificates and token refresh stay out of scope.
import { createHash } from 'node:crypto';

/** _get_api_url (ksef_api_service.py:34-38): the production host only in 'prod' mode. */
export function ksefApiUrl(mode: string): string {
  return mode === 'prod' ? 'https://api.ksef.mf.gov.pl/v2' : 'https://api-test.ksef.mf.gov.pl/v2';
}

/** Join the mode's base URL with a KSeF path. */
export function ksefEndpoint(mode: string, path: string): string {
  return `${ksefApiUrl(mode)}/${path.replace(/^\/+/, '')}`;
}

/** _make_headers (ksef_api_service.py:40-45). */
export function ksefApiHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

/** get_invoices_status's continuation header (ksef_api_service.py:284). */
export function ksefContinuationHeaders(token: string | null): Record<string, string> {
  return token ? { 'x-continuation-token': token } : {};
}

export type RequestErrorKind = 'timeout' | 'unavailable' | 'user';

/**
 * _get_request_error_class (ksef_api_service.py:47-57): a timeout is a
 * KSeFTimeoutError, a connection error or a 5xx answer is KSeFUnavailableError,
 * anything else is a plain UserError.
 */
export function requestErrorKind(input: {
  readonly isTimeout: boolean;
  readonly isConnectionError: boolean;
  readonly statusCode?: number | null;
}): RequestErrorKind {
  if (input.isTimeout) {
    return 'timeout';
  }
  if (input.isConnectionError || (input.statusCode != null && input.statusCode >= 500)) {
    return 'unavailable';
  }
  return 'user';
}

export type HttpStatusDecision =
  | { readonly kind: 'ok' }
  | { readonly kind: 'retry-auth' }
  | { readonly kind: 'rate-limit'; readonly retryAfter: number | null }
  | { readonly kind: 'error' };

/**
 * _make_request's status branches (ksef_api_service.py:69-80): 401 retries once
 * after a token refresh, 429 raises KSeFRateLimitError with Retry-After, any
 * other error status raises, and a 2xx succeeds.
 */
export function httpStatusDecision(
  statusCode: number,
  retryAfter?: string | null,
): HttpStatusDecision {
  if (statusCode === 401) {
    return { kind: 'retry-auth' };
  }
  if (statusCode === 429) {
    return { kind: 'rate-limit', retryAfter: retryAfter ? Number(retryAfter) : null };
  }
  if (statusCode >= 400) {
    return { kind: 'error' };
  }
  return { kind: 'ok' };
}

/** get_invoice_hash (ksef_api_service.py:288-289): standard base64 of the SHA-256. */
export function invoiceHashBase64(xmlContent: Uint8Array | string): string {
  const bytes = typeof xmlContent === 'string' ? new TextEncoder().encode(xmlContent) : xmlContent;
  return createHash('sha256').update(bytes).digest('base64');
}

/** The formCode KSeF expects when opening a session (ksef_api_service.py:147-151). */
export const KSEF_SESSION_FORM_CODE = {
  systemCode: 'FA (3)',
  schemaVersion: '1-0E',
  value: 'FA',
} as const;

export interface KsefInvoicePayloadInput {
  readonly invoiceHash: string;
  readonly invoiceSize: number;
  readonly encryptedInvoiceHash: string;
  readonly encryptedInvoiceSize: number;
  readonly encryptedInvoiceContent: string;
  readonly offlineMode?: boolean;
}

/**
 * send_invoice's JSON payload (ksef_api_service.py:217-228): offlineMode is
 * only present when true, matching the online/offline test.
 */
export function ksefInvoicePayload(
  input: KsefInvoicePayloadInput,
): Record<string, string | number | boolean> {
  const payload: Record<string, string | number | boolean> = {
    invoiceHash: input.invoiceHash,
    invoiceSize: input.invoiceSize,
    encryptedInvoiceHash: input.encryptedInvoiceHash,
    encryptedInvoiceSize: input.encryptedInvoiceSize,
    encryptedInvoiceContent: input.encryptedInvoiceContent,
  };
  if (input.offlineMode) {
    payload.offlineMode = true;
  }
  return payload;
}

/** One invoice status entry of a session page. */
export interface KsefSessionInvoice {
  readonly invoiceHash?: string;
  readonly [key: string]: unknown;
}

/** One page returned by GET /sessions/{id}/invoices. */
export interface KsefInvoiceStatusPage {
  readonly invoices?: readonly KsefSessionInvoice[];
  readonly continuationToken?: string | null;
}

/**
 * find_invoice_in_session (ksef_api_service.py:291-305): read pages of 1000
 * through the continuation token and stop at the invoice whose hash matches,
 * or when there is no next page.
 */
export function findInvoiceInSession(
  invoiceHash: string,
  fetchPage: (pageSize: number, continuationToken: string | null) => KsefInvoiceStatusPage,
): KsefSessionInvoice | null {
  let continuationToken: string | null = null;
  for (;;) {
    const response = fetchPage(1000, continuationToken);
    for (const invoice of response.invoices ?? []) {
      if (invoice.invoiceHash === invoiceHash) {
        return invoice;
      }
    }
    continuationToken = response.continuationToken ?? null;
    if (!continuationToken) {
      return null;
    }
  }
}
