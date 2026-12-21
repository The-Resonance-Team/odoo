import { IdLocalizationError } from './errors';
import { odooUrlJoin } from './urls';

/**
 * The QRIS HTTP contract
 * (odoo-old/addons/l10n_id/models/res_bank.py:10-25, 87-97, 135-151).
 *
 * Only URL building, request parameters and response mapping are ported. The
 * `requests.get` call, its timeout and the ValidationError raising stay in the
 * ledger as gaps; the caller performs the request with these values and renders
 * the returned outcome.
 */

export const QRIS_API_BASE_URL = 'https://qris.online/restapi/qris/';
/** `QRIS_TIMEOUT = 35` (res_bank.py:10), in seconds. */
export const QRIS_TIMEOUT_SECONDS = 35;
/** The QRIS response is always Asia/Jakarta time, UTC+07:00 (res_bank.py:106-107). */
export const QRIS_JAKARTA_UTC_OFFSET_HOURS = 7;

/** `urljoin('https://qris.online/restapi/qris/', endpoint)`. */
export function idQrisRequestUrl(endpoint: string): string {
  return odooUrlJoin(QRIS_API_BASE_URL, endpoint);
}

/** `int(amount)`: Python truncates toward zero. */
function intOf(amount: number): number {
  return Math.trunc(amount);
}

/** Odoo Datetime wire format: naive UTC `YYYY-MM-DD HH:MM:SS`. */
export function formatOdooDatetime(value: Date): string {
  return value.toISOString().slice(0, 19).replace('T', ' ');
}

export interface IdQrisCreateInvoiceParamsInput {
  readonly apiKey: string;
  readonly merchantId: string;
  readonly freeCommunication: string;
  readonly structuredCommunication: string;
  readonly amount: number;
}

/**
 * `show_qris.php` create-invoice parameters (res_bank.py:87-93).
 * `cliTrxNumber` is Python's `free_communication or structured_communication`.
 */
export function idQrisCreateInvoiceParams(
  input: IdQrisCreateInvoiceParamsInput,
): Record<string, string | number> {
  return {
    do: 'create-invoice',
    apikey: input.apiKey,
    mID: input.merchantId,
    cliTrxNumber: input.freeCommunication || input.structuredCommunication,
    cliTrxAmount: intOf(input.amount),
  };
}

export interface IdQrisCheckStatusParamsInput {
  readonly apiKey: string;
  readonly merchantId: string;
  readonly invoiceId: string;
  readonly amount: number;
  readonly creationDatetime: Date;
}

/** `checkpaid_qris.php` checkStatus parameters (res_bank.py:135-151). */
export function idQrisCheckStatusParams(
  input: IdQrisCheckStatusParamsInput,
): Record<string, string | number> {
  return {
    do: 'checkStatus',
    apikey: input.apiKey,
    mID: input.merchantId,
    invid: input.invoiceId,
    trxvalue: input.amount,
    trxdate: formatOdooDatetime(input.creationDatetime),
  };
}

/**
 * `fields.Datetime.to_datetime(qris_request_date) - timedelta(hours=7)`
 * (res_bank.py:106-107): the API sends Jakarta wall-clock time; the returned
 * Date is the corresponding UTC instant.
 */
export function idQrisRequestDateToUtc(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) {
    throw new IdLocalizationError(
      'invalid_qris_date',
      `invalid_qris_date: ${JSON.stringify(value)} is not 'YYYY-MM-DD HH:MM:SS'`,
    );
  }
  const [, year, month, day, hour, minute, second] = match.map(Number) as number[];
  const wallClockMs = Date.UTC(year!, month! - 1, day!, hour!, minute!, second!);
  return new Date(wallClockMs - QRIS_JAKARTA_UTC_OFFSET_HOURS * 60 * 60 * 1000);
}

/** The JSON body QRIS returns; `data` is a mapping on success, a string on failure. */
export interface IdQrisApiResponse {
  readonly status?: string;
  readonly data?: Readonly<Record<string, unknown>> | string | null;
}

export interface IdQrisTransactionValues {
  readonly model: string;
  readonly modelId: string;
  readonly qrisInvoiceId: string | null;
  readonly qrisAmount: number;
  readonly qrisCreationDatetime: Date;
  readonly qrisContent: string | null;
  readonly bankId: number | bigint;
}

export type IdQrisCreateInvoiceOutcome =
  | {
      readonly kind: 'ok';
      readonly content: string | null;
      readonly transaction: IdQrisTransactionValues | null;
    }
  | {
      readonly kind: 'failed';
      /** `response.get('data')`, passed to Odoo's ValidationError unchanged. */
      readonly errorData: unknown;
    };

export interface IdQrisCreateInvoiceOutcomeInput {
  readonly response: IdQrisApiResponse;
  readonly amount: number;
  readonly bankId: number | bigint;
  /** `qris_model` context; a transaction is recorded only when both are set. */
  readonly model: string | null;
  readonly modelId: string | null;
}

function asRecord(value: unknown): Readonly<Record<string, unknown>> | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Readonly<Record<string, unknown>>;
}

function stringOrNull(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return String(value);
}

/**
 * The outcome of a create-invoice call (res_bank.py:94-117): a failed status
 * yields Odoo's error data, otherwise the QR content plus, when the context
 * names a model and id, the transaction values to store. A success response
 * without a date is invalid (Odoo would raise on it).
 */
export function idQrisCreateInvoiceOutcome(
  input: IdQrisCreateInvoiceOutcomeInput,
): IdQrisCreateInvoiceOutcome {
  if (input.response.status === 'failed') {
    return { kind: 'failed', errorData: input.response.data };
  }
  const data = asRecord(input.response.data);
  if (data === null) {
    throw new IdLocalizationError(
      'invalid_qris_response',
      'invalid_qris_response: create-invoice succeeded without a data mapping',
    );
  }
  const content = stringOrNull(data['qris_content']);
  if (!(input.model && input.modelId)) {
    return { kind: 'ok', content, transaction: null };
  }
  const requestDate = stringOrNull(data['qris_request_date']);
  if (requestDate === null) {
    throw new IdLocalizationError(
      'invalid_qris_response',
      'invalid_qris_response: create-invoice data has no qris_request_date',
    );
  }
  return {
    kind: 'ok',
    content,
    transaction: {
      model: input.model,
      modelId: input.modelId,
      qrisInvoiceId: stringOrNull(data['qris_invoiceid']),
      qrisAmount: intOf(input.amount),
      qrisCreationDatetime: idQrisRequestDateToUtc(requestDate),
      qrisContent: content,
      bankId: input.bankId,
    },
  };
}
