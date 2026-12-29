// Public entry point: pure ports of Odoo 20 rating behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// records, SQL read_group, controllers/routes, views, assets, security and
// DML are not ported; docs/diff/rating.md maps every method to ported, gap,
// out of scope or unknown.

// Errors (Odoo ValueError/UserError carry the English source message).
export type { RatingErrorCode } from './lib/errors';
export { RatingError } from './lib/errors';

// Odoo float helpers used by the rating thresholds.
export type { FloatCompareResult } from './lib/float-utils';
export { floatCompare, floatIsZero, floatRound } from './lib/float-utils';

// rating_data.py: constants, 0-5 assertion, value mappings and operators.
export {
  OPERATOR_MAPPING,
  RATING_AVG_MIN,
  RATING_AVG_OK,
  RATING_AVG_TOP,
  RATING_HAPPY_VALUE,
  RATING_LIMIT_MIN,
  RATING_LIMIT_OK,
  RATING_LIMIT_SATISFIED,
  RATING_NEUTRAL_VALUE,
  RATING_NONE_VALUE,
  RATING_TEXT,
  RATING_UNHAPPY_VALUE,
  ratingAssertValue,
  ratingAvgToText,
  ratingToGrade,
  ratingToText,
  ratingToThreshold,
} from './lib/rating-data';
export type { RatingGrade, RatingOperator, RatingText } from './lib/rating-data';

// rating.py: computes, image URL, constraint, parent data and action values.
export {
  RATING_RANGE_ERROR,
  RATING_STORE_FIELDS,
  checkRatingRange,
  classifyByModel,
  computeParentRef,
  computeParentResName,
  computeRatingImageUrl,
  computeRatingText,
  computeResName,
  computeResourceRef,
  defaultAccessToken,
  findParentData,
  getRatingImageFilename,
  openRatedObjectAction,
  planRatedOn,
  resetRatingValues,
} from './lib/rating';
export type {
  ModelRatingGroup,
  ParentData,
  ParentDataInput,
  ParentResourceInput,
  RatedObjectAction,
  RatingResetValues,
  ResourceNameInput,
  ResourceRefInput,
} from './lib/rating';

// rating_mixin.py: last value, stats, satisfaction, search and repartition.
export {
  allowPublishRatingStats,
  computeRatingAvgText,
  computeRatingLastValue,
  computeRatingSatisfaction,
  computeRatingStats,
  defaultRatingParentFieldName,
  getRatingGrades,
  getRatingRepartition,
  getRatingStats,
  getRatingStatsPerRecord,
  planRatingMixinWrite,
  ratingDomain,
  searchRatingAvg,
} from './lib/rating-mixin';
export type {
  DomainLeaf,
  RatingCountRow,
  RatingGrades,
  RatingGroupRow,
  RatingRepartitionStats,
  RatingRow,
  RatingStatistics,
  RatingStats,
  RatingWritePlan,
  RecordRatingStats,
} from './lib/rating-mixin';

// rating_parent_mixin.py: parent satisfaction compute and search bound.
export {
  DEFAULT_RATING_SATISFACTION_DAYS,
  computeRatingPercentageSatisfaction,
  ratingSatisfactionMinDate,
  searchParentRatingAvg,
} from './lib/rating-parent-mixin';
export type { ParentRatingRow, ParentRatingValues } from './lib/rating-parent-mixin';

// mail_message.py: rating_id/rating_value computes and search domain.
export {
  NEGATIVE_OPERATORS,
  computeRatingId,
  computeRatingValue,
  getEmptyDomain,
  searchRatingValue,
} from './lib/mail-message';
export type {
  MessageRating,
  RatingValueAnyDomain,
  RatingValueOrDomain,
  RatingValueSearchDomain,
} from './lib/mail-message';

// mail_thread.py: rating_apply and message create/update plans.
export {
  RATING_APPLY_DEFAULT_SUBTYPE_XMLID,
  RATING_NOTIFY_DELAY_HOURS,
  buildRatingBody,
  checkRatingApplyRate,
  checkRatingApplyTarget,
  computeScheduledDate,
  getAllowedMessageParams,
  getMessageCreateIgnoreFieldNames,
  getRatingOperator,
  getRatingPartner,
  planRatingAccessToken,
  planRatingApplyMessage,
  ratingApplyValues,
} from './lib/mail-thread';
export type {
  ExistingRating,
  RatingAccessTokenPlan,
  RatingApplyMessagePlan,
  RatingApplySubtype,
  RatingApplyValues,
} from './lib/mail-thread';

// mail_thread.py message hooks: rating create/link and update/unlink plans.
export {
  planMessageUpdateContent,
  planRatedMessageValues,
  splitMessageCreateValues,
} from './lib/mail-thread-messages';
export type {
  MessageCreateInput,
  MessageCreateSplit,
  MessageUpdateContentPlan,
  RatedMessagePlan,
  RatingMessageValues,
} from './lib/mail-thread-messages';

// controllers/main.py: rate mapping, label and access decisions.
export {
  MAPPED_RATES,
  RATING_RATE_NAMES,
  canPartnerRate,
  checkRatingRate,
  ratingRequestLang,
} from './lib/controller';
export type { PartnerRatingAccess } from './lib/controller';

// static/src: feedback markup, message patches and thread defaults.
export {
  THREAD_RATING_DEFAULTS,
  computeMessageIsEmpty,
  convertLineBreakToBr,
  markupFeedback,
  messageRemoveParams,
} from './lib/web';
