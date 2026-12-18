// Public entry point: pure ports of Odoo 20 mail.activity and
// mail.activity.type computes. Implementation lives in lib/ and is private
// (packages/README.md). ORM wiring, access rules, notifications, mail
// templates and DML are not ported; docs/diff/mail-activity.md maps every
// method to ported, gap or out of scope.

export type { CalendarDate } from './lib/calendar-date';

export type { ActivityState, StateFromDateInput, StateInput } from './lib/activity-state';
export { computeState, computeStateFromDate } from './lib/activity-state';

export type { PhoneInput } from './lib/activity-phone';
export { computePhone } from './lib/activity-phone';

export type {
  CanWriteInput,
  DateDeadlineInput,
  DateDoneInput,
  NoteInput,
  ResNameInput,
  RoleIdInput,
  SummaryInput,
  UserIdInput,
} from './lib/mail-activity';
export {
  computeCanWrite,
  computeDateDeadline,
  computeDateDone,
  computeDisplayName,
  computeNote,
  computeResName,
  computeRoleId,
  computeSummary,
  computeUserId,
} from './lib/mail-activity';

export type {
  ActivityTypeDeadlineInput,
  DelayFrom,
  DelayLabelInput,
  DelayUnit,
} from './lib/activity-type';
export {
  computeDelayLabel,
  computeInitialResModel,
  computeResModelChange,
  getDateDeadline,
} from './lib/activity-type';
// Public entry point: pure ports of Odoo 20 mail.message behavior.
// Implementation lives in lib/ and is private (packages/README.md). Fetch and
// search SQL, reactions, websocket/bus payloads, attachment bytes and
// ORM/DML are not ported; see docs/diff/mail-message.md.

export type {
  AuthorPartner,
  CurrentUserGuestAuthorValues,
  MessageAuthorResult,
  MessageAuthorValues,
} from './lib/author';
export { computeIsCurrentUserOrGuestAuthor, computeMessageAuthor } from './lib/author';

export { extractLinkedMessageIds } from './lib/linked-messages';

export type {
  EmptyMessageValues,
  MessageIdTokenValues,
  ThreadMessageInput,
} from './lib/message-construction';
export { computeMessageIdToken, isEmptyMessage, isThreadMessage } from './lib/message-construction';

export type { BookmarkedValues, PollValues } from './lib/message-flags';
export { computeHasPoll, computeIsBookmarked } from './lib/message-flags';

export type { MessageNotification, NotificationStatus } from './lib/notification';
export { computeHasError, computeNeedaction } from './lib/notification';

export { computePreview } from './lib/preview';

export type {
  TrackingDomainCondition,
  TrackingDomainExpression,
  TrackingDomainGroup,
  TrackingDomainOperator,
} from './lib/tracking-values';
export { computeTrackingValuesDomain } from './lib/tracking-values';
// Public entry point: pure ports of Odoo 20 mail followers and the
// subscription core of mail.thread. Implementation lives in lib/ and is
// private (packages/README.md). ORM access checks, notifications, bus, mail
// sending, SQL and DML are not ported; docs/diff/mail-followers.md maps every
// method to ported, gap or unknown.

export type {
  DocumentRef,
  FollowerDisplayNameValues,
  FollowerPartner,
  FollowerRow,
  SubtypeDefaults,
  SubtypeRef,
} from './lib/mail-followers';
export {
  computeDefaultFollowerSubtypes,
  computeDefaultSubtypes,
  computeFollowerDisplayName,
  filterActivePartnerIds,
  matchSubscriptionData,
  resolveCustomerIds,
} from './lib/mail-followers';

export type {
  FollowerCreationValues,
  FollowerDiffResult,
  FollowerExistingPolicy,
  FollowerSubtypeInputs,
  FollowerSubtypePlan,
  FollowerUpdateValues,
  SubscribeAccessDecision,
  SubscribeAccessValues,
} from './lib/mail-thread-subscribe';
export {
  computeFollowerDiff,
  decideMessageSubscribe,
  planMessageSubscribeFollowerInsert,
  selectFollowersToUnlink,
} from './lib/mail-thread-subscribe';

export type {
  MessageParentValues,
  ParentMessageCandidate,
  RealAuthorValues,
  TrackingBodyValues,
} from './lib/mail-thread';
export {
  computeMessageBodyWithTrackings,
  computeMessageParentId,
  computeMessageRealAuthor,
  computeMessageSubject,
} from './lib/mail-thread';

export type {
  AuthorSubscriptionDecision,
  AuthorSubscriptionValues,
  DirectRecipients,
  ExtraNotificationRecipient,
  ExtraNotificationValues,
  MessageSubtypeValues,
  NotifyRecipient,
  NotifyRecipientValues,
  RecipientData,
} from './lib/message-posting';
export {
  computeNotifyRecipients,
  computeNotifyRecipientsForExtraNotifications,
  decideAuthorSubscription,
  selectMessageSubtype,
  splitDirectRecipients,
} from './lib/message-posting';
export type {
  InlineTemplateInstruction,
  InlineTemplateRenderOptions,
  TemplateRecord,
} from './lib/inline-template';
export {
  buildExpression,
  convertInlineTemplateToQWeb,
  hasUnsafeInlineTemplateExpression,
  parseInlineTemplate,
  renderInlineTemplateForIds,
  renderInlineTemplateRegex,
} from './lib/inline-template';

export type { MailTemplateDefaults } from './lib/mail-template';
export {
  applyDefaultGet,
  applyModelDefaults,
  checkAbstractModels,
  computeHasDynamicReports,
  computeMailTemplateDefaults,
  getDynamicFieldNames,
  isExpressionDefault,
} from './lib/mail-template';

export type {
  Domain,
  DomainLeaf,
  TemplateCategory,
  TemplateCategoryValues,
} from './lib/template-category';
export {
  computeTemplateCategory,
  nonAbstractModelsDomain,
  searchTemplateCategoryDomain,
} from './lib/template-category';

export type { TemplateRecipientValues, TemplateStaticValues } from './lib/mail-template-values';
export {
  collectTemplatePartnerIds,
  convertTemplatePartnerFields,
  generateTemplateStaticValues,
  parsePartnerListIds,
} from './lib/mail-template-values';

export type {
  ResolvedFieldRendering,
  TemplateFieldConfig,
  TemplateRenderEngine,
  TemplateRenderPlan,
  TemplateRenderValidation,
} from './lib/mail-template-render';
export {
  classifyTemplatePerLang,
  planTemplateRender,
  resolveFieldRendering,
  TEMPLATE_RENDER_ENGINES,
  TEMPLATE_RENDER_OPTIONS,
  validateTemplateRender,
} from './lib/mail-template-render';

export { postprocessTemplateRender, replaceLocalLinks } from './lib/mail-render-postprocess';
