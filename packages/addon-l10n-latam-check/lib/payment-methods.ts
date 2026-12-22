// Payment method codes and information of Odoo 20 `l10n_latam_check`.
// Sources: odoo-old/addons/l10n_latam_check/models/account_payment.py,
// models/account_payment_method.py and models/account_journal.py.

import type { CheckPaymentMethodCode, CheckSubtype } from './types';

/** Every check payment method code, in Odoo's list order (account_payment.py:53-60). */
export const LATAM_CHECK_PAYMENT_METHOD_CODES: readonly CheckPaymentMethodCode[] = [
  'in_third_party_checks',
  'out_third_party_checks',
  'return_third_party_checks',
  'new_third_party_checks',
  'own_checks',
];

/** `check_subtype='move_check'` codes (account_payment.py:54-55). */
export const MOVE_CHECK_PAYMENT_METHOD_CODES: readonly CheckPaymentMethodCode[] = [
  'in_third_party_checks',
  'out_third_party_checks',
  'return_third_party_checks',
];

/** `check_subtype='new_check'` codes (account_payment.py:56-57). */
export const NEW_CHECK_PAYMENT_METHOD_CODES: readonly CheckPaymentMethodCode[] = [
  'new_third_party_checks',
  'own_checks',
];

/**
 * `_is_latam_check_payment` (account_payment.py:53-60 and
 * wizard/account_payment_register.py:42-49): the codes a subtype selects, or
 * the whole list when no subtype is given.
 */
export function latamCheckPaymentMethodCodes(
  checkSubtype?: CheckSubtype | null,
): readonly CheckPaymentMethodCode[] {
  if (checkSubtype === 'move_check') {
    return MOVE_CHECK_PAYMENT_METHOD_CODES;
  }
  if (checkSubtype === 'new_check') {
    return NEW_CHECK_PAYMENT_METHOD_CODES;
  }
  return LATAM_CHECK_PAYMENT_METHOD_CODES;
}

/**
 * `_is_latam_check_payment` (account_payment.py:53-60): whether the payment
 * method code belongs to a check method, optionally of one subtype. Odoo's
 * False code matches nothing.
 */
export function isLatamCheckPayment(
  paymentMethodCode: string | null,
  checkSubtype?: CheckSubtype | null,
): boolean {
  return (
    paymentMethodCode !== null &&
    (latamCheckPaymentMethodCodes(checkSubtype) as readonly string[]).includes(paymentMethodCode)
  );
}

export interface PaymentMethodInformation {
  /** Odoo's `mode`; the check methods below are all `multi`. */
  readonly mode: 'unique' | 'multi';
  /** Odoo's `type` tuple; every entry here is a one-element tuple. */
  readonly type: readonly ('bank' | 'cash')[];
}

/** `_get_payment_method_information` additions (account_payment_method.py:7-15). */
export const CHECK_PAYMENT_METHOD_INFORMATION: Readonly<
  Record<CheckPaymentMethodCode, PaymentMethodInformation>
> = {
  new_third_party_checks: { mode: 'multi', type: ['cash'] },
  in_third_party_checks: { mode: 'multi', type: ['cash'] },
  out_third_party_checks: { mode: 'multi', type: ['cash'] },
  return_third_party_checks: { mode: 'multi', type: ['bank'] },
  own_checks: { mode: 'multi', type: ['bank'] },
};

/**
 * `account.payment.method._get_payment_method_information`
 * (account_payment_method.py:7-15): the base map with the five check codes
 * added. Python dict assignment keeps an existing key's position and overrides
 * its value; the object spread does the same.
 */
export function paymentMethodInformation(
  base: Readonly<Record<string, PaymentMethodInformation>> = {},
): Record<string, PaymentMethodInformation> {
  return { ...base, ...CHECK_PAYMENT_METHOD_INFORMATION };
}

/** Odoo's recordset union `left | right`: left's order, then right's new entries. */
function unionPreservingOrder(left: readonly string[], right: readonly string[]): string[] {
  const result = [...left];
  for (const value of right) {
    if (!result.includes(value)) {
      result.push(value);
    }
  }
  return result;
}

export interface DefaultOutboundPaymentMethodsInput {
  /** `journal.company_id.country_id.code`. */
  readonly countryCode: string | null;
  /** `journal._is_payment_method_available(code)` results. */
  readonly availableCodes: readonly string[];
  /** `super()._default_outbound_payment_methods()` as payment method codes. */
  readonly baseCodes: readonly string[];
}

/**
 * `account.journal._default_outbound_payment_methods` (account_journal.py:7-15):
 * only for Argentinian companies, add Own Checks and Return Third Party Checks
 * when the journal offers them.
 */
export function defaultOutboundPaymentMethodCodes(
  input: DefaultOutboundPaymentMethodsInput,
): readonly string[] {
  if (input.countryCode !== 'AR') {
    return input.baseCodes;
  }
  const added: string[] = [];
  if (input.availableCodes.includes('own_checks')) {
    added.push('own_checks');
  }
  if (input.availableCodes.includes('return_third_party_checks')) {
    added.push('return_third_party_checks');
  }
  return unionPreservingOrder(input.baseCodes, added);
}

/**
 * `account.journal._get_reusable_payment_methods` (account_journal.py:17-22):
 * a journal may hold the Own Checks method more than once.
 */
export function reusablePaymentMethods(base: readonly string[]): string[] {
  return unionPreservingOrder(base, ['own_checks']);
}
