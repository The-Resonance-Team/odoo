// Public entry point: pure ports of Odoo 20 sale_loyalty_delivery behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// Views, data, controllers, wizards and ORM/DML stay with the caller;
// docs/diff/sale_loyalty_delivery.md maps every method.

export type { Id, CreateCommand, LinkCommand, ClearCommand } from './lib/commands';
export { createCommand, linkCommand, clearCommand } from './lib/commands';

export type {
  ProgramTypeDefaults,
  ProgramTypeDefaultEntry,
  ProgramTemplates,
  ProgramTemplateEntry,
  ProgramTemplateValues,
  ProgramTemplateValuesEntry,
  RewardCommand,
} from './lib/loyalty-program';
export {
  addShippingLoyaltyDefaultValues,
  applyShippingProgramTemplateDescription,
  applyShippingTemplateValues,
  SHIPPING_PROGRAM_TYPE_DEFAULT_REWARD,
  SHIPPING_PROMOTION_TEMPLATE_DESCRIPTION,
  SHIPPING_PROMOTION_TEMPLATE_REWARDS,
} from './lib/loyalty-program';

export type {
  RewardCurrency,
  ShippingRewardDescriptionInput,
  RewardWithType,
} from './lib/loyalty-reward';
export {
  computeShippingRewardDescription,
  formatPythonG,
  partitionShippingRewards,
  SHIPPING_REWARD_DESCRIPTION,
  SHIPPING_REWARD_ONDELETE,
  SHIPPING_REWARD_SELECTION_ADD,
  SHIPPING_REWARD_TYPE,
} from './lib/loyalty-reward';

export type {
  PayOnDeliveryProvider,
  FilterAvailableProvidersInput,
  FilterAvailableProvidersResult,
} from './lib/payment-provider';
export {
  filterAvailableProvidersForLoyalty,
  GIFT_CARD_PROGRAM_TYPE,
  EWALLET_PROGRAM_TYPE,
  INCOMPATIBLE_WITH_GIFT_CARDS_AND_EWALLETS,
  LOYALTY_PAYMENT_PROGRAM_TYPES,
} from './lib/payment-provider';

export type { OnSitePaymentOrder, OnSitePaymentCompatibilityInput } from './lib/controller-payment';
export {
  getOnSitePaymentLoyaltyError,
  ON_SITE_PAYMENT_GIFT_CARD_CONFLICT,
} from './lib/controller-payment';

export type { CouponOrderLine, ThresholdOrderLine } from './lib/sale-order-thresholds';
export {
  computeAmountTotalWithoutDelivery,
  getNoEffectOnThresholdLines,
} from './lib/sale-order-thresholds';

export type {
  FreeShippingReward,
  DeliveryLineForReward,
  FreeShippingRewardLineInput,
  FreeShippingRewardLineValues,
  RewardLineValuesDispatch,
} from './lib/sale-order-reward';
export { buildFreeShippingRewardLine, selectRewardLineValues } from './lib/sale-order-reward';

export type { ClaimableReward } from './lib/sale-order-claimable';
export { filterClaimableRewards } from './lib/sale-order-claimable';
