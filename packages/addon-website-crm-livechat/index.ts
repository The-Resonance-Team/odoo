// Public entry point: pure ports of Odoo 20 website_crm_livechat behavior (Lead
// Livechat Sessions): the chatbot lead values overlay, the visitor session
// count and livechat-sessions action domain, and the visitor-to-lead link
// decision. Implementation lives in lib/ and is private (packages/README.md).
// The ORM writes, XML views, access groups and the ir.actions/xml lookups are
// not ported; docs/diff/website_crm_livechat.md maps every method.

export type {
  ChatbotLeadVisitorOverlayInput,
  ChatbotLeadVisitorValues,
  LivechatVisitorRef,
} from './lib/chatbot-lead';
export { applyChatbotLeadVisitorOverlay } from './lib/chatbot-lead';

export type {
  LivechatSessionDomainCondition,
  LivechatSessionDomain,
  LivechatSessionsActionPlan,
} from './lib/lead-sessions';
export {
  countVisitorSessions,
  LIVECHAT_SESSION_ACTION_XML_ID,
  planLivechatSessionsAction,
} from './lib/lead-sessions';

export type { VisitorLeadLinkInput, VisitorLeadLinkPlan } from './lib/visitor-link';
export { planConvertVisitorToLeadOverlay } from './lib/visitor-link';
