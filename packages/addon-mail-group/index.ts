// Public entry point: pure ports of Odoo 20 mail_group behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, DML, controllers, views, assets, QWeb templates and translations are
// not ported; docs/diff/mail_group.md maps every method to ported, gap or out
// of scope.

export { emailNormalize, emailSplit } from './lib/email';

export type {
  AccessMode,
  AliasContact,
  AliasError,
  GroupDefaultValues,
  GroupValidationValues,
} from './lib/group';
export {
  ACCESS_MODES,
  ALIAS_ERROR_MEMBERS_RESTRICTED,
  aliasContactForAccessMode,
  checkAliasSenderAccess,
  computeCanManageGroup,
  computeIsMember,
  computeIsModerator,
  moderatorIdsAfterModerationChange,
  planAliasContactDefault,
  shouldBounceClosedGroup,
  validateGroup,
} from './lib/group';

export type {
  GuidelineSendCheck,
  JoinGroupInput,
  JoinGroupPlan,
  LeaveGroupInput,
  MemberLike,
} from './lib/members';
export {
  computeEmailNormalized,
  computeMemberEmail,
  findMember,
  findMembers,
  guidelineSendError,
  MEMBER_UNIQUE_PARTNER_MESSAGE,
  planJoinGroup,
  planLeaveGroup,
  selectGuidelineMembers,
} from './lib/members';

export type {
  ExistingModerationRule,
  GroupMessageLike,
  MessageEmailInput,
  ModerationRuleLike,
  ModerationRulePlan,
  ModerationRulePlanResult,
  ModerationRuleStatus,
  ModerationStatus,
  RejectEmailValues,
} from './lib/moderation';
export {
  assertModerable,
  AUTHOR_MODERATION_SELECTION,
  computeAuthorModeration,
  MODERATION_RULE_DEFAULT_STATUS,
  MODERATION_RULE_STATUS_SELECTION,
  MODERATION_STATUS_DEFAULT,
  MODERATION_STATUS_SELECTION,
  moderationWriteValues,
  normalizeModerationEmail,
  pendingSameAuthorSameGroup,
  planModerationRules,
  rejectEmailRecipients,
} from './lib/moderation';

export type { RejectWizardAction, RejectWizardPlan } from './lib/reject-wizard';
export {
  isHtmlEmpty,
  planRejectWizardAction,
  rejectWizardSendEmail,
  rejectWizardSubject,
} from './lib/reject-wizard';

export type {
  FooterTemplateValues,
  MailingHeaderInput,
  MailingRecipient,
  MemberEmailLike,
  SubscriptionAction,
} from './lib/mailing';
export {
  cleanEmailBody,
  footerTemplateValues,
  GROUP_SEND_BATCH_SIZE,
  MAIL_GROUP_FOOTER_ID,
  mailingBatchSize,
  mailingHeaders,
  memberEmailMap,
  nextMembersCount,
  planMailingBatches,
  prepareActionToken,
  subscriptionAction,
  subscriptionConfirmUrl,
  unsubscribeOneclickUrl,
} from './lib/mailing';

export type {
  GroupMessageCounts,
  MailMessageCreatePlan,
  MessageCountRow,
  ModerationDecision,
  ModerationDecisionAction,
} from './lib/messages';
export {
  checkGroupMessageLink,
  computeEmailFromNormalized,
  groupMessageCounts,
  MAIL_GROUP_MESSAGE_COUNT_FIELDS,
  moderationDecision,
  planMailMessageCreate,
} from './lib/messages';
