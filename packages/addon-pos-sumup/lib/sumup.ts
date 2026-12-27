// Pure ports of Odoo 20 pos_sumup payment-method decisions.
// Source: odoo-old/addons/pos_sumup/models/pos_payment_method.py (pinned 67611077d3ee)
//   _sumup_pair_reader            :18-52
//   _get_terminal_provider_selection :59-60
//   _check_sumup_terminal_id      :87-123
//   create / write                :125-164
//   _check_sumup_access           :166-168
//   sumup_get_checkout_status     :170-185
//   _sumup_resolve_transaction_id :187-204
//   _sumup_notification_url       :206-217
//   sumup_pay                     :219-258
//   sumup_refund                  :260-294
//   sumup_cancel                  :296-310
//
// HTTP calls, ORM reads/writes, hash signing/verification and the bus are the
// caller's. This module builds requests and classifies outcomes.

import { toMinorAmount, toRefundMinorAmount } from './amount';
import { SUMUP_API_URL, SUMUP_REQUEST_TIMEOUT_SECONDS } from './constants';

/** A SumUp payment-method provider selection entry. */
export const SUMUP_PROVIDER = 'sumup' as const;
export const SUMUP_PROVIDER_LABEL = 'SumUp';

/** Append the SumUp provider to Odoo's terminal provider selection. */
export function getTerminalProviderSelection<T extends string>(
  base: readonly (readonly [T, string])[],
): readonly (readonly [T | typeof SUMUP_PROVIDER, string])[] {
  return [...base, [SUMUP_PROVIDER, SUMUP_PROVIDER_LABEL] as const];
}

export interface SumupRequest {
  readonly method: 'GET' | 'POST';
  readonly url: string;
  readonly headers: { readonly Authorization: string };
  readonly json?: unknown;
  readonly timeoutSeconds: number;
}

function auth(apiKey: string): { readonly Authorization: string } {
  return { Authorization: `Bearer ${apiKey}` };
}

function post(url: string, apiKey: string, json: unknown): SumupRequest {
  return {
    method: 'POST',
    url,
    headers: auth(apiKey),
    json,
    timeoutSeconds: SUMUP_REQUEST_TIMEOUT_SECONDS,
  };
}

function get(url: string, apiKey: string): SumupRequest {
  return {
    method: 'GET',
    url,
    headers: auth(apiKey),
    timeoutSeconds: SUMUP_REQUEST_TIMEOUT_SECONDS,
  };
}

export interface PairReaderInput {
  readonly merchantCode: string | null | undefined;
  readonly apiKey: string;
  readonly pairingCode: string;
  readonly name: string;
}

export type PairReaderPlan =
  | { readonly ok: false; readonly reason: 'missing-merchant-code' }
  | { readonly ok: true; readonly request: SumupRequest };

/**
 * Build the reader-pairing request. Odoo raises "Please set the SumUp
 * merchant code first." when the merchant code is missing, before any HTTP.
 */
export function planPairReader(input: PairReaderInput): PairReaderPlan {
  if (!input.merchantCode) {
    return { ok: false, reason: 'missing-merchant-code' };
  }
  return {
    ok: true,
    request: post(`${SUMUP_API_URL}/v0.1/merchants/${input.merchantCode}/readers`, input.apiKey, {
      pairing_code: input.pairingCode,
      name: `Odoo - ${input.name}`,
    }),
  };
}

/**
 * Reader id returned by a successful pairing response. Odoo reads
 * response.json()["id"]; returns null when the shape does not match.
 */
export function readPairedReaderId(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const id = (body as Record<string, unknown>).id;
  return typeof id === 'string' && id ? id : null;
}

/** Messages for the pairing precondition and transport failures. */
export const SUMUP_MESSAGES = {
  missingMerchantCode: 'Please set the SumUp merchant code first.',
  couldNotReach: 'Could not reach SumUp. Please try again in a moment.',
  couldNotReachRetry: 'Could not reach SumUp. Please try again.',
  noAccess: 'You do not have the necessary permissions to make a SumUp payment.',
  refundNotSumup: "SumUp can't refund a transaction not paid with SumUp.",
  refundTransactionNotFound: "Couldn't find a transaction corresponding to this payment.",
} as const;

export function formatPairingError(detail: string): string {
  return `Could not pair the reader: ${detail}`;
}

/**
 * Extract the error detail from a failed pairing response. Odoo tries
 * response.json().get("detail") then falls back to response.text; a JSON
 * decode failure also falls back to the response text.
 */
export function extractPairingErrorDetail(body: unknown, fallbackText: string): string {
  return extractStringField(body, ['detail']) ?? fallbackText;
}

