// Public entry point: pure ports of the Odoo 20 pos_loyalty behavior (POS
// loyalty programs, rules, rewards, cards, point scoring, refund reversal and
// data loading). Implementation lives in lib/ and is private
// (packages/README.md). The ORM, the OWL frontend, printers, mail and report
// rendering are not ported; docs/diff/pos-loyalty.md maps every method to
// ported, gap or out of scope.

export type { Ref } from './lib/common';
export { isPaymentProgramType, isProgramPricelistValid } from './lib/common';

export type { LoyaltyPriceLine } from './lib/order-line';
export {
  getDiscountAmountForReport,
  getLoyaltyPrice,
  getLoyaltyProgram,
  hasLoyaltyDiscount,
} from './lib/order-line';

export type { RuleInput, RuleLine, RuleOrderInput, ValidProductGroupParts } from './lib/rule';
export {
  computePromoBarcode,
  countsForPoints,
  getPosOrderPoints,
  getValidProductGroupKey,
  getValidProductGroupParts,
  getValidProductSearchDomain,
  inDomain,
  isAnyProductGroup,
  isFulfilled,
  qualifyingLines,
  shouldInvalidateRuleCache,
} from './lib/rule';

export type {
  DomainCondition,
  ProductFieldRef,
  RewardCostInput,
  RewardCostLine,
} from './lib/reward';
export {
  getPosPointsCost,
  getRewardLoadDomain,
  getRewardLoadFields,
  getRewardProductDomainFields,
  parseDomain,
  planRewardUnlink,
  replaceIlikeWithIn,
} from './lib/reward';

export type { CardStatus, CardStatusCard, PosCardPlan } from './lib/card';
export {
  getCardStatus,
  hasSourceOrder,
  isCardExpired,
  isNewReceiptCoupon,
  planGetOrCreatePosCard,
} from './lib/card';

export type { PosReportInversePlan, ProgramConfigRef } from './lib/program';
export {
  computePosConfigIds,
  computeTotalOrderCount,
  filterProgramIds,
  getPosOrderCount,
  getPosReportPrintId,
  getPosSessionModels,
  getProgramLoadDomain,
  getProgramLoadFields,
  getProgramPoints,
  getUnrelevantProgramIds,
  mergeLocalProgramIds,
  planPosReportPrintInverse,
} from './lib/program';

export type { PointsCardRef, PointsInput, ProgramPointsRef, RewardPointsLine } from './lib/points';
export {
  getAvailablePoints,
  getEarnedPoints,
  getNewBalance,
  getPoints,
  getSpentPoints,
} from './lib/points';

export type {
  LoyaltyHistoryRow,
  OriginOrderLine,
  RefundLine,
  RefundOriginLine,
} from './lib/refund';
export { getRefundReversalCardIds, getRefundReversalPoints, isTopupLine } from './lib/refund';

export type { CardsToCreditPlan } from './lib/process';
export {
  computeTopupPoints,
  getNewCardsToCommunicate,
  groupHistoryMovements,
  isTopupLineForPrograms,
  planCardsToCredit,
  shouldProcessProgram,
  shouldSkipProgramForUsage,
} from './lib/process';

export type {
  RewardAllocationInput,
  RewardAllocationLine,
  RewardAllocationResult,
} from './lib/reward-allocation';
export { allocateRewardCosts } from './lib/reward-allocation';

export {
  getGiftCardReportByCard,
  getNewCouponCardIds,
  getRewardProgramIds,
} from './lib/read-pos-data';

export {
  getCardLoadFields,
  getLoyaltyTmplIdsToLoad,
  getPosOrderLineFields,
  getPosProductFields,
  getRuleLoadFields,
  getSpecialDisplayProductTmplIds,
  getSpecialProductVariantIds,
} from './lib/load';

export type {
  AppliedProgramsInput,
  CardRef,
  LoyaltyProgramRef,
  RewardRef,
  RuleCodeRef,
} from './lib/codes';
export {
  getAppliedProgramIds,
  getAvailableRewards,
  isProgramCodeActivated,
  isProgramUsageExceeded,
  matchCode,
} from './lib/codes';

export type { ApplyCodeInput, ApplyCodePlan } from './lib/apply-code';
export { getAutoClaimReward, planApplyCode } from './lib/apply-code';

export {
  canBeMergedWith,
  getLineDiscountablePrice,
  getPaymentProgramBalance,
  isGlobalDiscountApplicable,
  isItemCountExcludedLine,
  isRefund,
  isSaleDisallowed,
  isServiceFeeApplicable,
} from './lib/line-decisions';

export type { MoveLineRef, PosDiscountLineRef } from './lib/discount-lines';
export { getDiscountLineIds } from './lib/discount-lines';

export type { DiscountCandidateLine, DiscountRewardRef } from './lib/reward-lines';
export { getDiscountApplicableLines, getDiscountProductIds } from './lib/reward-lines';
