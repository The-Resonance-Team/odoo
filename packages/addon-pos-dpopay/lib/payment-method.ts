import type {
  DpopayEndpoint,
  DpopayMethodConfig,
  DpopayPaymentMode,
  DpopayResponse,
} from './types';

/** Odoo 20 `DPOPAY_DEFAULT_TIMEOUT` (seconds) used for requests. */
export const DPOPAY_DEFAULT_TIMEOUT_SECONDS = 60;

/** Poll interval used by the POS frontend payment interface. */
export const DPOPAY_POLLING_MS = 3_000;

/** Inactivity timeout before a pending payment is cancelled by the frontend. */
export const DPOPAY_CANCEL_TIMEOUT_MS = 3 * 60 * 1_000;

/** Delay before fetching the final transaction result after completion. */
export const DPOPAY_RESULT_DELAY_MS = 3_000;

/** Terminal display text that means the DPO Pay device is idle and ready. */
export const DPOPAY_TERMINAL_IDLE_DISPLAY_TEXT = 'NO TXN / SYSTEM IDLE';

/** POS terminal provider selection value added by pos_dpopay. */
export const DPOPAY_PROVIDER = 'dpopay';

/** Payment mode selection values supported by pos_dpopay. */
export const DPOPAY_PAYMENT_MODES: readonly DpopayPaymentMode[] = ['card', 'momo'];

const VALID_ENDPOINTS: readonly DpopayEndpoint[] = [
  'start-transaction',
  'get-result',
  'get-status',
  'cancel-transaction',
];

/**
 * Odoo 20 `PosPaymentMethod._get_dpopay_transaction_type`.
 * Mobile money uses the pushPaymentDpoMomoSale transaction type; card uses
 * pushPaymentSale.
 */
export function getDpopayTransactionType(paymentMode: DpopayPaymentMode): string {
  if (paymentMode === 'momo') {
    return 'pushPaymentDpoMomoSale';
  }
  return 'pushPaymentSale';
}

/**
 * Odoo 20 `PosPaymentMethod._get_dpopay_base_url`.
 * Test mode uses the sandbox host; production uses api.network.global.
 * Token requests go to /v1, payment requests go to the ngenius push endpoint
 * scoped by terminal and merchant ids.
 */
export function getDpopayBaseUrl(
  config: Pick<DpopayMethodConfig, 'testMode'> & Partial<Pick<DpopayMethodConfig, 'tid' | 'mid'>>,
  options?: { isToken?: boolean },
): string {
  const host = config.testMode ? 'api-dev.network.global' : 'api.network.global';
  if (options?.isToken) {
    return `https://${host}/v1`;
  }
  return `https://${host}/ngenius-webapi/payments/push/v1/tid:${config.tid ?? ''}/mid:${config.mid ?? ''}`;
}

/** Full URL for a DPO Pay terminal API endpoint. */
export function buildDpopayPaymentUrl(
  config: Pick<DpopayMethodConfig, 'testMode' | 'tid' | 'mid'>,
  endpoint: DpopayEndpoint,
): string {
  return `${getDpopayBaseUrl(config)}/${endpoint}`;
}

/** Full URL for DPO Pay token generation. */
export function buildDpopayTokenUrl(config: Pick<DpopayMethodConfig, 'testMode'>): string {
  return `${getDpopayBaseUrl(config, { isToken: true })}/tokenkc/generate`;
}

/**
 * Odoo 20 `PosPaymentMethod._dpopay_headers`.
 * The bearer token and Chain-ID are sent on every terminal request.
 */
export function buildDpopayHeaders(
  config: Pick<DpopayMethodConfig, 'chainId'>,
  token: string,
): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    'Chain-ID': config.chainId,
  };
}

/** Endpoint guard matching Odoo 20 `_execute_dpopay_api_request`. */
export function isValidDpopayEndpoint(endpoint: string): endpoint is DpopayEndpoint {
  return (VALID_ENDPOINTS as readonly string[]).includes(endpoint);
}

/**
 * Odoo 20 `send_dpopay_request` payload enrichment: start-transaction requests
 * include the transaction type derived from the configured payment mode.
 */
export function buildDpopayRequestPayload(
  data: Readonly<Record<string, unknown>>,
  endpoint: DpopayEndpoint,
  paymentMode: DpopayPaymentMode,
): Record<string, unknown> {
  if (endpoint === 'start-transaction') {
    return {
      ...data,
      transactionType: getDpopayTransactionType(paymentMode),
    };
  }
  return { ...data };
}

/**
 * Odoo 20 retry decision: on HTTP 401, refresh the token and retry when the
 * DPO Pay error code indicates an expired (999912) or invalid (999913) token.
 */
export function shouldRefreshDpopayToken(
  status: number,
  response: DpopayResponse | null | undefined,
): boolean {
  if (status !== 401) {
    return false;
  }
  const code = getDpopayErrorCode(response);
  return code === '999912' || code === '999913';
}

/**
 * Extract a DPO Pay error code from a response body. Odoo 20 checks
 * `error_code` then `resultCode` (and also `errorCode` on HTTP errors).
 */
export function getDpopayErrorCode(
  response: DpopayResponse | null | undefined,
): string | undefined {
  if (!response || typeof response !== 'object') {
    return undefined;
  }
  const value = response['error_code'] ?? response['errorCode'] ?? response['resultCode'];
  if (value === undefined || value === null) {
    return undefined;
  }
  return String(value);
}

/**
 * Odoo 20 HTTP error message extraction/mapping from `_execute_dpopay_api_request`.
 * Returns the user-facing error message (English, as in Odoo source) for known
 * cases; otherwise the API-provided message or a stringified fallback.
 */
export function extractDpopayErrorMessage(response: DpopayResponse | null | undefined): string {
  const code = getDpopayErrorCode(response);
  let message =
    readString(response, 'errorMessage') ??
    readString(response, 'error_description') ??
    readString(response, 'resultDescription');

  if (!message) {
    message = safeStringify(response);
  }

  if (code === '403' && message === 'Terminal not ready') {
    return `${message}. Please ensure the device is online and confirm that the Merchant ID (MID) and Terminal ID (TID) are correct.`;
  }
  if (code === '999911') {
    return `Invalid Chain ID. Please verify the configuration. ${message}`;
  }
  return message;
}

/**
 * Odoo 20 token generation result: an access token is required; missing token
 * is an error.
 */
export function resolveDpopayAccessToken(
  response: DpopayResponse | null | undefined,
): { ok: true; accessToken: string } | { ok: false; error: string } {
  const token = readString(response, 'access_token');
  if (!token) {
    return {
      ok: false,
      error: 'Unable to retrieve DPO Pay bearer token: check Client ID and Client Secret.',
    };
  }
  return { ok: true, accessToken: token };
}

function readString(response: DpopayResponse | null | undefined, key: string): string | undefined {
  if (!response || typeof response !== 'object') {
    return undefined;
  }
  const value = response[key];
  return typeof value === 'string' ? value : undefined;
}

function safeStringify(value: unknown): string {
  if (value === null || value === undefined) {
    return String(value);
  }
  if (typeof value === 'string') {
    return value;
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
