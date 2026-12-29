// Public entry point: pure pos.order validation, pricing, fees, partner tokens
// and notification decisions. Implementation lives in lib/ (packages/README.md).

export {
  buildSelfOrderCheckResult,
  constantTimeEqual,
  filterPaymentResultOrderFields,
  getOrderPrices,
  getSelfOrderFloatingName,
  hasNegativeSubtotalLine,
  orderSourceForDevice,
  resolveSelfOrderPricingSource,
  resolveSignedSelfPartnerId,
  returnValuesModeAdjustments,
  shouldAttachSelfOrderReceipt,
  shouldSendSelfOrderReceipt,
  shouldSendToPreparation,
  signedSelfPartnerId,
  validateSelfOrderPreset,
} from './lib/order-flow';

export {
  COMMAND,
  checkComboLines,
  checkPosOrderLines,
  checkPosOrderPayment,
} from './lib/order-validation';
export type {
  CheckOrderLinesContext,
  ComboLineCheckNode,
  PosAttributeLine,
  PosOrderLineCommandResult,
  PosProductFacts,
  PosPtavFacts,
} from './lib/order-validation';

export {
  allocateServiceFeeLines,
  hasNegativePricedLine,
  isDeliveryFreeOrderTotal,
  planDeliveryFee,
  planServiceFeeComputation,
  planServiceFeePresence,
} from './lib/order-fees';
export type { ServiceFeeBaseLine } from './lib/order-fees';

export { computeComboPrices, splitComboItemsFreeExtra } from './lib/pricing';
export type { ComboChildLine, ComboInfo, ComboItemInfo, ComputedComboChild } from './lib/pricing';
