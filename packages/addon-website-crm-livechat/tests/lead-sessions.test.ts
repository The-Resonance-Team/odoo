// Ports crm.lead visitor session count and livechat-sessions action.
// Source: odoo-old/addons/website_crm_livechat/models/crm_lead.py:13-22
// No Odoo test covers these methods; cases derive from the source.
import { describe, expect, test } from 'bun:test';

import {
  countVisitorSessions,
  LIVECHAT_SESSION_ACTION_XML_ID,
  planLivechatSessionsAction,
} from '../index';

describe('countVisitorSessions (crm_lead.py:13-16)', () => {
  test('counts unique discuss channels across visitors', () => {
    expect(countVisitorSessions([10n, 20n, 10n, 30n])).toBe(3);
  });

  test('returns 0 when there are no channels', () => {
    expect(countVisitorSessions([])).toBe(0);
  });
});

describe('planLivechatSessionsAction (crm_lead.py:18-22)', () => {
  test('targets the website livechat session action with the visitor/message domain', () => {
    expect(planLivechatSessionsAction([5n, 9n])).toEqual({
      actionXmlId: LIVECHAT_SESSION_ACTION_XML_ID,
      domain: [
        { op: 'condition', field: 'livechat_visitor_id', operator: 'in', value: [5n, 9n] },
        { op: 'condition', field: 'has_message', operator: '=', value: true },
      ],
    });
  });

  test('copies visitor ids so callers cannot mutate the domain', () => {
    const ids = [1n, 2n];
    const plan = planLivechatSessionsAction(ids);
    ids.push(3n);
    expect(plan.domain[0].value).toEqual([1n, 2n]);
  });

  test('an empty visitor list yields an empty in-domain', () => {
    expect(planLivechatSessionsAction([]).domain[0].value).toEqual([]);
  });
});
