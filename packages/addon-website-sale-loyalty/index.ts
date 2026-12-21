// Public entry point: pure ports of Odoo 20 website_sale_loyalty behavior
// (website program and trigger domains, reward/coupon application decisions,
// cart line decisions, merged e-commerce reward lines, claimable rewards,
// promotion progress bars, abandoned coupon collection, promo code
// uniqueness, the coupon share wizard and reward product display). Implementation
// lives in lib/ and is private (packages/README.md). The ORM writes, mail, controllers,
// views, data and frontend assets are not ported; docs/diff/website-sale-loyalty.md
// maps every method to ported, gap or out of scope.

export type { Domain, DomainLeaf, DomainOperator, DomainTerm } from './lib/domain';
export { andDomains } from './lib/domain';

export {
  areNominativeProgramsAllowed,
  getProgramTimezone,
  getWebsiteProgramDomain,
  getWebsiteTriggerDomain,
} from './lib/program-domains';

export type {
  CartTaxesAndPricesResult,
  NamedRewardLineFacts,
  RewardLineFacts,
} from './lib/order-lines';
export {
  APPLIED_REWARDS_CHANGED_WARNING,
  collectDisabledAutoRewards,
  computeCartQuantity,
  filterCartFindProductLines,
  getAppliedCouponCodes,
  getCartTaxesAndPricesResult,
  getFreeShippingLines,
  getLineHeader,
  getNoEffectOnThresholdLines,
  getNonDeliveryLines,
  getOrderTrackingInfo,
  getOrderTrackingLines,
  isReorderAllowed,
  isSellable,
  shouldMarkRewardLineDeleted,
  shouldShowStrikethroughPrice,
} from './lib/order-lines';

export type { MergedWebsiteOrderLine, WebsiteRewardLine } from './lib/website-lines';
export { mergeWebsiteRewardLines } from './lib/website-lines';

export type {
  AutoRewardCandidate,
  AutoRewardFacts,
  PendingCouponPlan,
  PendingCouponReward,
  PendingCouponStatus,
} from './lib/rewards';
export { isAutoClaimableReward, planAutoApplyRewards, planPendingCoupon } from './lib/rewards';

export type {
  ClaimableCouponFacts,
  ClaimableRewardFacts,
  CollectShowableRewardsInput,
  RewardShowabilityFacts,
} from './lib/claimable-rewards';
export {
  buildClaimableCardsDomain,
  collectShowableRewards,
  isRewardShowable,
} from './lib/claimable-rewards';

export { computeShowNonPublishedProductWarning } from './lib/program';

export type { PromoCodeCheckResult, PromoCodeRuleFacts } from './lib/coupon-code';
export { checkPromoCodeUniqueness } from './lib/coupon-code';

export {
  DEFAULT_ABANDONED_COUPON_VALIDITY_DAYS,
  getAbandonedCouponCutoff,
  getAbandonedCouponDomain,
  getAbandonedCouponValidityDays,
} from './lib/abandoned-coupons';

export {
  buildShareLink,
  computeSharePromoCode,
  COUPON_SHARE_PROGRAM_ERROR,
  COUPON_SHARE_TARGET_ERROR,
  COUPON_SHARE_WEBSITE_ERROR,
  getCouponShareProgramError,
  getCouponShareWebsiteError,
  getDefaultShareWebsiteId,
  urlEncode,
  validateShareTarget,
} from './lib/coupon-share';

export {
  canReturnContent,
  DISCOUNT_PLACEHOLDER,
  GIFT_CARD_PLACEHOLDER,
  getProductPlaceholderFilename,
  REWARD_IMAGE_FIELDS,
} from './lib/product';

export {
  PROMO_CODE_ERROR_KEY,
  PROMO_CODE_SUCCESS_KEY,
  takePromoCodeError,
  takePromoCodeSuccessMessage,
} from './lib/session-messages';

export type {
  ProgressBarOrderLine,
  ProgressBarProgram,
  ProgressBarRule,
  PromotionProgressBar,
  PromotionProgressInput,
} from './lib/progress-bars';
export { getPromotionProgressBars } from './lib/progress-bars';
