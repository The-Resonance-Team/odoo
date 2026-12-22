// Pure port of the SInvoice service protocol of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/sinvoice_service.py
//   constants                            :13-16
//   get_access_token                     :41-59
//   _send_request                        :61-81
//   create_invoice                       :87-99
//   lookup_invoice                       :101-114
//   cancel_invoice                       :116-135
//   update_payment_status                :137-152
//   cancel_payment_status                :154-168
//   get_invoice_file                     :170-213
//   get_all_invoice_templates            :215-233
//   get_custom_fields                    :235-254
// (Odoo 20 @ 67611077d3ee).
// The HTTP session, authentication and retries stay in the caller; these
// functions build the requests and read the responses.

export const SINVOICE_API_URL = 'https://api-vinvoice.viettel.vn/services/einvoiceapplication/api/';
export const SINVOICE_AUTH_URL = 'https://api-vinvoice.viettel.vn/auth/login';
/** They recommend 60 to 90 seconds; Odoo uses 60. */
export const SINVOICE_TIMEOUT = 60;

export type SinvoiceParams = Readonly<Record<string, string | number | null>>;

export interface SinvoiceRequest {
  readonly method: 'GET' | 'POST';
  /** Absolute URL, or the endpoint joined onto SINVOICE_API_URL. */
  readonly url: string;
  readonly jsonData?: unknown;
  readonly params?: SinvoiceParams;
  readonly headers?: Readonly<Record<string, string>>;
}

const FORM_HEADERS = { 'Content-Type': 'application/x-www-form-urlencoded;' } as const;

function apiRequest(
  method: 'GET' | 'POST',
  endpoint: string,
  rest: Omit<SinvoiceRequest, 'method' | 'url'> = {},
): SinvoiceRequest {
  return { method, url: SINVOICE_API_URL + endpoint, ...rest };
}

/** get_access_token (sinvoice_service.py:48-52): the login POST body. */
export function authTokenRequest(username: string, password: string): SinvoiceRequest {
  return {
    method: 'POST',
    url: SINVOICE_AUTH_URL,
    jsonData: { username, password },
  };
}

/** create_invoice (sinvoice_service.py:92-96). */
export function createInvoiceRequest(vat: string | null, jsonData: unknown): SinvoiceRequest {
  return apiRequest('POST', `InvoiceAPI/InvoiceWS/createInvoice/${vat}`, { jsonData });
}

/** lookup_invoice (sinvoice_service.py:106-114). */
export function lookupInvoiceRequest(vat: string | null, transactionUuid: string): SinvoiceRequest {
  return apiRequest('POST', 'InvoiceAPI/InvoiceWS/searchInvoiceByTransactionUuid', {
    params: { supplierTaxCode: vat, transactionUuid },
    headers: FORM_HEADERS,
  });
}

/** cancel_invoice (sinvoice_service.py:127-134). */
export function cancelInvoiceRequest(input: {
  readonly vat: string | null;
  readonly templateCode: string;
  readonly invoiceNo: string;
  readonly issueDateMs: number;
  readonly reason: string;
  readonly agreementDesc?: string | null;
  readonly agreementDateMs?: number | null;
}): SinvoiceRequest {
  return apiRequest('POST', 'InvoiceAPI/InvoiceWS/cancelTransactionInvoice', {
    params: {
      supplierTaxCode: input.vat,
      templateCode: input.templateCode,
      invoiceNo: input.invoiceNo,
      strIssueDate: input.issueDateMs,
      additionalReferenceDesc: input.agreementDesc ?? null,
      additionalReferenceDate: input.agreementDateMs ?? null,
      reasonDelete: input.reason,
    },
    headers: FORM_HEADERS,
  });
}

/** update_payment_status (sinvoice_service.py:146-151). */
export function updatePaymentStatusRequest(input: {
  readonly vat: string | null;
  readonly invoiceNo: string;
  readonly issueDateMs: number;
  readonly templateCode: string;
}): SinvoiceRequest {
  return apiRequest('POST', 'InvoiceAPI/InvoiceWS/updatePaymentStatus', {
    params: {
      supplierTaxCode: input.vat,
      invoiceNo: input.invoiceNo,
      strIssueDate: input.issueDateMs,
      templateCode: input.templateCode,
    },
    headers: FORM_HEADERS,
  });
}

