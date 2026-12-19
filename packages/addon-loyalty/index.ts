// Public entry point: pure ports of Odoo 20 loyalty behavior (programs,
// rewards, rules, cards, history, the generate wizard, partner merge and the
// product/pricelist guards). Implementation lives in lib/ and is private
// (packages/README.md). ORM writes, mail and UTM wiring, views, data and the
// controllers are not ported; docs/diff/loyalty.md maps every method to
// ported, gap or out of scope.

export type { Domain, DomainLeaf } from './lib/domain';
export { andDomains, FALSE_DOMAIN, isTrueDomain, orDomains, TRUE_DOMAIN } from './lib/domain';

export type {
  AppliesOn,
  One2manyDefaults,
  ProgramDefaultRefs,
  ProgramType,
  ProgramTypeDefaults,
  ProgramTypeDefaultsMap,
  Trigger,
} from './lib/program-types';
export { PROGRAM_ITEMS_NAME } from './lib/program-types';

export { programTypeDefaultValues } from './lib/program-defaults';

export type { ProgramTypeWrite, TemplateDescriptor } from './lib/program-templates';
export {
  applyProgramTypeDefaults,
  applyTypeDefaultsForModel,
  getProgramTemplates,
  getTemplateValues,
  planProgramTypeWrites,
  sanitizeProgramCreateValues,
} from './lib/program-templates';

export type { ActivePropagation, MailTemplateInversePlan, ValidProductsPlan } from './lib/program';
export {
  checkDateFromDateTo,
  checkPricelistCurrency,
  checkProgramUnlink,
  checkRewardIds,
  computeCouponCountDisplay,
  computeCurrencyId,
  computeIsNominative,
  computeIsPaymentProgram,
  computeMailTemplateId,
  computePaymentProgramDiscountProductId,
  computePortalPointName,
  computeTotalOrderCount,
  planActivePropagation,
  planMailTemplateInverse,
  planValidProducts,
} from './lib/program';

export type {
  DiscountApplicability,
  DiscountMode,
  MultiProductInput,
  MultiProductResult,
  ProgramTypeForReward,
  RewardConstraintInput,
  RewardDescriptionInput,
  RewardType,
} from './lib/reward';
export {
  checkRewardProductIdNoCombo,
  computeDescription,
  computeIsGlobalDiscount,
  computeMultiProduct,
  computeRewardDisplayName,
  computeRewardProductUomId,
  computeUserHasDebug,
  getDiscountModeSelect,
  validateRewardConstraints,
} from './lib/reward';

export type {
  AllDiscountProductsPlan,
  DiscountProductDomainInput,
  DiscountProductValues,
  RewardProductDomainInput,
} from './lib/reward-domains';
export {
  computeRewardProductDomain,
  findAllCategoryChildren,
  getActiveProductsDomain,
  getDiscountProductDomain,
  getDiscountProductValues,
  planAllDiscountProducts,
  searchRewardProductIds,
} from './lib/reward-domains';

export type {
  RewardPointMode,
  RuleAmountInput,
  RuleCodeCheckInput,
  RuleMode,
  ValidProductDomainInput,
} from './lib/rule';
export {
  checkRewardPointSplit,
  checkRuleCodeUniqueness,
  computeCode,
  computeMode,
  computeRuleAmount,
  copyRuleCode,
  getRewardPointModeSelection,
  getValidProductDomain,
} from './lib/rule';

export type {
  DrawnPoints,
  LoyaltyHistoryLine,
  PointsData,
  PointsLeftPerAward,
} from './lib/history-points';
export {
  compareFifo,
  drawPointsFromAwards,
  getPointsByCard,
  getPointsData,
  getPointsLeftPerAward,
  sortFifo,
} from './lib/history-points';

export type {
  HistoryExpirationInput,
  HistoryLineValues,
  HistoryMovementInput,
  SettleDebtInput,
  SettleDebtPlan,
} from './lib/history-lines';
export {
  computeHistoryExpirationDate,
  getHistoryLinesValues,
  planSettleOutstandingDebt,
  validateHistoryLine,
} from './lib/history-lines';

export type { PointsCurrency, PointsFormatInput, PointsReachMilestone } from './lib/card';
export {
  checkCardCodeAgainstRules,
  checkExpirationDate,
  checkSingleLoyaltyCardPerPartner,
  computeCardDisplayName,
  computeUseCount,
  formatPoints,
  generateCode,
  getDefaultTemplate,
  getMailAuthor,
  hasSourceOrder,
  planPointsInverse,
  searchPoints,
  selectPointsReachMilestone,
} from './lib/card';

export type { BalanceUpdatePlan, PartnersPlan, WizardMode } from './lib/wizard';
export {
  computeConfirmationMessage,
  computeCouponQty,
  computeWillSendMail,
  getCouponValues,
  getPartnersPlan,
  planBalanceUpdate,
  validateGenerateCoupons,
} from './lib/wizard';

export type { MergeCard, MergeLoyaltyPlan } from './lib/merge';
export { planMergeLoyaltyCards } from './lib/merge';

export {
  checkLoyaltyProductUnlink,
  checkPricelistArchive,
  checkProductArchive,
} from './lib/guards';

export type { LoyaltyCardRef, PartnerRef } from './lib/partner';
export { computeActiveLoyaltyCardCounts } from './lib/partner';
