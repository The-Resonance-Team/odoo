// Public entry point: pure ports of the Odoo 20 website_hr_recruitment_livechat
// addon behavior. The addon has no Python logic; it wires a livechat chatbot
// ("Jobs Bot") to the website /jobs page via an im_livechat channel rule. This
// package ports the real im_livechat rule-matching decisions that activate it
// (URL match, country/sequence selection, chatbot/operator gating) and exposes
// the canonical demo rule/script spec as typed data.
// Implementation lives in lib/ and is private (packages/README.md). ORM records,
// HTTP routing, livechat runtime, GeoIP and UI rendering are not ported;
// docs/diff/website_hr_recruitment_livechat.md maps every item.

export type {
  ChatbotEnabledCondition,
  ChatbotScriptRef,
  LivechatChannelRule,
  LivechatRuleAction,
  RuleMatchContext,
} from './lib/channel-rule';
export { matchesChannelRuleUrl, selectMatchingChannelRule } from './lib/channel-rule';

export type {
  ChatbotScriptAnswerSpec,
  ChatbotScriptSpec,
  ChatbotScriptStepSpec,
} from './lib/jobs-bot-spec';
export {
  JOBS_BOT_SCRIPT,
  JOBS_BOT_SCRIPT_XML_ID,
  RECRUITMENT_JOBS_LIVECHAT_RULE,
} from './lib/jobs-bot-spec';
