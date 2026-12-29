import type {
  DpopayPaymentStatusDecision,
  DpopayResponse,
  DpopayTransactionResultUpdate,
} from './types';
import { DPOPAY_TERMINAL_IDLE_DISPLAY_TEXT } from './payment-method';

/**
 * Odoo 20 JS `PaymentDPOPay.toAlphanumeric`: strips every non-alphanumeric
 * character. Used to build the DPO Pay source id.
 */
export function toDpopayAlphanumeric(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, '');
}

/**
 * Odoo 20 JS `sendPaymentRequest` guard: transaction amount must be > 0.
 */
export function isDpopayTransactionAmountValid(amount: number): boolean {
  return amount > 0;
}

/**
 * Odoo 20 JS amount conversion for DPO Pay requests: amount is converted to the
 * smallest currency unit as a rounded decimal string.
 *
 * `Math.round(paymentLine.amount * Math.pow(10, currency.decimal_places)).toString()`
 */
export function toDpopaySmallestUnitAmount(amount: number, decimalPlaces: number): string {
  return Math.round(amount * Math.pow(10, decimalPlaces)).toString();
}

/**
 * Odoo 20 JS source id construction for a DPO Pay start-transaction request.
 *
 * The id is: 4-char config name prefix + last 5 chars of order uuid + random
 * suffix, all alphanumeric, total length 15 chars.
 */
export function buildDpopaySourceId(input: {
  configName: string;
  orderUuid: string;
  randomUuid: string;
}): string {
  const configPrefix = toDpopayAlphanumeric(input.configName).slice(0, 4);
  const orderUuidSuffix = toDpopayAlphanumeric(input.orderUuid).slice(-5);
  const remaining = 15 - (configPrefix.length + orderUuidSuffix.length);
  const randomUuidSuffix = toDpopayAlphanumeric(input.randomUuid).slice(-remaining);
  return configPrefix + orderUuidSuffix + randomUuidSuffix;
}

/**
 * Odoo 20 JS `_checkTerminalStatus`: the terminal is ready only when DPO Pay
 * reports "NO TXN / SYSTEM IDLE".
 */
export function isDpopayTerminalIdle(response: DpopayResponse | null | undefined): boolean {
  return response?.['displayText'] === DPOPAY_TERMINAL_IDLE_DISPLAY_TEXT;
}

/**
 * Odoo 20 JS `_attemptTransactionRecovery` status decision:
 * - missing/error response => null (caller surfaces error) unless "Transaction not found"
 * - not found / not successful => false (no recovery)
 * - successful => true (caller should fetch result)
 */
export function interpretDpopayRecoveryStatus(
  response: DpopayResponse | null | undefined,
): true | false | null {
  if (!response || Boolean(response['errorMessage'])) {
    if (response?.['errorMessage'] === 'Transaction not found') {
      return false;
    }
    return null;
  }
  if (response['success'] !== true) {
    return false;
  }
  return true;
}

/**
 * Odoo 20 JS `_attemptTransactionRecovery` result decision for a fetched
 * transaction result after a successful status recovery.
 */
export function interpretDpopayRecoveryResult(
  response: DpopayResponse | null | undefined,
): true | false | null {
  if (!response || Boolean(response['errorMessage'])) {
    return null;
  }
  if (response['success'] !== true) {
    return false;
  }
  return true;
}

/**
 * Odoo 20 JS `_paymentStatusRequestHandler` decision tree.
 * The caller owns polling, delays, dialogs and RPC; this function only
 * classifies the response.
 */
