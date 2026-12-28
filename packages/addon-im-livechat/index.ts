// Public entry point: pure ports of Odoo 20 im_livechat behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// ORM wiring, controllers, HTTP routes, bus/websocket, QWeb/views/assets,
// mail posting, searches, DML and the discuss/mail runtime are not ported;
// docs/diff/im_livechat.md maps every method to ported, gap or out of scope.

export type {
  ChatbotAnswerLike,
  ChatbotStepType,
  FirstStepWarning,
  ScriptStepLike,
  TriggeringAnswerLike,
  WelcomeStepLike,
} from './lib/chatbot';
export {
  ALLOWED_FIRST_STEP_TYPES,
  ANSWER_SHORT_MESSAGE_PLACEHOLDER,
  ANSWER_SHORT_MESSAGE_WIDTH,
  CHATBOT_STEP_TYPES,
  computeAnswerDisplayName,
  computeFirstStepWarning,
  computeIsForwardOperatorChild,
  fetchNextStep,
  getParentStep,
  getWelcomeSteps,
  isLastStep,
} from './lib/chatbot';

export type {
  ChatbotEnabledCondition,
  ChatbotRuleLike,
  LivechatFailure,
  LivechatMaxSessionsMode,
  LivechatOutcome,
  LivechatRating,
  LivechatRuleAction,
  LivechatStatus,
} from './lib/channel';
export {
  areYouInside,
  CHATBOT_ENABLED_CONDITIONS,
  computeDurationHours,
  computeIsSessionEscalated,
  computeLivechatChannelName,
  computeLivechatOutcome,
  computeStartHour,
  computeWeekDay,
  DEFAULT_BUTTON_TEXT,
  DEFAULT_WELCOME_MESSAGE,
  getLivechatDigestKpiSettings,
  LIVECHAT_CHANNEL_MAX_SESSIONS_MODES,
  LIVECHAT_FAILURES,
  LIVECHAT_OUTCOMES,
  LIVECHAT_RATINGS,
  LIVECHAT_RULE_ACTIONS,
  LIVECHAT_STATUS,
  matchRule,
  OPERATOR_BUFFER_TIME_SECONDS,
  ratingSelectionToPercentage,
  ruleMatches,
  VISITOR_LEFT_MESSAGE,
} from './lib/channel';

export type { LivechatMemberType, MemberHelpStatus } from './lib/member_history';
export {
  computeCallDurationHour,
  computeHasCall,
  computeHelpStatus,
  computeMemberSessionDurationHours,
  LIVECHAT_MEMBER_TYPES,
  MEMBER_HELP_STATUS,
} from './lib/member_history';
