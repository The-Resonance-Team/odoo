// Pure ports of the pos.config computes and checks of Odoo 20.
// Source: odoo-old/addons/point_of_sale/models/pos_config.py
//   _compute_fast_payment_method_ids    :375-381
//   _compute_cash_control               :383-386
//   _compute_currency                  :404-411
//   _compute_current_session           :413-424
//   _check_payment_methods             :565-571
//   _compute_current_session_user      :582-598
//   _check_rounding_method_strategy    :599-612
//   _check_currencies                  :620-634
//   _get_available_pricelists          :1448-1451
//   _is_quantities_set                 :1467-1469
//   _get_rounding_method_for_invoice   :1489-1502

import type { CheckResult, OpaqueId } from './common';

export interface CurrencyComputeInput {
  readonly journalCurrencyId?: OpaqueId | null;
  readonly journalCompanyCurrencyId?: OpaqueId | null;
  readonly companyCurrencyId: OpaqueId;
}

/** _compute_currency: the journal currency, else its company currency, else the config company currency. */
export function computeCurrencyId(input: CurrencyComputeInput): OpaqueId {
  if (input.journalCurrencyId !== undefined && input.journalCurrencyId !== null) {
    return input.journalCurrencyId;
  }
  if (input.journalCompanyCurrencyId !== undefined && input.journalCompanyCurrencyId !== null) {
    return input.journalCompanyCurrencyId;
  }
  return input.companyCurrencyId;
}

/** _compute_cash_control: the advanced cash control is shown when a cash method exists. */
export function computeCashControl(paymentMethodTypes: readonly string[]): boolean {
  return paymentMethodTypes.some((type) => type === 'cash');
}

export interface FastPaymentMethods {
  readonly ids: readonly OpaqueId[];
  readonly useFastPayment: boolean;
}

/**
 * _compute_fast_payment_method_ids: keep allowed fast methods; no method left
 * disables the feature, otherwise the existing flag is kept.
 */
export function computeFastPaymentMethodIds(input: {
  readonly fastPaymentMethodIds: readonly OpaqueId[];
  readonly paymentMethodIds: readonly OpaqueId[];
  readonly useFastPayment: boolean;
}): FastPaymentMethods {
  const ids = input.fastPaymentMethodIds.filter((id) => input.paymentMethodIds.includes(id));
  return { ids, useFastPayment: ids.length > 0 ? input.useFastPayment : false };
}

export interface SessionRef {
  readonly id: OpaqueId;
  readonly state: string;
}

export interface CurrentSession {
  readonly hasActiveSession: boolean;
  readonly currentSessionId: OpaqueId | null;
  readonly currentSessionState: string | null;
}

/**
 * _compute_current_session: the first non-closed session (records come in the
 * model order, id desc) is the current one; it is active unless it is still in
 * opening control.
 */
export function computeCurrentSession(sessions: readonly SessionRef[]): CurrentSession {
  const opened = sessions.filter((session) => session.state !== 'closed');
  const current = opened[0] ?? null;
  return {
    hasActiveSession: opened.some((session) => session.state !== 'opening_control'),
    currentSessionId: current ? current.id : null,
    currentSessionState: current ? current.state : null,
  };
}

export interface SessionUserRef {
  readonly state: string;
  readonly userId: OpaqueId;
  readonly userName?: string | null;
  readonly startAt?: Date | string | null;
}

export interface CurrentSessionUser {
  readonly userName: string | null | undefined;
  readonly state: string | null;
  /** Whole days the session has been open, 0 without a start date. */
  readonly durationDays: number;
  readonly currentUserId: OpaqueId | null;
}

/**
 * _compute_current_session_user: the running session (opening control, opened
 * or closing control) gives the cashier, its state and how many whole days it
 * has been open.
 */
export function computeCurrentSessionUser(
  sessions: readonly SessionUserRef[],
  now: Date,
): CurrentSessionUser {
  const session = sessions.find((candidate) =>
    ['opening_control', 'opened', 'closing_control'].includes(candidate.state),
  );
  if (!session) return { userName: null, state: null, durationDays: 0, currentUserId: null };
  const durationDays = session.startAt
    ? Math.floor((now.getTime() - new Date(session.startAt).getTime()) / 86_400_000)
    : 0;
  return {
    userName: session.userName,
    state: session.state,
    durationDays,
    currentUserId: session.userId,
  };
}

