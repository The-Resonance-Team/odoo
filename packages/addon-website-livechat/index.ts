// Public entry point: pure ports of Odoo 20 website_livechat behavior.
// The addon bridges website visitors and im_livechat (visitor-linked livechat
// channels, chat requests, chatbot test/visitor values, and webclient linking).
// Implementation lives in lib/ and is private (packages/README.md).
//
// Ported here: pure decisions (message text, naming, planning, predicates and
// value merging). ORM writes/searches, bus/store wiring, HTTP controllers,
// templates, views, data, security and frontend assets are not ported.
// docs/diff/website-livechat.md maps every method to ported, gap or out of scope.

export type {
  ChatRequestChannelPlan,
  ChatRequestMemberPlan,
  ChatRequestPlanResult,
  GuestLivechatLinkPlan,
  MergeVisitorPartnerCommand,
} from './lib/visitor';
export {
  chatRequestChannelName,
  computeSessionCount,
  mergeVisitorPartnerCommands,
  planChatRequest,
  planGuestLivechatLinkOnUpsert,
  visitorDisplayName,
  visitorGuestName,
} from './lib/visitor';

export type { PendingChatClosePlan } from './lib/channel';
export {
  VISITOR_CHAT_CANCELED_MESSAGE,
  VISITOR_LEFT_MESSAGE,
  isRequestedByOperator,
  planPendingChatClose,
  shouldUpdateVisitorLastVisit,
  visitorLeaveMessage,
  visitorLeftMessage,
} from './lib/channel';

export type {
  CustomerValues,
  ChatbotTestChannelPlan,
  ChatbotTestMemberPlan,
  VisitorContactValues,
} from './lib/chatbot';
export {
  chatbotTestScriptUrl,
  mergeChatbotCustomerValues,
  planChatbotTestChannel,
} from './lib/chatbot';

export type { WebsiteChannelRulePlan } from './lib/website';
export {
  channelCreatedNotificationMessage,
  computeFrontendTranslationModules,
  computeLivechatChannelInfo,
  pendingChatDomain,
  planWebsiteChannelRules,
  websiteLivechatGuestName,
} from './lib/website';

export type { GuestMemberSwapPlan, PendingChatLookupInput } from './lib/webclient';
export {
  PENDING_CHAT_REQUEST_DOMAIN,
  canLinkVisitorToPendingChat,
  planGuestMemberSwap,
} from './lib/webclient';
