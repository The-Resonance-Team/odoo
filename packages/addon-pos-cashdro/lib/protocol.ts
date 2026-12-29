// Pure ports of Odoo 20 pos_cashdro protocol and payment decisions.
// Source: odoo-old/addons/pos_cashdro/static/src/cashdro_service.js,
//         odoo-old/addons/pos_cashdro/static/src/app/payment_cashdro.js
// Odoo pins the Cashdro v3 webservice path and operation contract.

/** Cashdro webservice path appended to the configured machine host. */
export const CASHDRO_URL = '/Cashdro3WS/index3.php';

/** Operation lifecycle states reported by Cashdro. */
export const OPERATION_STATE = {
  INIT: 'I',
  QUEUED: 'Q',
  EXECUTING: 'E',
  FINISHED: 'F',
} as const;

export type CashdroOperationState = (typeof OPERATION_STATE)[keyof typeof OPERATION_STATE];

/** Cashdro JSON envelope success code. */
export const SUCCESS_RESULT_CODE = 1;

/** Cashdro operation types used by POS payments. */
export const PAYMENT_TRANSACTION_TYPE = 4;
export const REFUND_TRANSACTION_TYPE = 3;
export const CANCEL_TRANSACTION_TYPE = 3;

export const CASHDRO_PROVIDER = 'cashdro';

export const CASHDRO_NETWORK_ERROR_MESSAGE =
  'Could not reach cash machine on the network, please check your IP and/or LNA settings.';

export const CASHDRO_POLL_DELAY_MS = 3000;
export const CASHDRO_REQUEST_TIMEOUT_MS = 10000;

export type CashdroOperationResult = {
  readonly operationid?: string;
  readonly state?: string;
  readonly total?: string;
  readonly totalin?: string;
  readonly totalout?: string;
};

export type CashdroOperationPayload = {
  readonly operation?: CashdroOperationResult;
  readonly messages?: readonly string[];
  readonly withError?: 'false' | 'true';
};

export type CashdroResponseEnvelope = {
  readonly code?: number;
  readonly response?: Record<string, unknown>;
};

export type CashdroCredentials = {
  readonly ip: string;
  readonly username: string;
  readonly password: string;
  readonly forceHttp?: boolean;
};

/** Protocol used for Cashdro requests (payment_cashdro/cashdro_service: forceHttp => http:). */
export function selectCashdroProtocol(forceHttp: boolean, locationProtocol: string): string {
  return forceHttp ? 'http:' : locationProtocol;
}

/** Build the full Cashdro request URL with operation credentials and params. */
export function buildCashdroRequestUrl(input: {
  readonly ip: string;
  readonly username: string;
  readonly password: string;
  readonly operation: string;
  readonly params?: Readonly<Record<string, string | number>>;
  readonly forceHttp?: boolean;
  readonly locationProtocol?: string;
}): string {
  const protocol = selectCashdroProtocol(
    input.forceHttp ?? false,
    input.locationProtocol ?? 'https:',
  );
  const query = new URLSearchParams({
    operation: input.operation,
    name: input.username,
    password: input.password,
  });
  for (const [key, value] of Object.entries(input.params ?? {})) {
    query.set(key, String(value));
  }
  return `${protocol}//${input.ip}${CASHDRO_URL}?${query.toString()}`;
}

/** Cashdro operation type for a payment amount in cents (negative => refund). */
export function getCashdroOperationType(amountInCents: number): number {
  return amountInCents < 0 ? REFUND_TRANSACTION_TYPE : PAYMENT_TRANSACTION_TYPE;
}

/** startOperation parameters for a POS amount expressed in cents. */
export function buildStartOperationParams(amountInCents: number): {
  readonly type: number;
  readonly parameters: string;
} {
  return {
    type: getCashdroOperationType(amountInCents),
    parameters: JSON.stringify({ amount: String(Math.abs(amountInCents)) }),
  };
}

export function buildAcknowledgeOperationParams(operationId: string): {
  readonly operationId: string;
} {
  return { operationId };
}

export function buildAskOperationParams(operationId: string): {
  readonly operationId: string;
} {
  return { operationId };
}

