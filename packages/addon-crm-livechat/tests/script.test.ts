import { describe, expect, test } from 'bun:test';

import {
  CHATBOT_SCRIPT_MODEL,
  CRM_LEAD_ALL_LEADS_ACTION,
  SALES_MANAGER_GROUP,
  chatbotUtmReference,
  computeChatbotLeadCount,
  computeHasAccessCreateLead,
  planChatbotLeadsAction,
} from '../index';

// Odoo 20 sources:
// - odoo-old/addons/crm_livechat/models/chatbot_script.py
// - odoo-old/addons/crm_livechat/models/res_users.py

describe('chatbotUtmReference (chatbot_script.py:19)', () => {
  test('formats model,id', () => {
    expect(chatbotUtmReference(CHATBOT_SCRIPT_MODEL, 42n)).toBe('chatbot.script,42');
  });
});

describe('computeChatbotLeadCount (chatbot_script.py:12-21)', () => {
  test('reads the count for the script utm reference', () => {
    const counts = new Map<string, number>([['chatbot.script,1', 3]]);
    expect(
      computeChatbotLeadCount({
        scriptModelName: 'chatbot.script',
        scriptId: 1n,
        countsByUtmReference: counts,
      }),
    ).toBe(3);
  });

  test('defaults to 0 when no leads match', () => {
    expect(
      computeChatbotLeadCount({
        scriptModelName: 'chatbot.script',
        scriptId: 2n,
        countsByUtmReference: new Map(),
      }),
    ).toBe(0);
  });
});

describe('planChatbotLeadsAction (chatbot_script.py:23-28)', () => {
  test('opens crm leads filtered by utm reference with create disabled', () => {
    expect(planChatbotLeadsAction({ scriptModelName: 'chatbot.script', scriptId: 7n })).toEqual({
      actionXmlId: CRM_LEAD_ALL_LEADS_ACTION,
      domain: [{ field: 'utm_reference', operator: '=', value: 'chatbot.script,7' }],
      context: { create: false },
    });
  });
});

describe('computeHasAccessCreateLead (res_users.py:10-12)', () => {
  test('mirrors sales_team.group_sale_salesman membership', () => {
    expect(SALES_MANAGER_GROUP).toBe('sales_team.group_sale_salesman');
    expect(computeHasAccessCreateLead({ hasSalesmanGroup: true })).toBe(true);
    expect(computeHasAccessCreateLead({ hasSalesmanGroup: false })).toBe(false);
  });
});
