// Pure ports of the pos.payment.method computes and checks of Odoo 20.
// Source: odoo-old/addons/point_of_sale/models/pos_payment_method.py
//   _compute_hide_qr_code_method            :154-158
//   _check_currency_ids                    :190-195
//   _constraint_journal_payment_method_type :197-204
//   _compute_type                         :205-212
//   _compute_available_payment_method_types :213-224
//   _compute_available_payment_providers   :226-242
//   _is_write_forbidden                   :289-300
//   _force_payment_method_type_values     :359-373
//   _check_cash_method_single_shop        :406-421

import type { CheckResult, OpaqueId } from './common';

export type PaymentMethodType = 'cash' | 'bank' | 'pay_later';

/** _compute_type: a cash or bank journal gives its type; anything else pays later. */
export function computeType(journalType: string | null | undefined): PaymentMethodType {
  if (journalType === 'cash' || journalType === 'bank') return journalType;
  return 'pay_later';
}

/** _compute_available_payment_method_types: cash methods are cash machines or none, bank methods anything but a cash machine, others nothing. */
export function computeAvailablePaymentMethodTypes(
  methodType: PaymentMethodType,
  allTypes: readonly string[],
): string[] {
  if (methodType === 'cash') {
    return allTypes.filter((type) => type === 'cash_machine' || type === 'none');
  }
  if (methodType === 'bank') {
    return allTypes.filter((type) => type !== 'cash_machine');
  }
  return [];
}

export interface ProviderSelections {
  readonly terminal: readonly string[];
  readonly externalQr: readonly string[];
  readonly cashMachine: readonly string[];
}

/** _compute_available_payment_providers: the providers of the selected integration. */
export function computeAvailablePaymentProviders(
  paymentMethodType: string,
  selections: ProviderSelections,
): string[] {
  switch (paymentMethodType) {
    case 'cash_machine':
      return [...selections.cashMachine];
    case 'terminal':
      return [...selections.terminal];
    case 'external_qr':
      return [...selections.externalQr];
    default:
      return [];
  }
}

/** _compute_hide_qr_code_method: only a bank QR method with more than one QR format shows the choice. */
export function computeHideQrCodeMethod(input: {
  readonly paymentMethodType: string;
  readonly availableQrMethodCount: number;
}): boolean {
  return input.paymentMethodType !== 'bank_qr_code' || input.availableQrMethodCount === 1;
}

export interface ForcePaymentTypeValuesInput {
  readonly values: Readonly<Record<string, unknown>>;
  readonly paymentMethodType: string;
  /** Odoo's `if_present`: only clear the disabled fields that are in the values. */
  readonly ifPresent?: boolean;
}

/**
 * _force_payment_method_type_values: a terminal or external QR method has no QR
 * format, a bank QR method no provider, and anything else neither. Returns a
 * copy; Odoo mutates `vals` in place.
 */
export function forcePaymentMethodTypeValues(
  input: ForcePaymentTypeValuesInput,
): Record<string, unknown> {
  const values = { ...input.values };
  const disabledFields =
    input.paymentMethodType === 'terminal' ||
    input.paymentMethodType === 'external_qr' ||
    input.paymentMethodType === 'cash_machine'
      ? ['qr_code_method']
      : input.paymentMethodType === 'bank_qr_code'
        ? ['payment_provider']
        : ['payment_provider', 'qr_code_method'];
  for (const name of disabledFields) {
    if (!input.ifPresent || name in values) values[name] = false;
  }
  return values;
}

export interface WriteForbiddenInput {
  readonly openSessionIds: readonly OpaqueId[];
  readonly type: PaymentMethodType;
  readonly journalId: OpaqueId | null;
  readonly outstandingAccountId: OpaqueId | null;
  readonly fields: ReadonlySet<string>;
}

/**
 * _is_write_forbidden: an open session locks the accounting fields, except
 * the journal (and its outstanding account) when the method has none yet, and
 * the outstanding account when it is still empty.
 */
export function isWriteForbidden(input: WriteForbiddenInput): boolean {
  if (input.openSessionIds.length === 0) return false;
  const forbidden = new Set([
    'type',
    'journal_id',
    'outstanding_account_id',
    'receivable_account_id',
    'currency_ids',
  ]);
  if (input.type !== 'cash' && input.type !== 'bank') {
    return [...input.fields].some((field) => forbidden.has(field));
  }
  if (!input.journalId) {
    forbidden.delete('journal_id');
    forbidden.delete('outstanding_account_id');
  }
  if (!input.outstandingAccountId) forbidden.delete('outstanding_account_id');
  return [...input.fields].some((field) => forbidden.has(field));
}

/** _check_currency_ids: only cash and bank methods may hold several currencies. */
export function checkPaymentMethodCurrencyIds(input: {
  readonly type: PaymentMethodType;
  readonly currencyIds: readonly OpaqueId[];
}): CheckResult<'multiple-currencies'> {
  if (input.type !== 'cash' && input.type !== 'bank' && input.currencyIds.length > 1) {
    return { ok: false, reason: 'multiple-currencies' };
  }
  return { ok: true };
}

/** _constraint_journal_payment_method_type: a cash/bank method needs a journal of the same type. */
export function checkJournalPaymentMethodType(input: {
  readonly type: PaymentMethodType;
  readonly journalType: string | null;
}): CheckResult<'journal-type'> {
  if (input.type !== 'cash' && input.type !== 'bank') return { ok: true };
  if (input.journalType !== null && input.type !== input.journalType) {
    return { ok: false, reason: 'journal-type' };
  }
  return { ok: true };
}

export interface CashMethodSingleShopInput {
  readonly type: PaymentMethodType;
  readonly journalType?: string | null;
  readonly configCount: number;
  /** Another cash method already linked to one of the configs. */
  readonly configAlreadyHasCash: boolean;
}

/**
 * _check_cash_method_single_shop: one shop per cash-capable method (its own
 * type or its journal), and one cash method per shop (the method's type).
 */
export function checkCashMethodSingleShop(
  input: CashMethodSingleShopInput,
): CheckResult<'multiple-shops' | 'multiple-cash-methods'> {
  const isCash = input.type === 'cash' || input.journalType === 'cash';
  if (isCash && input.configCount > 1) return { ok: false, reason: 'multiple-shops' };
  if (input.type === 'cash' && input.configAlreadyHasCash) {
    return { ok: false, reason: 'multiple-cash-methods' };
  }
  return { ok: true };
}
