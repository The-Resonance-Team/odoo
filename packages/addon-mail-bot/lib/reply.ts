// Pure port of the mail.bot _apply_logic gate and body normalization.
// Source: odoo-old/addons/mail_bot/models/mail_bot.py (pinned 67611077d3ee)
//   _apply_logic :14-38

import type { BotAnswerInput, BotAnswerPlan } from './answer';
import { planBotAnswer } from './answer';

/**
 * The body normalization at :28: non-breaking spaces become spaces, then the
 * body is stripped and lowercased, then stripped of leading and trailing '.'
 * and '!'. Python's `str.strip()` whitespace set is approximated by
 * `String.prototype.trim`.
 */
export function normalizeBotBody(body: string | false | null | undefined): string {
  return (body || '')
    .replace(/\u00a0/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/^[.!]+/, '')
    .replace(/[.!]+$/, '');
}

export interface BotReplyInput extends Omit<BotAnswerInput, 'body'> {
  /** `message.body`; false or absent for an empty message recordset. */
  readonly body?: string | false | null;
  /** `message.author_id` is `base.partner_root`. */
  readonly authorIsOdoobot?: boolean;
  /** `message.message_type`; false for an empty message recordset. */
  readonly messageType?: string | false | null;
}

const NO_ANSWER: BotAnswerPlan = { answers: [] };

/**
 * `_apply_logic` (:14-38) up to posting: the bot's own messages are ignored,
 * as are non-comment messages unless a command triggered the logic. Otherwise
 * the body is normalized and the answer planned. The `message_post` loop stays
 * in the caller, with `BOT_MESSAGE_POST`.
 */
export function planBotReply(input: BotReplyInput): BotAnswerPlan {
  const command = input.command || false;
  if (input.authorIsOdoobot || (input.messageType !== 'comment' && !command)) {
    return NO_ANSWER;
  }
  return planBotAnswer({ ...input, body: normalizeBotBody(input.body) });
}
