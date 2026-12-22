/**
 * The PDP late payment penalty rate cache and IAP exchange, without the ORM.
 */

import { toDate, toIsoDate, type IsoDate } from './dates';

/** Path appended to the PDP server URL (`late_payment_penalty_rate.py:56`). */
export const LATE_PAYMENT_PENALTY_RATES_PATH = '/api/pdp/1/late_payment_penalty_rates';

/** One element of the IAP JSON-RPC response. */
export interface LatePaymentPenaltyRateResponse {
  period_start: string;
  late_payment_penalty_rate: number | string;
}

/** JSON-RPC parameters sent to the PDP server. */
export interface LatePaymentPenaltyRatesParams {
  period_starts: string[];
}

/** Raised when the IAP response does not describe exactly the requested periods. */
export class LatePaymentPenaltyRatesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LatePaymentPenaltyRatesError';
  }
}

/** Build the rates endpoint URL from the PDP server URL. */
export function latePaymentPenaltyRatesUrl(serverUrl: string): string {
  return `${serverUrl}${LATE_PAYMENT_PENALTY_RATES_PATH}`;
}

/**
 * Request parameters for the rates endpoint.
 *
 * Mirrors `_fetch_rates` (`late_payment_penalty_rate.py:54-60`): each period
 * start is serialized with `fields.Date.to_string` (`YYYY-MM-DD`).
 */
export function buildRatesRequestParams(
  periodStarts: readonly IsoDate[],
): LatePaymentPenaltyRatesParams {
  return { period_starts: periodStarts.map(normalizePeriodStart) };
}

function normalizePeriodStart(periodStart: IsoDate): IsoDate {
  const date = toDate(periodStart);
  if (!date) {
    throw new Error(`Invalid period start: ${periodStart}`);
  }
  return toIsoDate(date);
}

function toRate(value: number | string): number {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    return Number(value);
  }
  throw new TypeError(`Invalid late payment penalty rate: ${String(value)}`);
}

/**
 * Parse an IAP rates response into a period-to-rate mapping.
 *
 * Mirrors `_parse_rates_response` (`late_payment_penalty_rate.py:70-77`): each
 * `period_start` is converted with `fields.Date.to_date` and each rate with
 * `float`; duplicate periods keep the last value like a Python dict
 * comprehension. The period set must equal the requested set exactly,
 * otherwise a `ValueError("The IAP response does not match the requested
 * periods.")` is raised.
 */
export function parseRatesResponse(
  response: readonly LatePaymentPenaltyRateResponse[],
  periodStarts: readonly IsoDate[],
): Record<IsoDate, number> {
  const ratesByPeriod: Record<IsoDate, number> = {};
  for (const values of response) {
    const periodStart = toDate(values.period_start);
    if (!periodStart) {
      throw new TypeError(`Invalid period start: ${values.period_start}`);
    }
    ratesByPeriod[toIsoDate(periodStart)] = toRate(values.late_payment_penalty_rate);
  }
  const requested = new Set(periodStarts.map(normalizePeriodStart));
  const returned = Object.keys(ratesByPeriod);
  if (
    returned.length !== requested.size ||
    returned.some((periodStart) => !requested.has(periodStart))
  ) {
    throw new LatePaymentPenaltyRatesError(
      'The IAP response does not match the requested periods.',
    );
  }
  return ratesByPeriod;
}

/**
 * Requested period starts that are absent from the cached rates, sorted.
 *
 * Mirrors `sorted(set(period_starts) - rates_by_period.keys())`
 * (`late_payment_penalty_rate.py:32`).
 */
export function missingPeriods(
  periodStarts: readonly IsoDate[],
  ratesByPeriod: Readonly<Record<IsoDate, number>>,
): IsoDate[] {
  const known = new Set(Object.keys(ratesByPeriod));
  const missing = new Set(
    periodStarts.map(normalizePeriodStart).filter((periodStart) => !known.has(periodStart)),
  );
  return [...missing].sort();
}

/**
 * Cached rates completed with one fetch for the missing periods.
 *
 * Mirrors `_get_rates` (`late_payment_penalty_rate.py:25-44`) without the
 * search/create: cached periods are kept, the missing ones are fetched once in
 * sorted order and only a non-empty result is merged (Python's truthiness of a
 * dict).
 */
export function resolveRates(
  periodStarts: readonly IsoDate[],
  cachedRates: Readonly<Record<IsoDate, number>>,
  fetchMissing: (missingPeriods: readonly IsoDate[]) => Record<IsoDate, number>,
): Record<IsoDate, number> {
  const ratesByPeriod = { ...cachedRates };
  const missing = missingPeriods(periodStarts, ratesByPeriod);
  if (missing.length > 0) {
    const fetchedRates = fetchMissing(missing);
    if (Object.keys(fetchedRates).length > 0) {
      Object.assign(ratesByPeriod, fetchedRates);
    }
  }
  return ratesByPeriod;
}

export interface FetchRatesInput {
  /** PDP server URL, resolved by the caller from the proxy user. */
  serverUrl: string;
  periodStarts: readonly IsoDate[];
  /** JSON-RPC transport, e.g. `iap_tools.iap_jsonrpc`. */
  rpc: (
    url: string,
    params: LatePaymentPenaltyRatesParams,
  ) => readonly LatePaymentPenaltyRateResponse[];
  /** Receives the swallowed error, like Odoo's `_logger.info`. */
  onError?: (error: unknown) => void;
}

/**
 * Fetch and parse penalty rates, returning no rates on any failure.
 *
 * Mirrors `_fetch_rates` (`late_payment_penalty_rate.py:46-68`): the server
 * URL comes from the PDP proxy user, the response is parsed, and
 * `RequestException`, `KeyError`, `TypeError` and `ValueError` are logged and
 * turned into an empty mapping. JS has no equivalent exception classes, so any
 * thrown error is treated the same way; the URL lookup and IAP transport are
 * injected.
 */
export function fetchRates(input: FetchRatesInput): Record<IsoDate, number> {
  try {
    const response = input.rpc(
      latePaymentPenaltyRatesUrl(input.serverUrl),
      buildRatesRequestParams(input.periodStarts),
    );
    return parseRatesResponse(response, input.periodStarts);
  } catch (error) {
    input.onError?.(error);
    return {};
  }
}