/**
 * Extract the error detail from a failed pay response. Odoo reads
 * response.json().get("errors").get("detail") and catches only JSON decode
 * errors (ValueError); a missing "errors" object would raise in Odoo. The
 * port returns the fallback when the shape does not match.
 */
export function extractPayErrorDetail(body: unknown, fallbackText: string): string {
  return extractStringField(body, ['errors', 'detail']) ?? fallbackText;
}

function extractStringField(body: unknown, path: readonly string[]): string | null {
  let current: unknown = body;
  for (const key of path) {
    if (!current || typeof current !== 'object') return null;
    current = (current as Record<string, unknown>)[key];
  }
  return typeof current === 'string' && current ? current : null;
}

// --- terminal-id uniqueness (constraint) -----------------------------------

export type TerminalConflictReason = 'same-company' | 'other-company';

export interface TerminalConflict {
  readonly reason: TerminalConflictReason;
  readonly terminalId: string;
  readonly paymentMethodName: string;
  readonly companyName?: string;
}

export interface ExistingTerminalOwner {
  readonly companyId: unknown;
  readonly companyName: string;
  readonly displayName: string;
}

/**
 * Decide the uniqueness conflict for a SumUp terminal id. Odoo searches for
 * another payment method with the same terminal id (sudo, cross-company) and
 * raises a different message when it belongs to the same company vs another.
 */
export function checkTerminalIdConflict(input: {
  readonly terminalId: string | null | undefined;
  readonly companyId: unknown;
  readonly existing: ExistingTerminalOwner | null;
}): TerminalConflict | null {
  if (!input.terminalId || !input.existing) return null;
  if (input.existing.companyId === input.companyId) {
    return {
      reason: 'same-company',
      terminalId: input.terminalId,
      paymentMethodName: input.existing.displayName,
    };
  }
  return {
    reason: 'other-company',
    terminalId: input.terminalId,
    companyName: input.existing.companyName,
    paymentMethodName: input.existing.displayName,
  };
}

export function formatTerminalConflict(conflict: TerminalConflict): string {
  if (conflict.reason === 'same-company') {
    return `Reader ${conflict.terminalId} is already used on payment method ${conflict.paymentMethodName}.`;
  }
  return `Reader ${conflict.terminalId} is already used in company ${conflict.companyName ?? ''} on payment method ${conflict.paymentMethodName}.`;
}

// --- pairing value planning (create / write) --------------------------------

export interface PairingValues {
  readonly sumupMerchantCode: string | null | undefined;
  readonly sumupApiKey: string | null | undefined;
  readonly sumupPairingCode: string | null | undefined;
  readonly name: string;
}

/**
 * Values to write after a successful pairing: store the reader id and clear
 * the one-time pairing code. Odoo sets sumup_pairing_code to False.
 */
export function applyPairedReader<T extends Record<string, unknown>>(
  values: T,
  readerId: string,
): Omit<T, 'sumup_pairing_code' | 'sumup_terminal_id'> & {
  sumup_terminal_id: string;
  sumup_pairing_code: false;
} {
  return { ...values, sumup_terminal_id: readerId, sumup_pairing_code: false };
}

/**
 * Resolve the pairing inputs for a write() on one record: vals override the
 * record's stored values (merchant code and api key via vals.get(..., record),
 * name comes from the record display_name).
 */
export function resolveWritePairingInput(
  record: {
    readonly sumupMerchantCode: string | null | undefined;
    readonly sumupApiKey: string | null | undefined;
    readonly displayName: string;
  },
  vals: {
    readonly sumupMerchantCode?: string | null;
    readonly sumupApiKey?: string | null;
    readonly sumupPairingCode: string;
  },
): PairReaderInput {
  return {
    merchantCode:
      vals.sumupMerchantCode !== undefined ? vals.sumupMerchantCode : record.sumupMerchantCode,
    apiKey: (vals.sumupApiKey !== undefined ? vals.sumupApiKey : record.sumupApiKey) ?? '',
    pairingCode: vals.sumupPairingCode,
    name: record.displayName,
  };
}

/** Whether a values dict requests pairing (a truthy pairing code). */
export function hasPairingCode(values: {
  readonly sumupPairingCode?: string | null | false;
}): boolean {
  return Boolean(values.sumupPairingCode);
}

// --- access -----------------------------------------------------------------

export interface SumupAccessInput {
  readonly isSuperuser: boolean;
  readonly hasPosUserGroup: boolean;
}

/** Odoo allows su, or a user in point_of_sale.group_pos_user. */
export function canAccessSumup(input: SumupAccessInput): boolean {
  return input.isSuperuser || input.hasPosUserGroup;
}

