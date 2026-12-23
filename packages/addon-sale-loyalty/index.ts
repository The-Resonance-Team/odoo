// Public entry point: pure ports of Odoo 20 sale_loyalty behavior.
// Implementation lives in lib/ and is private (packages/README.md). Models,
// controllers, wizards, views, assets, mail and translations are not ported;
// docs/diff/sale_loyalty.md maps every method to ported, partial or gap.

export type { ProgramDomainFields, TriggerDomainFields } from './lib/domains';
export {
  computeConfirmedTransactionDate,
  dateInTimezone,
  isProgramApplicable,
  isProgramUsageLimitReached,
  isTriggerApplicable,
  selectProgramTimezone,
} from './lib/domains';

export type {
  CouponPointEntry,
  CouponPointPlan,
  CouponPointUpdate,
  CouponPointsTotals,
  CouponRewardLine,
  ExistingCouponPointEntry,
  PointChangeRewardLine,
  ProgramPointSyncPlan,
  RealPointsInput,
} from './lib/points';
export {
  aggregatePointsPerCoupon,
  computePointChanges,
  computeRealPointsForCoupon,
  planCouponPointUpdates,
  planProgramPointSync,
} from './lib/points';

export type {
  LoyaltyData,
  LoyaltyDataInput,
  LoyaltyExtraTotalGroup,
  LoyaltyExtraTotalLine,
  RewardAmountLine,
} from './lib/reward-amount';
export {
  buildLoyaltyExtraTotalGroup,
  computeGiftCardCounts,
  computeLoyaltyData,
  computeRewardAmount,
} from './lib/reward-amount';

export type {
  BestGlobalDiscountInput,
  DiscountAmountReward,
  GlobalDiscountRef,
  GlobalDiscountReward,
  MaxDiscountInput,
  PointCostInput,
  ProductRewardInput,
  ProductRewardValues,
} from './lib/discount';
export {
  computeDiscountAmount,
  computeDiscountFactor,
  computeMaxDiscount,
  computePointCost,
  computeProductReward,
  computeRewardSequence,
  isBestGlobalDiscountAlreadyApplied,
} from './lib/discount';

export type {
  DiscountableAmountInput,
  DiscountableAmountLine,
  DiscountableCheapestResult,
  DiscountableLine,
  DiscountableSpecificInput,
  DiscountableSpecificResult,
  DiscountableTaxData,
  CheapestLineCandidate,
  SpecificDiscountGroup,
  SpecificDiscountGroupLine,
  SpecificLineCandidate,
} from './lib/discountable';
export {
  computeDiscountableAmount,
  computeDiscountableCheapest,
  computeDiscountableSpecific,
  selectCheapestLineIds,
  selectSpecificDiscountableLineIds,
} from './lib/discountable';

export type { ClaimableCoupon, ClaimableReward, ClaimableRewardsInput } from './lib/claimable';
export { selectClaimableRewards } from './lib/claimable';

export type {
  ProgramInput,
  ProgramOrderLineInput,
  ProgramPointsInput,
  ProgramPointsResult,
  ProgramRuleInput,
} from './lib/program-points';
export { computeProgramPoints } from './lib/program-points';

export type {
  ConfirmedCouponLine,
  LoyaltyResetValues,
  PointsCostWriteLine,
  RewardLineKey,
  RewardLineKeySource,
  RewardLineSplit,
} from './lib/line';
export {
  canBeEditedOnPortal,
  canBeInvoicedAlone,
  computeBaseLineSpecialType,
  computeCreateHistoryPairs,
  computeIsRewardLine,
  computeLoyaltyResetValues,
  computePointsCostWritePairs,
  computeRewardDisplayPrice,
  computeRewardLineKeys,
  isDiscountLine,
  isSellableLine,
  selectRelatedRewardLineIds,
  shouldPropagateQuantity,
  splitRewardLines,
} from './lib/line';

export type { MailAuthorInput } from './lib/card';
export {
  computeDiscountProductValues,
  computeOrderCount,
  computeOrderPortalUrl,
  computeSignature,
  computeTotalOrderCount,
  computeUseCount,
  getMailPartnerFields,
  hasSourceOrder,
  planRewardUnlink,
  selectDefaultTemplate,
  selectDiscountLineIds,
  selectDraftCouponPointEntryIds,
  selectMailAuthor,
} from './lib/card';

export type { CouponWizardResult, GiftCardSendResult } from './lib/wizards';
export {
  computeSelectedProductId,
  planCouponWizardAction,
  selectCouponForReward,
  selectUnusedCouponIds,
  SINGLE_EMAIL_PATTERN,
  validateGiftCardSend,
  validateRewardWizard,
} from './lib/wizards';
