// Pure ports of the website_crm_livechat crm.lead visitor session count and
// the livechat-sessions action domain.
// Source: odoo-old/addons/website_crm_livechat/models/crm_lead.py
//   _compute_visitor_sessions_count :13-16
//   action_redirect_to_livechat_sessions :18-22
// The ORM read, the ir.actions xml lookup and the action dict are the caller's.

export const LIVECHAT_SESSION_ACTION_XML_ID =
  'website_livechat.website_visitor_livechat_session_action';

export type LivechatSessionDomainCondition =
  | {
      readonly op: 'condition';
      readonly field: 'livechat_visitor_id';
      readonly operator: 'in';
      readonly value: readonly bigint[];
    }
  | {
      readonly op: 'condition';
      readonly field: 'has_message';
      readonly operator: '=';
      readonly value: true;
    };

export type LivechatSessionDomain = readonly [
  Extract<LivechatSessionDomainCondition, { field: 'livechat_visitor_id' }>,
  Extract<LivechatSessionDomainCondition, { field: 'has_message' }>,
];

export interface LivechatSessionsActionPlan {
  readonly actionXmlId: string;
  readonly domain: LivechatSessionDomain;
}

/**
 * _compute_visitor_sessions_count (crm_lead.py:13-16): the count is the number
 * of discuss channels linked to the lead's visitors. Odoo evaluates
 * `len(lead.visitor_ids.discuss_channel_ids)` (a deduped recordset). The
 * caller supplies the channel ids; duplicates are removed to match recordset
 * semantics.
 */
export function countVisitorSessions(channelIds: readonly bigint[]): number {
  return new Set(channelIds).size;
}

/**
 * action_redirect_to_livechat_sessions (crm_lead.py:18-22): opens the website
 * livechat session action filtered to the lead's visitors that have messages.
 * The ir.actions lookup is the caller's; this returns the xml id and domain.
 */
export function planLivechatSessionsAction(
  visitorIds: readonly bigint[],
): LivechatSessionsActionPlan {
  return {
    actionXmlId: LIVECHAT_SESSION_ACTION_XML_ID,
    domain: [
      { op: 'condition', field: 'livechat_visitor_id', operator: 'in', value: [...visitorIds] },
      { op: 'condition', field: 'has_message', operator: '=', value: true },
    ],
  };
}
