// Pure port of the value helpers of Odoo 20
// pos_online_payment/models/pos_payment_method.py: forced online values,
// provider selection, online method defaults and the transfer entry values.
// The recordset and the account.move creation/posting stay with the caller.

import { ONLINE_PAYMENT_METHOD_TYPE } from './pos-payment-method';

/** Defaults of `_get_or_create_online_payment_method` (`pos_payment_method.py:110-132`). */
export const ONLINE_PAYMENT_METHOD_NAME = 'Online Payment';
export const ONLINE_PAYMENT_METHOD_SEQUENCE = 3;

/** Fields reset by `_force_online_payment_values` (`pos_payment_method.py:87-102`). */
export const ONLINE_PAYMENT_DISABLED_FIELDS = [
  'receivable_account_id',
  'outstanding_account_id',
  'journal_id',
  'payment_provider',
  'qr_code_method',
] as const;

/**
 * `_force_online_payment_values` (`pos_payment_method.py:87-102`): an online
 * method has no journal, accounts or provider widget. Odoo mutates the dict;
 * this returns a copy. With `ifPresent`, only keys already in the values are
 * reset (the write path).
 */
export function forceOnlinePaymentValues(
  values: Readonly<Record<string, unknown>>,
  ifPresent = false,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...values };
  if ('type' in result) {
    result.type = ONLINE_PAYMENT_METHOD_TYPE;
  }
  if (ifPresent) {
    for (const name of ONLINE_PAYMENT_DISABLED_FIELDS) {
      if (name in result) result[name] = false;
    }
    if ('payment_method_type' in result) result.payment_method_type = 'none';
  } else {
    for (const name of ONLINE_PAYMENT_DISABLED_FIELDS) {
      result[name] = false;
    }
    result.payment_method_type = 'none';
  }
  return result;
}

/**
 * `_get_provider_selection` (`pos_payment_method.py:104-107`): the selection
 * is empty only for a single online method; null means the caller uses the
 * base selection.
 */
export function getProviderSelection(paymentMethodCount: number, type: string): [] | null {
  return paymentMethodCount === 1 && type === ONLINE_PAYMENT_METHOD_TYPE ? [] : null;
}

export interface OnlinePaymentMethodDefaults {
  name: string;
  type: string;
  company_id: number;
  sequence: number;
}

/** The create values of `_get_or_create_online_payment_method` (`:110-132`). */
export function onlinePaymentMethodDefaults(companyId: number): OnlinePaymentMethodDefaults {
  return {
    name: ONLINE_PAYMENT_METHOD_NAME,
    type: ONLINE_PAYMENT_METHOD_TYPE,
    company_id: companyId,
    sequence: ONLINE_PAYMENT_METHOD_SEQUENCE,
  };
}

export type OnlinePaymentMethodPlan =
  | { paymentMethodId: number }
  | { createValues: OnlinePaymentMethodDefaults };

/**
 * `_get_or_create_online_payment_method` (`pos_payment_method.py:110-132`):
 * the first online method already linked to the config, else the first one of
 * the company, else create one. The searches and the `.exists()` stay with
 * the caller.
 */
export function planOnlinePaymentMethod(input: {
  compatibleConfigMethodIds: readonly number[];
  companyMethodIds: readonly number[];
  companyId: number;
}): OnlinePaymentMethodPlan {
  const compatible = input.compatibleConfigMethodIds[0];
  if (compatible !== undefined) return { paymentMethodId: compatible };
  const company = input.companyMethodIds[0];
  if (company !== undefined) return { paymentMethodId: company };
  return { createValues: onlinePaymentMethodDefaults(input.companyId) };
}

/** `_onchange_type` (`pos_payment_method.py:134-137`): the widget is always hidden. */
export function paymentMethodTypeAfterTypeChange(): 'none' {
  return 'none';
}

/** Total of the online payments the transfer entry balances (`pos_payment_method.py:142-194`). */
export function onlinePaymentTransferTotal(payments: readonly { amount: number }[]): number {
  return payments.reduce((total, payment) => total + payment.amount, 0);
}

/** The transfer entry reference (`pos_payment_method.py:163-167`). */
export function onlinePaymentTransferReference(
  accountName: string,
  posReceivableName: string,
): string {
  return `Transfer Online payment ${accountName} => ${posReceivableName}`;
}

export interface OnlinePaymentTransferLine {
  account_id: number;
  debit: number;
  credit: number;
  name: string;
  partner_id?: number;
}

export interface OnlinePaymentTransferMove {
  move_type: 'entry';
  journal_id: number;
  ref: string;
  line_ids: OnlinePaymentTransferLine[];
}

export interface OnlinePaymentTransferMoveInput {
  totalAmount: number;
  journalId: number;
  posReceivableId: number;
  posReceivableName: string;
  providerReceivableId: number;
  providerReceivableName: string;
  partnerId: number;
}

/**
 * The values of the transfer entry (`pos_payment_method.py:168-191`): credit
 * the POS receivable and debit the payment provider receivable. Odoo wraps
 * each line in `Command.create` and posts the move; both stay with the
 * caller.
 */
export function buildOnlinePaymentTransferMove(
  input: OnlinePaymentTransferMoveInput,
): OnlinePaymentTransferMove {
  return {
    move_type: 'entry',
    journal_id: input.journalId,
    ref: onlinePaymentTransferReference(input.providerReceivableName, input.posReceivableName),
    line_ids: [
      {
        account_id: input.posReceivableId,
        debit: 0,
        credit: input.totalAmount,
        name: 'POS Receivable Transfer',
        partner_id: input.partnerId,
      },
      {
        account_id: input.providerReceivableId,
        debit: input.totalAmount,
        credit: 0,
        name: 'Online Payment Transfer',
      },
    ],
  };
}

/**
 * `_create_payment_line` (`pos_payment_method.py:196-199`): an online method
 * creates the receivable transfer instead of a normal payment line.
 */
export function shouldUseOnlineTransfer(type: string): boolean {
  return type === ONLINE_PAYMENT_METHOD_TYPE;
}
