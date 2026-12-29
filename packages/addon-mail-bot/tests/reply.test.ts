// Ports of the Odoo 20 mail.bot _apply_logic guard and body normalization
// (mail_bot.py:14-38).
import { describe, expect, test } from 'bun:test';

import { normalizeBotBody, planBotReply } from '../index';

describe('body normalization (mail_bot.py:28)', () => {
  test('strips, lowercases and trims dots and exclamation marks', () => {
    expect(normalizeBotBody('  HeLLo WoRLD  ')).toBe('hello world');
    expect(normalizeBotBody('.!Hi.!')).toBe('hi');
    expect(normalizeBotBody('...wow!!!')).toBe('wow');
  });

  test('non-breaking spaces become spaces', () => {
    expect(normalizeBotBody('Hello\u00a0World')).toBe('hello world');
    expect(normalizeBotBody('\u00a0a\u00a0b\u00a0')).toBe('a b');
  });

  test('inner punctuation is kept', () => {
    expect(normalizeBotBody('<p>Hi!</p>.')).toBe('<p>hi!</p>');
    expect(normalizeBotBody('what?')).toBe('what?');
  });

  test('false and empty bodies become the empty string', () => {
    expect(normalizeBotBody(false)).toBe('');
    expect(normalizeBotBody(null)).toBe('');
    expect(normalizeBotBody(undefined)).toBe('');
    expect(normalizeBotBody('')).toBe('');
  });
});

describe('_apply_logic guard (mail_bot.py:25-27)', () => {
  test('ignores the bot author', () => {
    expect(
      planBotReply({
        authorIsOdoobot: true,
        messageType: 'comment',
        body: 'hello',
        state: 'idle',
        channelType: 'chat',
        odoobotIsChannelMember: true,
        userId: 7,
      }),
    ).toEqual({ answers: [] });
  });

  test('ignores a non-comment message without a command', () => {
    expect(
      planBotReply({
        messageType: 'notification',
        body: 'hello',
        state: 'idle',
        channelType: 'chat',
        odoobotIsChannelMember: true,
        userId: 7,
      }),
    ).toEqual({ answers: [] });
  });

  test('an empty message is ignored too', () => {
    expect(planBotReply({ userId: 7 })).toEqual({ answers: [] });
  });

  test('a command bypasses the message type check', () => {
    expect(
      planBotReply({
        command: 'help',
        state: 'onboarding_command',
        channelType: 'chat',
        odoobotIsChannelMember: true,
        userId: 7,
      }).nextState,
    ).toBe('idle');
  });

  test('the bot author is ignored even with a command', () => {
    expect(
      planBotReply({
        authorIsOdoobot: true,
        command: 'help',
        state: 'onboarding_command',
        channelType: 'chat',
        odoobotIsChannelMember: true,
        userId: 7,
      }),
    ).toEqual({ answers: [] });
  });
});

describe('_apply_logic message flow', () => {
  test('normalizes the body before the state machine', () => {
    expect(
      planBotReply({
        messageType: 'comment',
        body: ' .!😊!. ',
        state: 'onboarding_emoji',
        channelType: 'chat',
        odoobotIsChannelMember: true,
        userId: 7,
      }).nextState,
    ).toBe('onboarding_ping');
  });

  test('a comment without a bot member gets no answer', () => {
    expect(
      planBotReply({
        messageType: 'comment',
        body: '😊',
        state: 'onboarding_emoji',
        channelType: 'chat',
        odoobotIsChannelMember: false,
        userId: 7,
      }),
    ).toEqual({ answers: [] });
  });
});
