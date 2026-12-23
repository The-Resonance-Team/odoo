// ANAF eTransport request values of Odoo 20's l10n_ro_edi_stock.
// Source: odoo-old/addons/l10n_ro_edi_stock/models/etransport_api.py
//   SCHEMATRON_ERROR_ID_PATTERN :8
//   ETRANSPORT_URLS            :10-13
//   _cleanup_errors            :16-24
//   ETransportAPI.get_status   :27-33
//   ETransportAPI.upload_data  :35-42
//   ETransportAPI._make_etransport_request :44-80
//
// No HTTP is done here: the caller performs the request from these values and
// parses the JSON body. The request's UTF-8 encoding of the XML body and the
// session reuse are transport concerns.

import {
  ETRANSPORT_URLS,
  SCHEMATRON_ERROR_ID_PATTERN,
  type EtransportEnvironment,
} from './constants';

export type EtransportMethod = 'get' | 'post';

/** ETRANSPORT_URLS lookup (etransport_api.py:10-13, :55-56). */
export function getEtransportUrl(environment: EtransportEnvironment): string {
  return ETRANSPORT_URLS[environment];
}

/** get_status endpoint (etransport_api.py:27-33): stareMesaj/{load id}. */
export function getStatusEndpoint(documentLoadId: string): string {
  return `stareMesaj/${documentLoadId}`;
}

/** upload_data endpoint (etransport_api.py:35-42): upload/ETRANSP/{cif}/2. */
export function getUploadEndpoint(companyVat: string): string {
  return `upload/ETRANSP/${companyVat.replaceAll('RO', '')}/2`;
}

export interface EtransportCompanyRef {
  readonly vat: string;
  readonly testEnv: boolean;
  readonly accessToken: string;
}

export interface EtransportRequest {
  readonly url: string;
  readonly method: EtransportMethod;
  readonly headers: Readonly<Record<string, string>>;
  readonly data?: string;
}

export interface EtransportRequestInput {
  readonly company: EtransportCompanyRef;
  readonly endpoint: string;
  readonly method: EtransportMethod;
  readonly data?: string;
}

/**
 * _make_etransport_request request values (etransport_api.py:55-68): the URL
 * of the test or production API, the XML content type, the bearer token and
 * the optional XML body. Odoo encodes the body to UTF-8 just before sending;
 * the returned data is still the XML string.
 */
export function buildEtransportRequest(input: EtransportRequestInput): EtransportRequest {
  const request: EtransportRequest = {
    url: `${getEtransportUrl(input.company.testEnv ? 'test' : 'prod')}/${input.endpoint}`,
    method: input.method,
    headers: {
      'Content-Type': 'application/xml',
      Authorization: `Bearer ${input.company.accessToken}`,
    },
    ...(input.data ? { data: input.data } : {}),
  };
  return request;
}

/** get_status request (etransport_api.py:27-33). */
export function buildStatusRequest(
  company: EtransportCompanyRef,
  documentLoadId: string,
): EtransportRequest {
  return buildEtransportRequest({
    company,
    endpoint: getStatusEndpoint(documentLoadId),
    method: 'get',
  });
}

/** upload_data request (etransport_api.py:35-42). */
export function buildUploadRequest(company: EtransportCompanyRef, data: string): EtransportRequest {
  return buildEtransportRequest({
    company,
    endpoint: getUploadEndpoint(company.vat),
    method: 'post',
    data,
  });
}

/**
 * _cleanup_schematron_error (etransport_api.py:17-22): a schematron error is
 * '; '-joined key=value parts; return the trimmed textEroare value. Odoo
 * returns None when no part is textEroare and raises ValueError on a part
 * without '='; the port returns undefined and throws.
 */
export function cleanupSchematronError(error: string): string | undefined {
  for (const part of error.split('; ')) {
    const separator = part.indexOf('=');
    if (separator < 0) {
      throw new Error('ValueError: not enough values to unpack (expected 2, got 1)');
    }
    const key = part.slice(0, separator);
    const value = part.slice(separator + 1);
    if (key === 'textEroare') {
      return value.trim();
    }
  }
  return undefined;
}

/**
 * _cleanup_errors (etransport_api.py:16-24): schematron errors keep only their
 * textEroare text, every other error is trimmed. The result keeps Odoo's
 * possible undefined entry.
 */
export function cleanupErrors(errors: readonly string[]): Array<string | undefined> {
  return errors.map((error) =>
    SCHEMATRON_ERROR_ID_PATTERN.test(error) ? cleanupSchematronError(error) : error.trim(),
  );
}

function requireKey<T>(value: T | undefined | null, key: string): T {
  if (value === undefined || value === null) {
    throw new Error(`KeyError: '${key}'`);
  }
  return value;
}

export interface EtransportResponseInput {
  readonly statusCode: number;
  /** Parsed JSON body, when the body parsed. */
  readonly json?: unknown;
  /** The JSON parse error message, when the body did not parse. */
  readonly jsonError?: string;
}

export type EtransportResponse = { readonly error: string } | { readonly content: unknown };

/**
 * _make_etransport_request response handling (etransport_api.py:72-80): the
 * fixed messages for 401/403/204, the ANAF message for 404, the JSON error,
 * the cleaned ANAF errors when ExecutionStatus is 1, else the content.
 *
 * The caller owns JSON parsing: a parse failure is passed as jsonError, since
 * Python's JSONDecodeError text cannot be reproduced. Missing JSON keys raise
 * in Odoo and throw here; a schematron error without textEroare makes Python's
 * join raise TypeError, while the port's join renders it as an empty string.
 */
export function interpretEtransportResponse(input: EtransportResponseInput): EtransportResponse {
  if (input.statusCode === 404) {
    const json = input.json as { message?: unknown } | undefined;
    return { error: String(requireKey(json?.message, 'message')) };
  }
  if (input.statusCode === 403) {
    return { error: 'Access token is forbidden.' };
  }
  if (input.statusCode === 401) {
    return { error: 'Access token is unauthorized.' };
  }
  if (input.statusCode === 204) {
    return { error: 'You reached the limit of requests. Please try again later.' };
  }
  if (input.jsonError !== undefined) {
    return { error: input.jsonError };
  }

  const json = input.json as Record<string, unknown> | undefined;
  const executionStatus = requireKey(json?.ExecutionStatus, 'ExecutionStatus');
  if (executionStatus === 1 || executionStatus === true) {
    const rawErrors = requireKey(json?.Errors, 'Errors') as readonly Record<string, unknown>[];
    const messages = rawErrors.map((error) =>
      String(requireKey(error.errorMessage, 'errorMessage')),
    );
    return { error: cleanupErrors(messages).join('\n') };
  }
  return { content: input.json };
}