/** finishOperation parameters used by cancel. */
export function buildCancelOperationParams(operationId: string): {
  readonly operationId: string;
  readonly type: number;
} {
  return { operationId, type: CANCEL_TRANSACTION_TYPE };
}

/** Validate a Cashdro JSON envelope and return its response payload. */
export function parseCashdroResponse<T = unknown>(envelope: CashdroResponseEnvelope): T {
  if (envelope.code !== SUCCESS_RESULT_CODE) {
    const message = envelope.response?.['errorMessage'];
    throw new Error(typeof message === 'string' && message ? message : 'Cashdro request failed');
  }
  return (envelope.response ?? {}) as T;
}

/** Extract an executing operation id, or null when none is active. */
export function extractExecutingOperationId(response: {
  readonly operation?: { readonly OperationId?: string | number } | null;
}): string | null {
  const operationId = response.operation?.OperationId;
  if (operationId !== undefined && operationId !== null && Number(operationId) > 0) {
    return String(operationId);
  }
  return null;
}

/** Parse the amount inserted reported by an askOperation response. */
export function extractAmountInserted(
  operation:
    | {
        readonly operation?: { readonly totalin?: string | number } | null;
      }
    | null
    | undefined,
): number {
  const raw = operation?.operation?.totalin;
  if (raw === undefined || raw === null || raw === '') return 0;
  return parseInt(String(raw), 10);
}

export function isOperationFinished(state: string | undefined): boolean {
  return state === OPERATION_STATE.FINISHED;
}

/** Convert a Cashdro cents amount to a POS currency amount and round it. */
export function cashdroAmountToPosAmount(
  amountInCents: string | number,
  decimalPlaces: number,
  round: (amount: number) => number,
): number {
  const cents = typeof amountInCents === 'string' ? parseInt(amountInCents, 10) : amountInCents;
  const amount = cents / Math.pow(10, decimalPlaces);
  return round(amount);
}

/** Convert a POS amount to Cashdro cents (Math.round, as the POS payment interface does). */
export function posAmountToCashdroCents(amount: number, decimalPlaces: number): number {
  return Math.round(amount * Math.pow(10, decimalPlaces));
}

export type CashdroCompletionResolution =
  | { readonly status: 'cancelled'; readonly netAmount: number }
  | { readonly status: 'paid'; readonly netAmount: number; readonly transactionId: string };

/**
 * Resolve a finished Cashdro operation into a POS payment outcome.
 * Net amount is rounded(moneyIn - moneyOut); zero means cancelled.
 */
export function resolveCashdroCompletion(input: {
  readonly operation: CashdroOperationResult;
  readonly decimalPlaces: number;
  readonly round: (amount: number) => number;
}): CashdroCompletionResolution {
  const moneyIn = cashdroAmountToPosAmount(
    input.operation.totalin ?? '0',
    input.decimalPlaces,
    input.round,
  );
  const moneyOut = Math.abs(
    cashdroAmountToPosAmount(input.operation.totalout ?? '0', input.decimalPlaces, input.round),
  );
  const netAmount = input.round(moneyIn - moneyOut);
  if (netAmount === 0) {
    return { status: 'cancelled', netAmount };
  }
  return {
    status: 'paid',
    netAmount,
    transactionId: String(input.operation.operationid ?? ''),
  };
}

/** True when a payment line is the active Cashdro line waiting for completion/cancel. */
export function isActiveCashdroPaymentStatus(status: string | null | undefined): boolean {
  return status === 'waiting' || status === 'waitingCancel';
}

/** Build the backend diagnostics URL for a Cashdro machine. */
export function buildCashdroDiagnosticsUrl(input: {
  readonly ip: string;
  readonly useLna: boolean;
  readonly locationProtocol?: string;
}): string {
  const protocol = input.useLna ? 'http:' : (input.locationProtocol ?? 'https:');
  return `${protocol}//${input.ip}/Cashdro3Web/#/diagnosis/false`;
}

/** Build the downloaded log filename used by the admin button. */
export function buildCashdroLogFilename(timestamp: string): string {
  return `cashdro_logs_${timestamp}.txt`;
}
