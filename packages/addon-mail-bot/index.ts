// Public entry point: pure ports of Odoo 20 mail_bot behavior.
// Implementation lives in lib/ and is private (packages/README.md). The ORM
// hooks, controller, views, canned response DML and translations are not
// ported; docs/diff/mail_bot.md maps every method to ported, gap or out of
// scope.

export { bodyContainsEmoji } from './lib/emoji';

export { isHelpRequested } from './lib/help';

export type { OdoobotStyle, OdoobotStyleKey } from './lib/style';
export { getStyleDict, ODOOBOT_STYLE, renderAnswerTemplate } from './lib/style';

export type {
  BootstrapInput,
  OdoobotInitInput,
  OdoobotInitPlan,
  OdoobotState,
} from './lib/onboarding';
export {
  buildOdoobotWelcomeMessage,
  INITIAL_ODOOBOT_STATE,
  ODOOBOT_STATE_SELECTION,
  planOdoobotInit,
  ROOT_ODOOBOT_STATE,
  shouldInitOdoobot,
} from './lib/onboarding';

export type {
  BotAnswerInput,
  BotAnswerPlan,
  CannedResponseRemoval,
  CannedResponseValues,
} from './lib/answer';
export {
  BOT_MESSAGE_POST,
  BOT_PARTNER_XMLID,
  ODOOBOT_CANNED_RESPONSE,
  planBotAnswer,
} from './lib/answer';

export type { BotReplyInput } from './lib/reply';
export { normalizeBotBody, planBotReply } from './lib/reply';