/** cancel_payment_status (sinvoice_service.py:163-167). */
export function cancelPaymentStatusRequest(input: {
  readonly vat: string | null;
  readonly invoiceNo: string;
  readonly issueDateMs: number;
}): SinvoiceRequest {
  return apiRequest('POST', 'InvoiceAPI/InvoiceWS/cancelPaymentStatus', {
    params: {
      supplierTaxCode: input.vat,
      invoiceNo: input.invoiceNo,
      strIssueDate: input.issueDateMs,
    },
    headers: FORM_HEADERS,
  });
}

/** get_invoice_file (sinvoice_service.py:178-186). */
export function getInvoiceFileRequest(input: {
  readonly vat: string | null;
  readonly templateCode: string;
  readonly invoiceNo: string;
  readonly fileType: string;
}): SinvoiceRequest {
  return apiRequest('POST', 'InvoiceAPI/InvoiceUtilsWS/getInvoiceRepresentationFile', {
    jsonData: {
      supplierTaxCode: input.vat,
      templateCode: input.templateCode,
      invoiceNo: input.invoiceNo,
      fileType: input.fileType,
    },
  });
}

/** get_all_invoice_templates (sinvoice_service.py:222-231). */
export function getAllInvoiceTemplatesRequest(vat: string | null): SinvoiceRequest {
  return apiRequest('POST', 'InvoiceAPI/InvoiceUtilsWS/getAllInvoiceTemplates', {
    jsonData: { taxCode: vat, invoiceType: 'all' },
    headers: { 'Content-Type': 'application/json' },
  });
}

/** get_custom_fields (sinvoice_service.py:244-248). */
export function getCustomFieldsRequest(
  taxCode: string | null,
  templateCode: string,
): SinvoiceRequest {
  return apiRequest('GET', 'InvoiceAPI/InvoiceWS/getCustomFields', {
    params: { taxCode, templateCode },
  });
}

export type SinvoiceResponse = Readonly<Record<string, unknown>>;

/**
 * _send_request error branch (sinvoice_service.py:76-78) and get_access_token
 * (:54-56): a response with a code or error becomes Odoo's contact message.
 * `data or error` follows Python's truthiness. Odoo renders `data` with %s
 * (Python str); here it is String(data), which differs for non-scalars.
 */
export function sinvoiceContactError(response: SinvoiceResponse): string | null {
  if (!response.code && !response.error) {
    return null;
  }
  const data = response.data || response.error;
  return `Error when contacting SInvoice: ${String(data)}.`;
}

/**
 * get_custom_fields (sinvoice_service.py:250-252): this endpoint uses
 * errorCode/description instead of code/error.
 */
export function customFieldsError(response: SinvoiceResponse): string | null {
  if (!response.errorCode) {
    return null;
  }
  return `Error fetching custom fields from SInvoice: ${String(response.description ?? '')}`;
}

/** create_invoice (sinvoice_service.py:99): the result or an empty object. */
export function invoiceResult(response: SinvoiceResponse): Record<string, unknown> {
  return (response.result as Record<string, unknown> | undefined) ?? {};
}

/** get_all_invoice_templates (sinvoice_service.py:233): template or []. */
export function invoiceTemplates(response: SinvoiceResponse): unknown[] {
  return (response.template as unknown[] | undefined) ?? [];
}

/** get_custom_fields (sinvoice_service.py:254): customFields or []. */
export function customFields(response: SinvoiceResponse): unknown[] {
  return (response.customFields as unknown[] | undefined) ?? [];
}

/**
 * get_invoice_file retry loop (sinvoice_service.py:196-210): retry while the
 * file is still empty, at most until the third attempt. The delay is
 * 0.125 * threshold seconds, executed by the caller.
 */
export function shouldRetryInvoiceFile(
  fileData: Readonly<Record<string, unknown>>,
  threshold: number,
): boolean {
  return !fileData.fileToBytes && threshold < 3;
}

/** The retry delay in milliseconds: time.sleep(0.125 * threshold). */
export function invoiceFileRetryDelayMs(threshold: number): number {
  return 0.125 * threshold * 1000;
}
