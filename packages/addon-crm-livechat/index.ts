// Public entry point: pure ports of Odoo 20 crm_livechat. Implementation lives
// in lib/ and is private (packages/README.md). This addon bridges CRM and live
// chat: it creates leads from chatbot steps and the /lead channel command, links
// leads to their origin discuss channel with access guards, exposes chatbot lead
// stats/action, and adds store flags for the livechat UI.
//
// Ported as pure decisions: chatbot lead name/type/value preparation, /lead
// command parsing and message bodies, channel customer selection and lead
// create-value overlay, origin-channel access guards, chatbot UTM ref/count/
// action planning, and the has_access_create_lead store flag.
//
// Not ported: ORM models/fields, mail/discuss channel history and message
// posting, bus notifications, UTM/ref lookups, lead assignment, the
// im_livechat.report.channel SQL join (leads_created), frontend JS/XML assets,
// chatbot data XML, security ACLs, and i18n. The im_livechat package is not
// present in this repo; the channel/report coupling is recorded as a gap in
// docs/diff/crm-livechat.md.

export type {
  LeadType,
  ChatbotLeadTeam,
  ChatbotLeadValuesInput,
  ChatbotLeadValues,
  ChatbotCreateLeadInput,
  ChatbotCreateLeadValues,
} from './lib/chatbot-lead';
export {
  htmlToPlainText,
  computeChatbotLeadName,
  computeEffectiveChatbotTeam,
  computeChatbotLeadType,
  prepareChatbotLeadValues,
  prepareChatbotCreateLeadValues,
} from './lib/chatbot-lead';

export type { LeadCommandOutcome } from './lib/command';
export {
  LEAD_COMMAND,
  parseLeadCommand,
  buildLeadCommandHelpMessage,
  buildLeadCreatedNotification,
} from './lib/command';

export type { LivechatLeadCustomer, LeadCreateValuesFromChannelInput } from './lib/channel';
export {
  pickLivechatLeadCustomer,
  prepareLeadValuesFromChannel,
  computeHasCrmLead,
  shouldStoreLivechatLeadOpportunities,
} from './lib/channel';

export type { OriginChannelAccessError } from './lib/lead-access';
export {
  CREATE_ORIGIN_CHANNEL_ACCESS_ERROR,
  WRITE_ORIGIN_CHANNEL_ACCESS_ERROR,
  originChannelIdsForCreate,
  originChannelIdForWrite,
  canLinkOriginChannel,
} from './lib/lead-access';

export type { LeadCountInput, LeadActionDomainCondition } from './lib/script';
export {
  CHATBOT_SCRIPT_MODEL,
  CRM_LEAD_ALL_LEADS_ACTION,
  SALES_MANAGER_GROUP,
  chatbotUtmReference,
  computeChatbotLeadCount,
  planChatbotLeadsAction,
  computeHasAccessCreateLead,
} from './lib/script';