/** _check_payment_methods: a config has at most one cash payment method. */
export function checkSingleCashPaymentMethod(
  paymentMethodTypes: readonly string[],
): CheckResult<'multiple-cash-methods'> {
  if (paymentMethodTypes.filter((type) => type === 'cash').length > 1) {
    return { ok: false, reason: 'multiple-cash-methods' };
  }
  return { ok: true };
}

export interface RoundingStrategyInput {
  readonly cashRounding: boolean;
  readonly strategy: string;
}

/**
 * _check_rounding_method_strategy: cash rounding needs the add-invoice-line
 * strategy. Odoo names the strategy with its translated label; the caller does.
 */
export function checkRoundingMethodStrategy(
  input: RoundingStrategyInput,
): CheckResult<'rounding-strategy'> {
  if (input.cashRounding && input.strategy !== 'add_invoice_line') {
    return { ok: false, reason: 'rounding-strategy' };
  }
  return { ok: true };
}

export interface ConfigCurrencyCheckInput {
  readonly usePricelist: boolean;
  readonly pricelistId: OpaqueId | null;
  readonly availablePricelistIds: readonly OpaqueId[];
  readonly configCurrencyId: OpaqueId;
  readonly paymentMethods: readonly { readonly journalCurrencyId: OpaqueId | null }[];
  readonly availablePricelistCurrencyIds: readonly OpaqueId[];
}

/** _check_currencies: the default pricelist is available and everything uses the config currency. */
export function checkConfigCurrencies(
  input: ConfigCurrencyCheckInput,
): CheckResult<'pricelist-not-available' | 'payment-method-currency' | 'pricelist-currency'> {
  if (
    input.usePricelist &&
    input.pricelistId !== null &&
    !input.availablePricelistIds.includes(input.pricelistId)
  ) {
    return { ok: false, reason: 'pricelist-not-available' };
  }
  if (
    input.paymentMethods.some(
      (method) =>
        method.journalCurrencyId !== null && method.journalCurrencyId !== input.configCurrencyId,
    )
  ) {
    return { ok: false, reason: 'payment-method-currency' };
  }
  if (
    input.usePricelist &&
    input.availablePricelistCurrencyIds.some((id) => id !== input.configCurrencyId)
  ) {
    return { ok: false, reason: 'pricelist-currency' };
  }
  return { ok: true };
}

export interface AvailablePricelistsInput {
  readonly usePricelist: boolean;
  readonly availablePricelistIds: readonly OpaqueId[];
  readonly pricelistId: OpaqueId | null;
}

/** _get_available_pricelists: the available ones plus the default when pricelists are used, else the default only. */
export function getAvailablePricelistIds(input: AvailablePricelistsInput): OpaqueId[] {
  if (!input.usePricelist) return input.pricelistId === null ? [] : [input.pricelistId];
  const ids = [...input.availablePricelistIds];
  if (input.pricelistId !== null && !ids.includes(input.pricelistId)) ids.push(input.pricelistId);
  return ids;
}

/** _is_quantities_set: only a closing entry per product keeps the quantities. */
export function isQuantitiesSet(input: { readonly useClosingEntryByProduct: boolean }): boolean {
  return input.useClosingEntryByProduct;
}

export interface RoundingForInvoiceInput {
  readonly cashRounding: boolean;
  readonly onlyRoundCashMethod: boolean;
  readonly hasRoundingMethod: boolean;
  readonly paymentLines: readonly {
    readonly amountDifference: number;
    readonly paymentMethodType: string;
  }[];
}

/**
 * _get_rounding_method_for_invoice: the rounding method is set on the invoice
 * only when cash rounding is on and a payment line carries a difference,
 * restricted to cash payment lines when only the cash method is rounded.
 */
export function computeRoundingMethodForInvoice(input: RoundingForInvoiceInput): boolean {
  if (!input.cashRounding || !input.hasRoundingMethod) return false;
  return input.paymentLines.some(
    (line) =>
      line.amountDifference !== 0 &&
      (!input.onlyRoundCashMethod || line.paymentMethodType === 'cash'),
  );
}
