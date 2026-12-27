import type { DomainExpr, DomainLeaf, OpaqueId } from './common';
import type { OnlinePaymentStatusPlan } from './order';
import { planOnlinePaymentStatus } from './order';

export type PaymentMethodType = 'cash' | 'bank' | 'pay_later' | 'online' | 'qr_code' | string;
export type SelfOrderingMode = 'nothing' | 'qr_code' | 'mobile' | 'kiosk' | string;

export interface SelfOrderPaymentMethodDomainInput {
  superDomain: DomainExpr;
  config: {
    selfOrderingMode: SelfOrderingMode;
    paymentMethodIds: readonly OpaqueId[];
    selfOrderOnlinePaymentMethodId: OpaqueId | false | null;
  };
}

function eq(field: string, value: unknown): DomainLeaf {
  return [field, '=', value];
}

function inIds(field: string, ids: readonly OpaqueId[]): DomainLeaf {
  return [field, 'in', [...ids]];
}

function or(...parts: DomainExpr[]): DomainExpr {
  if (parts.length === 1) return parts[0];
  return ['|', ...parts];
}

function and(...parts: DomainExpr[]): DomainExpr {
  if (parts.length === 1) return parts[0];
  return ['&', ...parts];
}

/**
 * Odoo `pos.payment.method._load_pos_self_data_domain`: include the self-order
 * online payment method in the domain used to load POS self-order payment
 * methods.
 */
export function selfOrderPaymentMethodDomain(input: SelfOrderPaymentMethodDomainInput): DomainExpr {
  const { config, superDomain } = input;
  let onlinePaymentDomain: DomainExpr | null = null;

  if (config.selfOrderingMode === 'kiosk') {
    onlinePaymentDomain = and(eq('type', 'online'), inIds('id', config.paymentMethodIds));
  } else if (config.selfOrderOnlinePaymentMethodId) {
    onlinePaymentDomain = eq('id', config.selfOrderOnlinePaymentMethodId);
  }

  if (!onlinePaymentDomain) {
    return superDomain;
  }
  return or(onlinePaymentDomain, superDomain);
}

export type PaymentTransactionState =
  | 'draft'
  | 'pending'
  | 'authorized'
  | 'done'
  | 'cancel'
  | 'error'
  | string;

export interface PaymentTransactionSnapshot {
  id: OpaqueId;
  posOrderId: OpaqueId | null;
  state: PaymentTransactionState;
  previousPosOrderState: string | false | null;
}

export interface TransactionPostProcessAction {
  transactionId: OpaqueId;
  posOrderId: OpaqueId;
  sendSelfOrderReceipt: boolean;
  notification: OnlinePaymentStatusPlan;
}

/**
 * Odoo `payment.transaction._process_pos_online_payment`: after the base
 * processing, authorized/done transactions linked to a POS order notify the
 * frontend. A transition from draft also triggers the self-order receipt.
 */
export function planTransactionPostProcess(
  transactions: readonly PaymentTransactionSnapshot[],
): TransactionPostProcessAction[] {
  const actions: TransactionPostProcessAction[] = [];
  for (const tx of transactions) {
    if (!tx.posOrderId) continue;
    if (tx.state !== 'authorized' && tx.state !== 'done') continue;
    actions.push({
      transactionId: tx.id,
      posOrderId: tx.posOrderId,
      sendSelfOrderReceipt: tx.previousPosOrderState === 'draft',
      notification: planOnlinePaymentStatus('success', tx.posOrderId),
    });
  }
  return actions;
}

export const SELF_ORDER_TRANSLATION_MODULE = 'pos_online_payment_self_order';

export function translationFrontendModulesWithSelfOrder(mods: readonly string[]): string[] {
  return [...mods, SELF_ORDER_TRANSLATION_MODULE];
}
