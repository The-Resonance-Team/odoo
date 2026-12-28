// Pure request/response decisions for the Mercado Pago POS API
// (models/mercado_pago_pos_request.py). The HTTP transport is the caller's.

import { MERCADO_PAGO_API_ENDPOINT } from "./constants";

export type MercadoPagoErrorResponse = { errorMessage: string };

/** Builds the full Mercado Pago API URL. */
export function buildMercadoPagoUrl(endpoint: string): string {
  return `${MERCADO_PAGO_API_ENDPOINT}${endpoint}`;
}

export type MercadoPagoHeaderInput = {
  bearerToken: string;
  /** When provided, sent as X-Idempotency-Key (required by Orders POST/refund). */
  idempotencyKey?: string;
};

/** Builds the request headers for a Mercado Pago call. */
export function buildMercadoPagoHeaders(
  input: MercadoPagoHeaderInput,
): Record<string, string> {
  const header: Record<string, string> = {
    Authorization: `Bearer ${input.bearerToken}`,
  };
  if (input.idempotencyKey !== undefined) {
    header["X-Idempotency-Key"] = input.idempotencyKey;
  }
  return header;
}

export type MercadoPagoRawResponse = {
  /** HTTP status code. */
  status: number;
  /** Raw response body text (may be empty). */
  bodyText: string;
};

/**
 * Normalizes a Mercado Pago HTTP response body following Odoo's rules:
 * 204, or an empty body, returns an empty object; otherwise the body is JSON.
 * Throws on invalid JSON (the caller maps it to the decode error message).
 */
export function normalizeMercadoPagoResponse(
  response: MercadoPagoRawResponse,
): unknown {
  if (response.status === 204 || response.bodyText === "") {
    return {};
  }
  return JSON.parse(response.bodyText) as unknown;
}

/** Odoo's connection-error message: the exception string. */
export function mercadoPagoConnectionErrorMessage(error: string): string {
  return error;
}

/** Odoo's JSON-decode error message (English source text). */
export function mercadoPagoDecodeErrorMessage(error: string): string {
  return `Cannot decode Mercado Pago POS response. Error: ${error}`;
}

/** Wraps an error message in the response shape Odoo returns. */
export function mercadoPagoErrorResponse(error: string): MercadoPagoErrorResponse {
  return { errorMessage: error };
}