// --- request builders -------------------------------------------------------

export function buildCheckoutStatusRequest(input: {
  readonly merchantCode: string;
  readonly terminalId: string;
  readonly apiKey: string;
  readonly checkoutId: string;
}): SumupRequest {
  return get(
    `${SUMUP_API_URL}/v0.1/merchants/${input.merchantCode}/readers/${input.terminalId}/checkout/${input.checkoutId}`,
    input.apiKey,
  );
}

/** URL for the transaction-lookup GET (client_transaction_id query param). */
export function buildResolveTransactionUrl(input: {
  readonly merchantCode: string;
  readonly clientTransactionId: string;
}): string {
  const query = `client_transaction_id=${encodeURIComponent(input.clientTransactionId)}`;
  return `${SUMUP_API_URL}/v2.1/merchants/${input.merchantCode}/transactions?${query}`;
}

export function buildResolveTransactionRequest(input: {
  readonly merchantCode: string;
  readonly apiKey: string;
  readonly clientTransactionId: string;
}): SumupRequest {
  return get(buildResolveTransactionUrl(input), input.apiKey);
}

/**
 * Resolve the SumUp transaction id from a transactions lookup response.
 * Odoo returns response.json().get("id") or False on a missing id / request
 * error (the request error is the caller's concern).
 */
export function readResolvedTransactionId(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const id = (body as Record<string, unknown>).id;
  return typeof id === 'string' && id ? id : null;
}

export interface PayRequestInput {
  readonly merchantCode: string;
  readonly terminalId: string;
  readonly apiKey: string;
  readonly amount: number;
  readonly currencyName: string;
  readonly minorUnit: number;
  readonly returnUrl: string;
}

/** Checkout request sent to the reader. Amount is converted to minor units. */
export function buildPayRequest(input: PayRequestInput): SumupRequest {
  return post(
    `${SUMUP_API_URL}/v0.1/merchants/${input.merchantCode}/readers/${input.terminalId}/checkout`,
    input.apiKey,
    {
      total_amount: {
        currency: input.currencyName,
        minor_unit: input.minorUnit,
        value: toMinorAmount(input.amount, input.minorUnit),
      },
      return_url: input.returnUrl,
    },
  );
}

export interface RefundGuardInput {
  readonly originalPaymentFound: boolean;
  readonly resolvedTransactionId: string | null;
}

export type RefundGuardResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'not-sumup-payment' | 'transaction-not-found' };

/**
 * Odoo refuses a refund when no original pos.payment exists for the
 * client_transaction_id with provider sumup, or when the SumUp transaction id
 * cannot be resolved.
 */
export function checkRefundGuard(input: RefundGuardInput): RefundGuardResult {
  if (!input.originalPaymentFound) {
    return { ok: false, reason: 'not-sumup-payment' };
  }
  if (!input.resolvedTransactionId) {
    return { ok: false, reason: 'transaction-not-found' };
  }
  return { ok: true };
}

export function buildRefundRequest(input: {
  readonly merchantCode: string;
  readonly apiKey: string;
  readonly transactionId: string;
  readonly amount: number;
  readonly minorUnit: number;
}): SumupRequest {
  return post(
    `${SUMUP_API_URL}/v1.0/merchants/${input.merchantCode}/payments/${input.transactionId}/refunds`,
    input.apiKey,
    { amount: toRefundMinorAmount(input.amount, input.minorUnit) },
  );
}

export function buildCancelRequest(input: {
  readonly merchantCode: string;
  readonly terminalId: string;
  readonly apiKey: string;
  readonly returnUrl: string;
}): SumupRequest {
  return post(
    `${SUMUP_API_URL}/v0.1/merchants/${input.merchantCode}/readers/${input.terminalId}/terminate`,
    input.apiKey,
    { return_url: input.returnUrl },
  );
}

/**
 * Build the signed notification return_url. Odoo computes a hash_sign token
 * over scope "pos_sumup" with payload {payment_method_id: id} and a 1 hour
 * expiration, then appends it as the 'token' query parameter. The caller
 * supplies the base URL and the computed token.
 */
export function buildNotificationUrl(input: {
  readonly baseUrl: string;
  readonly token: string;
}): string {
  const query = `token=${encodeURIComponent(input.token)}`;
  return `${input.baseUrl.replace(/\/$/, '')}/pos_sumup/notification?${query}`;
}

/** Payload signed into the notification token. */
export function buildNotificationTokenPayload(paymentMethodId: number): {
  payment_method_id: number;
} {
  return { payment_method_id: paymentMethodId };
}
