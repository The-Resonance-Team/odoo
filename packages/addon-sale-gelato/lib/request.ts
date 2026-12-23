// Pure port of the Gelato API request planning in sale_gelato/utils.py:13-45.
// The HTTP call, logging and the UserError itself stay with the caller.

export type GelatoHttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export interface GelatoRequestInput {
  readonly apiKey: string | null;
  readonly subdomain: string;
  readonly version: string;
  readonly endpoint: string;
  readonly payload?: Readonly<Record<string, unknown>> | null;
  readonly method?: GelatoHttpMethod;
}

export interface GelatoRequestPlan {
  readonly url: string;
  readonly headers: { readonly 'X-API-KEY': string | null };
  readonly method: GelatoHttpMethod;
  /** GET and DELETE pass the payload as query parameters. */
  readonly params?: Readonly<Record<string, unknown>> | null;
  /** POST and PATCH pass the payload as JSON. */
  readonly json?: Readonly<Record<string, unknown>> | null;
}

/** `make_request` before the HTTP call (utils.py:26-38): URL, key header and method dispatch. */
export function planGelatoRequest(input: GelatoRequestInput): GelatoRequestPlan {
  const method = input.method ?? 'POST';
  const url = `https://${input.subdomain}.gelatoapis.com/${input.version}/${input.endpoint}`;
  const headers = { 'X-API-KEY': input.apiKey ? input.apiKey : null }; // api_key or None
  const payload = input.payload ?? null;
  if (method === 'GET' || method === 'DELETE') return { url, headers, method, params: payload };
  return { url, headers, method, json: payload };
}

export type GelatoNetworkError = 'connection' | 'timeout';

export interface GelatoResponseInput {
  readonly networkError?: GelatoNetworkError | null;
  /** `response.raise_for_status()` succeeded. */
  readonly responseOk?: boolean;
  /** The parsed `response.json()` body. */
  readonly body?: unknown;
}

export type GelatoResponseResult =
  | { readonly kind: 'success'; readonly data: unknown }
  | { readonly kind: 'http-error'; readonly message: string; readonly data: unknown }
  | { readonly kind: 'connection-error'; readonly message: string };

export const GELATO_CONNECTION_ERROR_MESSAGE =
  'Could not establish the connection to the Gelato API.';

/** `make_request` after the HTTP call (utils.py:39-45): HTTP errors and connection errors. */
export function interpretGelatoResponse(input: GelatoResponseInput): GelatoResponseResult {
  if (input.networkError) {
    return { kind: 'connection-error', message: GELATO_CONNECTION_ERROR_MESSAGE };
  }
  if (input.responseOk === false) {
    return { kind: 'http-error', message: gelatoErrorMessage(input.body), data: input.body };
  }
  return { kind: 'success', data: input.body };
}

/** `response_content.get("message", "")`; a non-object body has no message to read. */
function gelatoErrorMessage(body: unknown): string {
  if (typeof body !== 'object' || body === null || !('message' in body)) return '';
  const message = (body as { readonly message?: unknown }).message;
  return typeof message === 'string' ? message : '';
}
