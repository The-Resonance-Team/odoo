// Pure port of the Odoo 20 mail.bot answer state machine.
// Source: odoo-old/addons/mail_bot/models/mail_bot.py (pinned 67611077d3ee)
//   _get_answer :57-195
// The ORM writes (res.users.odoobot_state / odoobot_failed), the
// mail.canned.response create/search/unlink and the channel message_post stay
// in the caller: this module returns them as a plan.
// Odoo 20's mail_bot has no tests/ directory; expectations come from source.

import { bodyContainsEmoji } from './emoji';
import { isHelpRequested } from './help';
import { MESSAGES } from './messages';
import type { OdoobotState } from './onboarding';
import { getStyleDict, renderAnswerTemplate } from './style';

/** The xmlid Odoo resolves for the bot author (`base.partner_root`). */
export const BOT_PARTNER_XMLID = 'base.partner_root';

/** Bodies treated as a love easter egg (:133), English msgids only. */
const LOVE_BODIES: readonly string[] = [
  '❤️',
  'i love you',
  'love',
  '<p>❤️</p>',
  '<p>i love you</p>',
  '<p>love</p>',
];

/** The canned response Odoo creates during onboarding (:83-86). */
export const ODOOBOT_CANNED_RESPONSE = {
  source: 'Thanks',
  substitution: 'Thanks for your feedback. Goodbye!',
} as const;

/** `message_post` values used by `_apply_logic` (:32-38) and `_init_odoobot`. */
export const BOT_MESSAGE_POST = {
  messageType: 'comment',
  silent: true,
  subtypeXmlid: 'mail.mt_comment',
} as const;

export interface BotAnswerInput {
  /** `res.users.odoobot_state`; false or absent when unset. */
  readonly state?: OdoobotState | false | null;
  /** `res.users.odoobot_failed` of the user being answered. */
  readonly failed?: boolean;
  /** Message body, already normalized by `normalizeBotBody` (reply.ts). */
  readonly body: string;
  /** `discuss.channel.channel_type`. */
  readonly channelType?: string | false | null;
  /** `base.partner_root` is in `channel.channel_member_ids.partner_id`. */
  readonly odoobotIsChannelMember?: boolean;
  /** `base.partner_root` is in `message.partner_ids`. */
  readonly odoobotMentioned?: boolean;
  /** `message.attachment_ids` is non-empty. */
  readonly hasAttachments?: boolean;
  /** `context.get('canned_response_ids')`; an empty list is falsy. */
  readonly cannedResponseIds?: readonly number[] | false | null;
  /** Command name when the logic is not triggered by a `message_post`. */
  readonly command?: string | false | null;
  /** `env.user.id`, the owner of the state and the canned responses. */
  readonly userId: number;
  /**
   * A value in [0, 1) for the `random.choice` fallback (:178). Defaults to 0,
   * the first message; Odoo's random distribution is not part of the port.
   */
  readonly random?: number;
}

export interface CannedResponseValues {
  readonly source: string;
  readonly substitution: string;
}

/** The search Odoo unlinks from (`create_uid` and `source`, :95-98). */
export interface CannedResponseRemoval {
  readonly userId: number;
  readonly source: string;
}

export interface BotAnswerPlan {
  /** English answers to post, in order. */
  readonly answers: readonly string[];
  /** New `odoobot_state` when Odoo writes one; absent means unchanged. */
  readonly nextState?: OdoobotState;
  /** New `odoobot_failed` when Odoo writes it; absent means unchanged. */
  readonly failed?: boolean;
  /** `mail.canned.response` values to create. */
  readonly createCannedResponse?: CannedResponseValues;
  /** `mail.canned.response` records to unlink. */
  readonly removeCannedResponses?: CannedResponseRemoval;
}

const NO_ANSWER: BotAnswerPlan = { answers: [] };

/** `random.choice`: floor(random * length), clamped to the list. */
function pickRandom<T>(choices: readonly T[], random: number): T {
  const value = Number.isFinite(random) ? random : 0;
  const index = Math.min(choices.length - 1, Math.max(0, Math.floor(value * choices.length)));
  return choices[index];
}

/**
 * `_get_answer` (:57-195): only a chat channel with OdooBot as a member
 * answers. The branch order is Odoo's `if/elif` chain, first match wins, and
 * the state writes are reported in the plan instead of applied.
 */
export function planBotAnswer(input: BotAnswerInput): BotAnswerPlan {
  if (input.channelType !== 'chat' || !input.odoobotIsChannelMember) {
    return NO_ANSWER;
  }

  const state = input.state ?? false;
  const failed = input.failed ?? false;
  const body = input.body;
  const style = getStyleDict();
  const render = (template: string): string => renderAnswerTemplate(template, style);
  const cannedResponseIds = input.cannedResponseIds || [];

  if (state === 'onboarding_emoji' && bodyContainsEmoji(body)) {
    return {
      answers: [render(MESSAGES.onboardingEmojiAccepted)],
      nextState: 'onboarding_ping',
      failed: false,
    };
  }
  if (state === 'onboarding_ping' && input.odoobotMentioned) {
    return {
      answers: [render(MESSAGES.onboardingPingAccepted)],
      nextState: 'onboarding_attachement',
      failed: false,
    };
  }
  if (state === 'onboarding_attachement' && input.hasAttachments) {
    return {
      answers: [render(MESSAGES.onboardingAttachmentAccepted)],
      nextState: 'onboarding_canned',
      failed: false,
      createCannedResponse: { ...ODOOBOT_CANNED_RESPONSE },
    };
  }
  if (state === 'onboarding_canned' && cannedResponseIds.length > 0) {
    return {
      answers: MESSAGES.onboardingCannedResponses.map(render),
      nextState: 'onboarding_command',
      failed: false,
      removeCannedResponses: {
        userId: input.userId,
        source: ODOOBOT_CANNED_RESPONSE.source,
      },
    };
  }
  if (state === 'onboarding_command' && input.command === 'help') {
    return {
      answers: [render(MESSAGES.onboardingCommandHelp)],
      nextState: 'idle',
      failed: false,
    };
  }
  // Repeat question if needed (:120-128).
  if (state === 'onboarding_command' && !isHelpRequested(body, failed)) {
    return { answers: [render(MESSAGES.onboardingCommandRepeat)], failed: true };
  }
  if (
    (state === false || state === 'idle' || state === 'not_initialized') &&
    body.toLowerCase().includes('start the tour')
  ) {
    return { answers: [MESSAGES.startTour], nextState: 'onboarding_emoji' };
  }
  // Easter eggs (:132-136).
  if (state === 'idle' && LOVE_BODIES.includes(body)) {
    return { answers: [MESSAGES.love] };
  }
  if (body.includes('fuck')) {
    return { answers: [MESSAGES.swear] };
  }
  // Help message (:137-145).
  if (isHelpRequested(body, failed) || state === 'idle') {
    return { answers: [render(MESSAGES.genericHelp)] };
  }
  // Repeat question (:146-194).
  if (state === 'onboarding_emoji') {
    return { answers: [render(MESSAGES.onboardingEmojiRepeat)], failed: true };
  }
  if (state === 'onboarding_ping') {
    return { answers: [render(MESSAGES.onboardingPingRepeat)], failed: true };
  }
  if (state === 'onboarding_attachement') {
    return { answers: [render(MESSAGES.onboardingAttachmentRepeat)], failed: true };
  }
  if (state === 'onboarding_canned') {
    return { answers: [render(MESSAGES.onboardingCannedRepeat)], failed: true };
  }
  return { answers: [render(pickRandom(MESSAGES.fallback, input.random ?? 0))] };
}