export function interpretDpopayPaymentStatus(
  response: DpopayResponse | null | undefined,
): DpopayPaymentStatusDecision {
  if (!response || Boolean(response['errorMessage'])) {
    // Odoo 20: when there is a response object, status becomes retry; when the
    // request itself failed (no response), the handler sets force_done.
    return {
      kind: 'error',
      message:
        readString(response, 'errorMessage') ??
        (response && response['errorMessage'] != null ? String(response['errorMessage']) : null),
      lineStatus: response ? 'retry' : 'force_done',
    };
  }

  if (response['offline'] === true) {
    return { kind: 'offline' };
  }
  if (response['declined'] === true) {
    return { kind: 'declined' };
  }
  if (response['complete'] === true && response['success'] !== true) {
    return { kind: 'unsuccessful' };
  }
  if (response['complete'] === true) {
    return { kind: 'complete', sourceId: readString(response, 'sourceid') ?? null };
  }

  // Not complete: caller should keep polling.
  return { kind: 'poll' };
}

/**
 * Whether a DPO Pay poll response means "keep polling".
 * Odoo 20 polls again when the response has no terminal error/offline/declined
 * and is not complete.
 */
export function shouldPollDpopayStatus(response: DpopayResponse | null | undefined): boolean {
  if (!response || typeof response !== 'object') {
    return false;
  }
  if (typeof response['errorMessage'] === 'string' && response['errorMessage']) {
    return false;
  }
  if (response['offline'] === true || response['declined'] === true) {
    return false;
  }
  if (response['complete'] === true) {
    return false;
  }
  return true;
}

/**
 * Odoo 20 JS `_saveTransactionResult`: maps a DPO Pay transaction result to
 * POS payment line fields.
 */
export function buildDpopayTransactionResultUpdate(
  response: DpopayResponse,
): DpopayTransactionResultUpdate {
  const dataMap = asRecord(response['dataMap']);
  const mno = readString(dataMap, 'MNO');
  const update: DpopayTransactionResultUpdate = {
    payment_method_issuer_bank: response['Acquirer Name'],
    payment_method_authcode: response['authCode'],
    cardholder_name: response['CardHolderName'],
    card_no: lastChars(readString(response, 'panMasked'), 4),
    card_brand: response['cardType'],
    payment_method_payment_mode: mno ? `${mno} Mobile Money` : 'CARD',
    dpopay_rrn: response['rrn'],
    payment_date: formatDpopayPaymentDate(
      readString(response, 'TransactionDate'),
      readString(response, 'TransactionTime'),
    ),
  };

  if (dataMap) {
    update.dpopay_transaction_ref = dataMap['Transaction Ref'];
    update.dpopay_mobile_money_phone = lastChars(readString(dataMap, 'Phone Number'), 4);
  }

  return update;
}

/**
 * Parse DPO Pay's dd/MM/yyyy HH:mm date+time strings into an Odoo-like
 * `yyyy-MM-dd HH:mm:ss` wall-clock string.
 *
 * Odoo 20 JS uses luxon DateTime.fromFormat followed by serializeDateTime,
 * which also applies timezone serialization; that timezone conversion is
 * runtime-dependent and not reproduced here. This helper preserves the parsed
 * wall-clock value and is explicit about invalid/missing input.
 */
export function formatDpopayPaymentDate(
  dateString: string | undefined,
  timeString: string | undefined,
): string | undefined {
  if (!dateString || !timeString) {
    return undefined;
  }
  const dateMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dateString);
  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(timeString);
  if (!dateMatch || !timeMatch) {
    return undefined;
  }
  const [, dd, mm, yyyy] = dateMatch;
  const [, hh, min, ss] = timeMatch;
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss ?? '00'}`;
}

/**
 * Odoo 20 JS cancel handler: a truthy responseCode means the cancel request was
 * accepted.
 */
export function isDpopayCancelAccepted(response: DpopayResponse | null | undefined): boolean {
  return Boolean(response?.['responseCode']);
}

function asRecord(value: unknown): DpopayResponse | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }
  return value as DpopayResponse;
}

function readString(response: DpopayResponse | null | undefined, key: string): string | undefined {
  if (!response || typeof response !== 'object') {
    return undefined;
  }
  const value = response[key];
  return typeof value === 'string' ? value : undefined;
}

function lastChars(value: string | undefined, count: number): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  return value.slice(-count);
}
