// Ports chatbot.script.step._chatbot_crm_prepare_lead_values overlay.
// Source: odoo-old/addons/website_crm_livechat/models/chatbot_script_step.py:11-18
// Odoo case: website_crm_livechat/tests/test_chatbot_lead_website.py
//   test_chatbot_lead_website_public_user
import { describe, expect, test } from 'bun:test';

import { applyChatbotLeadVisitorOverlay } from '../index';

const websiteMediumId = 42n;

describe('applyChatbotLeadVisitorOverlay (chatbot_script_step.py:11-18)', () => {
  test('sets the visitor name, link and website medium (test_chatbot_lead_website_public_user)', () => {
    const base = {
      name: "Welcome Bot's New Lead",
      description: 'history',
      origin_channel_id: 10n,
      source_id: 1n,
      medium_id: 2n,
      team_id: false as const,
      user_id: false as const,
      type: 'lead' as const,
    };
    const result = applyChatbotLeadVisitorOverlay(base, {
      visitor: { id: 7n, displayName: 'Jean Michel Visitor' },
      websiteMediumId,
    });
    expect(result).toEqual({
      ...base,
      name: "Jean Michel Visitor's New Lead",
      visitor_ids: [[4, 7n]],
      medium_id: 42n,
    });
  });

  test('returns base values unchanged when there is no livechat visitor', () => {
    const base = { name: "Welcome Bot's New Lead", medium_id: 2n };
    const result = applyChatbotLeadVisitorOverlay(base, {
      visitor: null,
      websiteMediumId,
    });
    expect(result).toEqual(base);
    expect(result).not.toBe(base);
  });

  test('does not mutate the base values', () => {
    const base = { name: 'Original', medium_id: 2n, extra: 'keep' };
    const snapshot = { ...base };
    applyChatbotLeadVisitorOverlay(base, {
      visitor: { id: 1n, displayName: 'Visitor' },
      websiteMediumId,
    });
    expect(base).toEqual(snapshot);
  });
});
