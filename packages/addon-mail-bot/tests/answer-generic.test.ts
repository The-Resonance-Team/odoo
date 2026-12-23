// Ports of the Odoo 20 mail.bot easter egg, help and fallback branches
// (_get_answer :132-194), plus the posting constants.
import { describe, expect, test } from 'bun:test';

import type { BotAnswerInput } from '../index';
import {
  BOT_MESSAGE_POST,
  BOT_PARTNER_XMLID,
  getStyleDict,
  ODOOBOT_CANNED_RESPONSE,
  planBotAnswer,
} from '../index';

const style = getStyleDict();

function answer(overrides: Partial<BotAnswerInput>) {
  return planBotAnswer({
    body: '',
    channelType: 'chat',
    odoobotIsChannelMember: true,
    userId: 7,
    ...overrides,
  });
}

describe('love easter egg (:133-134)', () => {
  test('every listed body answers in idle', () => {
    for (const body of [
      '❤️',
      'i love you',
      'love',
      '<p>❤️</p>',
      '<p>i love you</p>',
      '<p>love</p>',
    ]) {
      expect(answer({ state: 'idle', body }).answers).toEqual([
        "Aaaaaw that's really cute but, you know, bots don't work that way. You're too human for me! Let's keep it professional ❤️",
      ]);
    }
  });

  test('only applies in idle', () => {
    expect(answer({ state: 'disabled', body: '❤️' }).answers).toEqual([
      `I'm not smart enough to answer your question.${style.new_line}To follow my guide, ask: ${style.command_start}start the tour${style.command_end}.`,
    ]);
  });
});

describe('swear easter egg (:135-136)', () => {
  test('answers before the help branch', () => {
    expect(answer({ state: 'disabled', body: 'fuck?' }).answers).toEqual([
      "That's not nice! I'm a bot but I have feelings... 💔",
    ]);
  });
});

describe('help message (:137-145)', () => {
  test('answers a question mark even outside idle', () => {
    expect(answer({ state: 'disabled', body: 'what?' }).answers).toEqual([
      `Unfortunately, I'm just a bot 😞 I don't understand that.${style.new_line}If you need help exploring our apps, please check out ${style.document_link_start}our documentation${style.document_link_end} or ${style.slides_link_start}our videos${style.slides_link_end}.`,
    ]);
  });

  test('answers anything in idle', () => {
    expect(answer({ state: 'idle', body: 'hello' }).answers).toHaveLength(1);
    expect(answer({ state: 'idle', body: 'hello' }).answers[0]).toContain(
      "Unfortunately, I'm just a bot",
    );
  });
});

describe('random fallback (:178-194)', () => {
  const expected = [
    `I'm not smart enough to answer your question.${style.new_line}To follow my guide, ask: ${style.command_start}start the tour${style.command_end}.`,
    'Hmmm...',
    "I'm afraid I don't understand. Sorry!",
    `Sorry I'm sleepy. Or not! Maybe I'm just trying to hide my unawareness of human language...${style.new_line}I can show you features if you write: ${style.command_start}start the tour${style.command_end}.`,
  ];

  test('picks by the random value and clamps at 1', () => {
    [0, 0.25, 0.5, 0.75].forEach((random, index) => {
      expect(answer({ state: 'disabled', body: 'hello', random }).answers).toEqual([
        expected[index],
      ]);
    });
    expect(answer({ state: 'disabled', body: 'hello', random: 1 }).answers).toEqual([expected[3]]);
  });

  test('defaults to the first message', () => {
    expect(answer({ state: 'disabled', body: 'hello' }).answers).toEqual([expected[0]]);
  });

  test('start the tour is not offered in disabled', () => {
    expect(answer({ state: 'disabled', body: 'start the tour' }).answers).toEqual([expected[0]]);
  });
});

describe('posting constants (mail_bot.py:32-38, :83-86)', () => {
  test('the bot message_post values', () => {
    expect(BOT_MESSAGE_POST).toEqual({
      messageType: 'comment',
      silent: true,
      subtypeXmlid: 'mail.mt_comment',
    });
    expect(BOT_PARTNER_XMLID).toBe('base.partner_root');
  });

  test('the onboarding canned response', () => {
    expect(ODOOBOT_CANNED_RESPONSE).toEqual({
      source: 'Thanks',
      substitution: 'Thanks for your feedback. Goodbye!',
    });
  });
});
