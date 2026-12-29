// Public entry point: pure ports of Odoo 20 pos_online_payment_self_order
// bridge behavior between POS online payment and POS self order. This addon
// owns the self-order-online-payment config/constraint, the order flag/write
// guard and online-payment-method selection, the self-order payment-method
// loading domain, the transaction post-process notification decision, and the
// payment-status page color extension. Implementation lives in lib/ and is
// private (packages/README.md).
//
// Runtime-coupled behavior is not ported: ORM writes/bus notifications, HTTP
// controllers, QWeb/OWL assets, and provider/currency/provider-lookup I/O.
// docs/diff/pos_online_payment_self_order.md maps every source method.

export type {
  CheckResult,
  DomainAnd,
  DomainExpr,
  DomainLeaf,
  DomainOr,
  OpaqueId,
} from './lib/common';

export type {
  HasValidSelfPaymentMethodInput,
  SelfOrderMode,
  SelfOrderOnlinePaymentConfig,
  SelfOrderOnlinePaymentConstraintInput,
  SelfOrderServiceMode,
} from './lib/config';
export {
  SELF_ORDER_CONFIG_FIELDS,
  SELF_ORDER_ONLINE_PAYMENT_CONSTRAINT_ERROR,
  checkSelfOrderOnlinePaymentMethod,
  hasSelfOrderOnlinePaymentMethod,
  hasValidSelfPaymentMethod,
} from './lib/config';

export type {
  CheckPosOrderResult,
  CreateUseSelfOrderOnlinePaymentInput,
  NextOnlinePaymentAmountInput,
  OnlinePaymentNotification,
  OnlinePaymentStatus,
  OnlinePaymentStatusPlan,
  PosOrderState,
  SelectOnlinePaymentMethodInput,
  SelfOrderOrder,
  SelfOrderOrderConfig,
  WriteUseSelfOrderOnlinePaymentPlan,
} from './lib/order';
export {
  SELF_ORDER_ORDER_LOAD_FIELDS,
  computeUseSelfOrderOnlinePayment,
  extractCheckPosOrderSelfOrderPayment,
  planOnlinePaymentStatus,
  planWriteUseSelfOrderOnlinePayment,
  resolveCreateUseSelfOrderOnlinePayment,
  selectOnlinePaymentMethod,
  shouldMarkSelfOrderOnlinePaymentOnZeroNextAmount,
} from './lib/order';

export type {
  PaymentMethodType,
  PaymentTransactionSnapshot,
  PaymentTransactionState,
  SelfOrderPaymentMethodDomainInput,
  SelfOrderingMode,
  TransactionPostProcessAction,
} from './lib/payment';
export {
  SELF_ORDER_TRANSLATION_MODULE,
  planTransactionPostProcess,
  selfOrderPaymentMethodDomain,
  translationFrontendModulesWithSelfOrder,
} from './lib/payment';

export type { PaymentStatusConfig, PaymentStatusValues } from './lib/payment-status';
export { addSelfOrderPrimaryColor } from './lib/payment-status';
