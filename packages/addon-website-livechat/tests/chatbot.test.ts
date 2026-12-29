import { describe, expect, test } from 'bun:test';

import { chatbotTestScriptUrl, mergeChatbotCustomerValues, planChatbotTestChannel } from '../index';

// Odoo 20 source: odoo-old/addons/website_livechat/models/chatbot_script.py
// action_test_script (:10-16), models/chatbot_script_step.py (:10-22),
// controllers/chatbot.py (:15-66).

describe('chatbot script step customer values (:10-22)', () => {
  test('fills missing email/phone from visitor and sets country', () => {
    expect(
      mergeChatbotCustomerValues({
        values: { email: null, phone: null },
        visitor: { email: 'a@example.com', mobile: '+3211', countryId: 21 },
      }),
    ).toEqual({ email: 'a@example.com', phone: '+3211', country: { id: 21 } });
  });

  test('keeps existing values but still sets visitor country', () => {
    expect(
      mergeChatbotCustomerValues({
        values: { email: 'keep@example.com', phone: 'keep', country: { id: 1 } },
        visitor: { email: 'new@example.com', mobile: 'new', countryId: 21 },
      }),
    ).toEqual({ email: 'keep@example.com', phone: 'keep', country: { id: 21 } });
  });

  test('sets country to false when visitor has no country', () => {
    expect(
      mergeChatbotCustomerValues({
        values: {},
        visitor: { email: null, mobile: null, countryId: null },
      }),
    ).toEqual({ country: false });
  });

  test('returns values unchanged when there is no visitor', () => {
    const values = { email: 'x' };
    expect(mergeChatbotCustomerValues({ values, visitor: null })).toEqual({ email: 'x' });
  });
});

describe('chatbot test script (:10-16, controller :39-66)', () => {
  test('builds the test action URL', () => {
    expect(chatbotTestScriptUrl(12)).toBe('/chatbot/12/test');
  });

  test('plans the test channel with bot unpinned before last interest and visitor member', () => {
    expect(
      planChatbotTestChannel({
        chatbotScriptTitle: 'Welcome Bot',
        chatbotScriptOperatorPartnerId: 2,
        currentUserPartnerId: 3,
        welcomeStepId: 99,
      }),
    ).toEqual({
      channelType: 'livechat',
      name: 'Welcome Bot',
      chatbotCurrentStepId: 99,
      members: [
        { partnerId: 2, livechatMemberType: 'bot', unpinAfterLastInterestSeconds: 30 },
        { partnerId: 3, livechatMemberType: 'visitor' },
      ],
    });
  });
});
