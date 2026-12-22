// Port of the ETA client's pure parts: domains, endpoint paths, share URLs,
// request timeout decision and the connection-error payload.
//
// Source: odoo-old/addons/l10n_eg_edi_eta/lib/eta_client.py:10-134.
// The HTTP calls (requests.request and its exception handling) are out of
// scope; only the URL and decision helpers they use are ported.

/** `ETAClient.ETA_DOMAINS` (eta_client.py:10-17). */
export const ETA_DOMAINS = {
  preproduction: 'https://api.preprod.invoicing.eta.gov.eg',
  production: 'https://api.invoicing.eta.gov.eg',
  'invoice.preproduction': 'https://preprod.invoicing.eta.gov.eg',
  'invoice.production': 'https://invoicing.eta.gov.eg',
  'token.preproduction': 'https://id.preprod.eta.gov.eg',
  'token.production': 'https://id.eta.gov.eg',
} as const;

export type EtaMode = 'production' | 'preproduction';

/** `api_domain` (eta_client.py:75-79). */
export function etaApiDomain(isProduction: boolean): string {
  return ETA_DOMAINS[isProduction ? 'production' : 'preproduction'];
}

/** `token_domain` (eta_client.py:81-85). */
export function etaTokenDomain(isProduction: boolean): string {
  return ETA_DOMAINS[isProduction ? 'token.production' : 'token.preproduction'];
}

/** `invoice_domain` (eta_client.py:87-91). */
export function etaInvoiceDomain(isProduction: boolean): string {
  return ETA_DOMAINS[isProduction ? 'invoice.production' : 'invoice.preproduction'];
}

/** Endpoint paths of the client methods (eta_client.py:22-72). */
export const ETA_ENDPOINTS = {
  accessToken: '/connect/token',
  submissions: '/api/v1.0/documentsubmissions',
  receiptSubmissions: '/api/v1/receiptsubmissions',
  invoicePdf: (uuid: string): string => `/api/v1.0/documents/${uuid}/pdf`,
  cancelInvoice: (uuid: string): string => `/api/v1.0/documents/state/${uuid}/state`,
} as const;

/** `get_invoice_url` (eta_client.py:57-58): the public invoice share link. */
export function etaInvoiceUrl(invoiceDomain: string, uuid: string, longId: string): string {
  return `${invoiceDomain}/documents/${uuid}/share/${longId}`;
}

/** `get_receipt_url` (eta_client.py:69-70): the public receipt share link. */
export function etaReceiptUrl(
  invoiceDomain: string,
  uuid: string,
  dateOrder: string,
  amountTotal: number,
  sellerRin: string,
): string {
  return `${invoiceDomain}/receipts/search/${uuid}/share/${dateOrder}#Total:${amountTotal},IssuerRIN:${sellerRin}`;
}

/** `get_product_eta_codes_url` (eta_client.py:72-73): the codes portal page. */
export function etaProductCodesUrl(invoiceDomain: string): string {
  return `${invoiceDomain}/codeusages`;
}

/**
 * `_request` timeout (eta_client.py:107-108): requests' single 20 second
 * timeout, or the (connect, read) pair for PDF downloads.
 */
export function etaRequestTimeout(url: string): {
  readonly connect: number;
  readonly read: number;
} {
  return { connect: 20, read: url.includes('/pdf') ? 40 : 20 };
}

export interface EtaErrorPayload {
  readonly error: { readonly code: string; readonly message: string };
}

/**
 * `_parse_error` (eta_client.py:127-134): the JSON string Odoo returns for a
 * connection failure, here decoded into the object its callers read.
 */
export function parseEtaError(message: string): EtaErrorPayload {
  return { error: { code: '000', message } };
}

/** The three connection-failure messages of `_request` (eta_client.py:115-125). */
export const ETA_REQUEST_ERRORS = {
  missingSchema: 'Invalid URL schema. Please check the URL and try again.',
  connection: 'Failed to connect to ETA. Please try again later.',
  timeout: 'Request to ETA timed out. Please try again later',
} as const;

export interface EtaHeaders {
  readonly 'Content-Type': string;
  readonly Authorization: string;
}

/** `_l10n_eg_edi_prepare_headers` (account_move.py:901-905). */
export function etaHeaders(bearerToken: string): EtaHeaders {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${bearerToken}` };
}

export interface EtaAccessTokenRequest {
  readonly headers: { readonly 'Content-Type': string };
  readonly body: {
    readonly grant_type: string;
    readonly client_id: string | null;
    readonly client_secret: string | null;
  };
}

/** `_l10n_eg_eta_get_access_token` request values (account_move.py:907-925). */
export function etaAccessTokenRequest(
  clientId: string | null,
  clientSecret: string | null,
): EtaAccessTokenRequest {
  return {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: { grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret },
  };
}
