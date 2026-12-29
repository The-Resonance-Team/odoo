// Pure port of crm_livechat discuss.channel lead bridge.
// Source: odoo-old/addons/crm_livechat/models/discuss_channel.py
//   _compute_has_crm_lead         :26-29
//   _convert_visitor_to_lead      :62-67
//   _prepare_lead_create_values   :69-83
//   _store_livechat_extra_fields  :85-95
// ORM, UTM ref lookup, channel history, message posting and Store stay in the
// caller: these functions only decide values.

export interface LivechatLeadCustomer {
  readonly id: bigint;
}

/**
 * Pick the livechat customer (discuss_channel.py:70-73): first
 * livechat_customer_partner_id, falling back to whatsapp_partner_id when the
 * field exists on the channel and no livechat customer is present.
 */
export function pickLivechatLeadCustomer(input: {
  readonly livechatCustomerPartnerIds: readonly LivechatLeadCustomer[];
  readonly hasWhatsappPartnerField: boolean;
  readonly whatsappPartnerId: bigint | null;
}): bigint | null {
  const first = input.livechatCustomerPartnerIds[0];
  if (first) {
    return first.id;
  }
  if (input.hasWhatsappPartnerField && input.whatsappPartnerId != null) {
    return input.whatsappPartnerId;
  }
  return null;
}

export interface LeadCreateValuesFromChannelInput {
  /** Values returned by super()._prepare_lead_create_values(partner, key). */
  readonly baseValues: Readonly<Record<string, unknown>>;
  readonly channelId: bigint;
  readonly channelType: string;
  readonly livechatCustomerPartnerIds: readonly LivechatLeadCustomer[];
  readonly hasWhatsappPartnerField: boolean;
  readonly whatsappPartnerId: bigint | null;
  readonly channelHistory: string;
  readonly livechatSourceId: bigint | null;
  readonly websiteMediumId: bigint | null;
}

/**
 * _prepare_lead_create_values (discuss_channel.py:69-83): overlays the
 * super values with the channel origin, the selected customer partner, the
 * channel history description, and livechat UTM source/medium for livechat
 * channels.
 */
export function prepareLeadValuesFromChannel(
  input: LeadCreateValuesFromChannelInput,
): Record<string, unknown> {
  const partnerId = pickLivechatLeadCustomer({
    livechatCustomerPartnerIds: input.livechatCustomerPartnerIds,
    hasWhatsappPartnerField: input.hasWhatsappPartnerField,
    whatsappPartnerId: input.whatsappPartnerId,
  });
  const values: Record<string, unknown> = {
    ...input.baseValues,
    origin_channel_id: input.channelId,
    partner_id: partnerId,
    description: input.channelHistory,
  };
  if (input.channelType === 'livechat') {
    if (input.livechatSourceId != null) {
      values.source_id = input.livechatSourceId;
    }
    if (input.websiteMediumId != null) {
      values.medium_id = input.websiteMediumId;
    }
  }
  return values;
}

/** _compute_has_crm_lead (discuss_channel.py:26-29). */
export function computeHasCrmLead(leadCount: number): boolean {
  return leadCount > 0;
}

/**
 * _store_livechat_extra_fields (discuss_channel.py:85-95): the extra
 * opportunity_ids (name) on livechat_customer_partner_ids is added only when
 * the current user has crm.lead read access.
 */
export function shouldStoreLivechatLeadOpportunities(input: {
  readonly hasCrmLeadReadAccess: boolean;
}): boolean {
  return input.hasCrmLeadReadAccess;
}
