// Ports of the Odoo 20 mail.bot onboarding branches (_get_answer :57-131).
// Odoo 20's mail_bot has no tests/ directory; expectations come from source.
import { describe, expect, test } from 'bun:test';

import type { BotAnswerInput } from '../index';
import { getStyleDict, planBotAnswer } from '../index';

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

describe('_get_answer gate (mail_bot.py:62)', () => {
  test('a non-chat channel gets no answer', () => {
    expect(answer({ channelType: 'channel', state: 'onboarding_emoji', body: '😊' })).toEqual({
      answers: [],
    });
  });

  test('a chat without OdooBot as member gets no answer', () => {
    expect(
      answer({ odoobotIsChannelMember: false, state: 'onboarding_emoji', body: '😊' }),
    ).toEqual({ answers: [] });
  });
});

describe('onboarding emoji (:65-73, :148-155)', () => {
  test('an emoji moves the state to onboarding_ping', () => {
    expect(answer({ state: 'onboarding_emoji', body: '😊' })).toEqual({
      answers: [
        `Wow, you're a natural!${style.new_line} Use @username to mention someone and grab their attention.${style.new_line} ${style.bold_start}Try mentioning me by typing${style.bold_end} ${style.command_start}@OdooBot${style.command_end} in your message.`,
      ],
      nextState: 'onboarding_ping',
      failed: false,
    });
  });

  test('anything else repeats the question and marks the failure', () => {
    expect(answer({ state: 'onboarding_emoji', body: 'hello' })).toEqual({
      answers: [
        `Not quite. To continue the tour, please send an emoji by typing ${style.command_start}:)${style.command_end} and pressing Enter, or by clicking the ${style.smile_icon} icon to pick one.`,
      ],
      failed: true,
    });
  });
});

describe('onboarding ping (:74-81, :156-163)', () => {
  test('a mention moves the state to onboarding_attachement', () => {
    expect(answer({ state: 'onboarding_ping', odoobotMentioned: true })).toEqual({
      answers: [
        `Yep, I'm here! 🎉 ${style.new_line}Now, try ${style.bold_start}sending an attachment${style.bold_end} 📎 - maybe a picture of your cute dog... 🐕`,
      ],
      nextState: 'onboarding_attachement',
      failed: false,
    });
  });

  test('no mention repeats the question and marks the failure', () => {
    expect(answer({ state: 'onboarding_ping' })).toEqual({
      answers: [
        `Sorry, I'm not listening right now. To get my attention, ${style.bold_start}mention me${style.bold_end} by typing ${style.command_start}@OdooBot${style.command_end} and selecting me.`,
      ],
      failed: true,
    });
  });
});

describe('onboarding attachment (:82-93, :164-170)', () => {
  test('an attachment creates the canned response and moves on', () => {
    expect(answer({ state: 'onboarding_attachement', hasAttachments: true })).toEqual({
      answers: [
        `Wonderful! 😇${style.new_line}Try typing ${style.command_start}::${style.command_end} to use canned responses. I've created a temporary one just for you.`,
      ],
      nextState: 'onboarding_canned',
      failed: false,
      createCannedResponse: {
        source: 'Thanks',
        substitution: 'Thanks for your feedback. Goodbye!',
      },
    });
  });

  test('no attachment repeats the question and marks the failure', () => {
    expect(answer({ state: 'onboarding_attachement' })).toEqual({
      answers: [
        `To ${style.bold_start}send an attachment${style.bold_end}, first click the ${style.plus_icon} icon, then select ${style.paperclip_icon} Attach files.`,
      ],
      failed: true,
    });
  });
});

describe('onboarding canned responses (:94-111, :171-177)', () => {
  test('a canned response id removes the responses and moves on', () => {
    expect(answer({ state: 'onboarding_canned', cannedResponseIds: [12] })).toEqual({
      answers: [
        `Great! You can customize ${style.bold_start}canned responses${style.bold_end} in the Discuss app settings.`,
        `To use special commands, ${style.bold_start}start your message with a ${style.bold_end} ${style.command_start}/${style.command_end}. For example, try typing ${style.command_start}/help${style.command_end}.`,
      ],
      nextState: 'onboarding_command',
      failed: false,
      removeCannedResponses: { userId: 7, source: 'Thanks' },
    });
  });

  test('an empty id list repeats the question and marks the failure', () => {
    expect(answer({ state: 'onboarding_canned', cannedResponseIds: [] })).toEqual({
      answers: [
        `Not sure what you're doing? Please type ${style.command_start}::${style.command_end} to see canned responses. Select one and press Enter.`,
      ],
      failed: true,
    });
  });
});

describe('onboarding command (:112-128)', () => {
  test('the help command ends the onboarding', () => {
    expect(answer({ state: 'onboarding_command', command: 'help' })).toEqual({
      answers: [
        `That's the end of this overview. You can ${style.bold_start}close this conversation${style.bold_end} or type ${style.command_start}start the tour${style.command_end} to see it again. Enjoy exploring Odoo!`,
      ],
      nextState: 'idle',
      failed: false,
    });
  });

  test('anything without a help hint repeats the question', () => {
    expect(answer({ state: 'onboarding_command', body: 'hello' })).toEqual({
      answers: [
        `It looks like you're not sure what to do next. Please type ${style.command_start}/${style.command_end} to see the suggestions, then select ${style.command_start}help${style.command_end} and press Enter.`,
      ],
      failed: true,
    });
  });

  test('a help hint skips the repeat and gets the help message', () => {
    expect(answer({ state: 'onboarding_command', body: 'help' })).toEqual({
      answers: [
        `Unfortunately, I'm just a bot 😞 I don't understand that.${style.new_line}If you need help exploring our apps, please check out ${style.document_link_start}our documentation${style.document_link_end} or ${style.slides_link_start}our videos${style.slides_link_end}.`,
      ],
    });
  });

  test('a failed user counts as asking for help', () => {
    expect(answer({ state: 'onboarding_command', body: 'hello', failed: true })).toEqual({
      answers: [
        `Unfortunately, I'm just a bot 😞 I don't understand that.${style.new_line}If you need help exploring our apps, please check out ${style.document_link_start}our documentation${style.document_link_end} or ${style.slides_link_start}our videos${style.slides_link_end}.`,
      ],
    });
  });
});

describe('start the tour (:129-131)', () => {
  test('starts from an unset, idle or not_initialized state', () => {
    for (const state of [false, 'idle', 'not_initialized'] as const) {
      expect(answer({ state, body: 'start the tour' })).toEqual({
        answers: ['To get started, try sending me an emoji 😊'],
        nextState: 'onboarding_emoji',
      });
    }
  });

  test('matches case-insensitively', () => {
    expect(answer({ state: false, body: 'START THE TOUR' }).nextState).toBe('onboarding_emoji');
  });
});
