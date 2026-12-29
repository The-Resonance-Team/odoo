// Pure port of the website_crm_livechat chatbot.script.step lead-values overlay.
// Source: odoo-old/addons/website_crm_livechat/models/chatbot_script_step.py
//   _chatbot_crm_prepare_lead_values :11-18
// The crm_livechat super() values are a caller input; the UTM ref lookup is the
// caller's (it resolves utm.utm_medium_website to an id).

export interface LivechatVisitorRef {
  readonly id: bigint;
  readonly displayName: string;
}

export interface ChatbotLeadVisitorOverlayInput {
  /** The channel's livechat visitor, or null when absent. */
  readonly visitor: LivechatVisitorRef | null;
  /** utm.utm_medium_website id (the ref resolved by the caller). */
  readonly websiteMediumId: bigint;
}

export interface ChatbotLeadVisitorValues {
  readonly name: string;
  readonly visitor_ids: readonly (readonly [4, bigint])[];
  readonly medium_id: bigint;
}

/**
 * _chatbot_crm_prepare_lead_values (chatbot_script_step.py:11-18): after the
 * crm_livechat super fills the base lead values, a livechat visitor overrides
 * the name, links the visitor and forces the website medium. Without a visitor
 * the super values are returned unchanged. The name uses Odoo's English
 * format ("%s's New Lead"); translation is the caller's concern.
 */
export function applyChatbotLeadVisitorOverlay<T extends Record<string, unknown>>(
  baseValues: T,
  input: ChatbotLeadVisitorOverlayInput,
): T | (T & ChatbotLeadVisitorValues) {
  if (input.visitor === null) {
    return { ...baseValues };
  }
  return {
    ...baseValues,
    name: `${input.visitor.displayName}'s New Lead`,
    visitor_ids: [[4, input.visitor.id] as const],
    medium_id: input.websiteMediumId,
  };
}
