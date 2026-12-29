// Public entry point: forum post moderation decisions.
// docs/diff/website_forum.md maps every method.

export {
  REASON_TYPE_DEFAULT,
  REASON_TYPE_SELECTION,
  closeAllowed,
  closeKarmaDelta,
  closeWriteValues,
  filterSpamPosts,
  flagKarmaError,
  flagOutcome,
  flagWriteValues,
  markOffensiveKarmaError,
  markOffensivePlan,
  moderationQueueUrl,
  refuseKarmaError,
  refuseWriteValues,
  reopenAllowed,
  reopenKarmaDelta,
  validateKarmaError,
  validatePlan,
} from './lib/moderation';
export type {
  CloseValues,
  FlagOutcome,
  MarkOffensivePlan,
  MarkOffensiveValues,
  PostStateInput,
  ReasonKarmaValues,
  ReasonKind,
  SpamPostValues,
  ValidatePlan,
  ValidatePlanValues,
} from './lib/moderation';
