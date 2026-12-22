// Payment register wizard decisions of Odoo 20 `l10n_latam_check`.
// Source: odoo-old/addons/l10n_latam_check/wizard/account_payment_register.py.

import { isLatamCheckPayment } from './payment-methods';

/** `_compute_currency_id` (account_payment_register.py:35-40): moved checks force their own currency. */
export function computeRegisterCurrencyId(input: {
  readonly paymentMethodCode: string | null;
  /** `l10n_latam_move_check_ids.mapped('currency_id')`, first record's id first. */
  readonly moveCheckCurrencyIds: readonly (bigint | null)[];
  readonly currentCurrencyId: bigint | null;
}): bigint | null {
  if (
    isLatamCheckPayment(input.paymentMethodCode, 'move_check') &&
    input.moveCheckCurrencyIds.length > 0
  ) {
    return input.moveCheckCurrencyIds[0];
  }
  return input.currentCurrencyId;
}

export interface RegisterCheckValues {
  readonly name: string | null;
  readonly issuerVat: string | null;
  readonly bankAccountId: bigint | null;
  readonly paymentDate: string | null;
  readonly amount: number;
}

export interface PaymentValsExtension {
  /** Odoo's `Command.create` values for `l10n_latam_new_check_ids`. */
  readonly l10nLatamNewCheckIds?: { readonly create: readonly RegisterCheckValues[] };
  /** Odoo's `Command.link` values for `l10n_latam_move_check_ids`. */
  readonly l10nLatamMoveCheckIds?: { readonly link: readonly bigint[] };
}

/**
 * `_create_payment_vals_from_wizard` (account_payment_register.py:51-68): the
 * values the wizard adds to the payment. Null means no extension (not a
 * check method). The command objects are modeled as `create` and `link`
 * wrappers; the base values are the caller's.
 */
export function createPaymentValsFromWizard(input: {
  readonly paymentMethodCode: string | null;
  readonly newChecks: readonly RegisterCheckValues[];
  readonly moveCheckIds: readonly bigint[];
}): PaymentValsExtension | null {
  if (!isLatamCheckPayment(input.paymentMethodCode)) return null;
  return {
    ...(input.newChecks.length ? { l10nLatamNewCheckIds: { create: input.newChecks } } : {}),
    ...(input.moveCheckIds.length ? { l10nLatamMoveCheckIds: { link: input.moveCheckIds } } : {}),
  };
}

export interface RegisterPaymentErrorInput {
  readonly paymentMethodCode: string | null;
  readonly newCheckCount: number;
  readonly moveCheckCount: number;
  /** The distinct currency ids of the moved checks, in mapped order. */
  readonly moveCheckCurrencyIds: readonly bigint[];
  readonly currencyId: bigint | null;
}

/**
 * `action_create_payments` guards (account_payment_register.py:70-82): the
 * first UserError Odoo would raise, or null. A moved-check recordset compares
 * equal to the payment currency only when it holds exactly that one currency.
 */
export function registerPaymentError(input: RegisterPaymentErrorInput): string | null {
  if (!isLatamCheckPayment(input.paymentMethodCode)) return null;
  if (isLatamCheckPayment(input.paymentMethodCode, 'new_check') && input.newCheckCount === 0) {
    return 'Please add at least one check to create a payment with a check payment method.';
  }
  if (isLatamCheckPayment(input.paymentMethodCode, 'move_check') && input.moveCheckCount === 0) {
    return 'Please select at least one check to create a payment with a check payment method.';
  }
  const currencies = input.moveCheckCurrencyIds;
  if (currencies.length > 0 && (currencies.length > 1 || currencies[0] !== input.currencyId)) {
    return (
      "You can't mix checks of different currencies in one payment, " +
      "and you can't change the payment's currency if checks are already created in that currency.\n" +
      'Please create separate payments for each currency.'
    );
  }
  return null;
}
