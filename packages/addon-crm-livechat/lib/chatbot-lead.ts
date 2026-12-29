// Pure port of crm_livechat chatbot lead creation.
// Source: odoo-old/addons/crm_livechat/models/chatbot_script_step.py
//   _chatbot_crm_prepare_lead_values :18-47
//   _process_step_create_lead        :56-82
// The ORM, chatbot step dispatch, discuss channel history/message lookup,
// html2plaintext/mail tools, UTM refs and lead creation stay in the caller:
// these functions only decide values.

export type LeadType = 'lead' | 'opportunity';

export interface ChatbotLeadTeam {
  readonly id: bigint;
  readonly companyId: bigint | null;
  readonly useLeads: boolean;
}

/** Minimal html2plaintext: strip tags, decode common entities, trim. */
export function htmlToPlainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .trim();
}

/**
 * Lead name from chatbot (chatbot_script_step.py:19-22):
 * first user free input message body (html2plaintext, truncated to 100 chars)
 * wins; otherwise "<script title>'s New Lead".
 */
export function computeChatbotLeadName(input: {
  readonly scriptTitle: string;
  readonly firstUserFreeInputBody: string | null;
}): string {
  if (input.firstUserFreeInputBody != null) {
    return [...htmlToPlainText(input.firstUserFreeInputBody)].slice(0, 100).join('');
  }
  return `${input.scriptTitle}'s New Lead`;
}

export interface EffectiveChatbotTeamInput {
  readonly crmTeam: ChatbotLeadTeam | null;
  readonly partnerCompanyId: bigint | null;
}

/**
 * Company-mismatch clearing (chatbot_script_step.py:24-27): when the partner
 * has a company, the team has a company and they differ, the team is cleared.
 * A missing company on either side keeps the team.
 */
export function computeEffectiveChatbotTeam(
  input: EffectiveChatbotTeamInput,
): ChatbotLeadTeam | null {
  const team = input.crmTeam;
  if (
    input.partnerCompanyId != null &&
    team?.companyId != null &&
    input.partnerCompanyId !== team.companyId
  ) {
    return null;
  }
  return team;
}

export interface ChatbotLeadTypeInput {
  readonly effectiveTeam: ChatbotLeadTeam | null;
  /** True when a crm_team_id was configured on the step (even if cleared). */
  readonly crmTeamConfigured: boolean;
  readonly groupUseLeadEnabled: boolean;
}

/**
 * Type decision (chatbot_script_step.py:38-46):
 * - effective team present: lead when team.use_leads else opportunity;
 * - no team configured on the step: lead when crm.group_use_lead is enabled,
 *   else opportunity;
 * - team configured but cleared by company mismatch: type is not set (Odoo
 *   leaves it to the model default).
 */
export function computeChatbotLeadType(input: ChatbotLeadTypeInput): LeadType | undefined {
  if (input.effectiveTeam) {
    return input.effectiveTeam.useLeads ? 'lead' : 'opportunity';
  }
  if (!input.crmTeamConfigured) {
    return input.groupUseLeadEnabled ? 'lead' : 'opportunity';
  }
  return undefined;
}

export interface ChatbotLeadValuesInput {
  readonly scriptTitle: string;
  readonly scriptModelName: string;
  readonly scriptId: bigint;
  readonly crmTeam: ChatbotLeadTeam | null;
  readonly partnerCompanyId: bigint | null;
  readonly firstUserFreeInputBody: string | null;
  /** customer_values['description'] passed by the caller. */
  readonly customerDescription: string;
  /** discuss_channel._get_channel_history() result. */
  readonly channelHistory: string;
  readonly originChannelId: bigint;
  readonly chatbotSourceId: bigint;
  readonly groupUseLeadEnabled: boolean;
}

export interface ChatbotLeadValues {
  readonly description: string;
  readonly name: string;
  readonly origin_channel_id: bigint;
  readonly source_id: bigint;
  readonly utm_reference: string;
  readonly team_id: bigint | null;
  readonly user_id: false;
  readonly type?: LeadType;
}

/**
 * _chatbot_crm_prepare_lead_values (chatbot_script_step.py:18-47): build the
 * crm.lead create values. The UTM reference uses the script model name and id.
 * Description is the customer description concatenated with the channel
 * history, as Odoo does. The team may be cleared on company mismatch.
 */
export function prepareChatbotLeadValues(input: ChatbotLeadValuesInput): ChatbotLeadValues {
  const name = computeChatbotLeadName({
    scriptTitle: input.scriptTitle,
    firstUserFreeInputBody: input.firstUserFreeInputBody,
  });
  const effectiveTeam = computeEffectiveChatbotTeam({
    crmTeam: input.crmTeam,
    partnerCompanyId: input.partnerCompanyId,
  });
  const type = computeChatbotLeadType({
    effectiveTeam,
    crmTeamConfigured: input.crmTeam != null,
    groupUseLeadEnabled: input.groupUseLeadEnabled,
  });
  return {
    description: input.customerDescription + input.channelHistory,
    name,
    origin_channel_id: input.originChannelId,
    source_id: input.chatbotSourceId,
    utm_reference: `${input.scriptModelName},${input.scriptId.toString()}`,
    team_id: effectiveTeam?.id ?? null,
    user_id: false,
    ...(type !== undefined ? { type } : {}),
  };
}

export interface ChatbotCreateLeadInput extends ChatbotLeadValuesInput {
  readonly isPublicUser: boolean;
  readonly customerEmail: string | null;
  readonly customerPhone: string | null;
  readonly partnerId: bigint | null;
}

export interface ChatbotCreateLeadValues extends ChatbotLeadValues {
  readonly email_from?: string | null;
  readonly phone?: string | null;
  readonly partner_id?: bigint | null;
}

/**
 * _process_step_create_lead (chatbot_script_step.py:56-82): public users
 * contribute email/phone; logged-in users contribute partner_id. The caller
 * creates the lead and calls _assign_userless_lead_in_team.
 */
export function prepareChatbotCreateLeadValues(
  input: ChatbotCreateLeadInput,
): ChatbotCreateLeadValues {
  const base = prepareChatbotLeadValues(input);
  if (input.isPublicUser) {
    return { ...base, email_from: input.customerEmail, phone: input.customerPhone };
  }
  return { ...base, partner_id: input.partnerId };
}
