// Pure port of crm_livechat crm.lead origin-channel access guards.
// Source: odoo-old/addons/crm_livechat/models/crm_lead.py
//   _prepare_create_values :18-28
//   write                  :30-39
//   action_open_livechat   :41-42
// ORM record access and action opening stay in the caller: these functions
// only decide whether a channel-access check is required and which message
// applies.

export const CREATE_ORIGIN_CHANNEL_ACCESS_ERROR =
  "You cannot create leads linked to channels you don't have access to.";

export const WRITE_ORIGIN_CHANNEL_ACCESS_ERROR =
  "You cannot update a lead and link it to a channel you don't have access to.";

/**
 * Create guard (crm_lead.py:18-28): collect origin_channel_id values from the
 * create vals list; access is checked when any truthy origin channel id is
 * present. Odoo calls has_access("read") on the browsed channels.
 */
export function originChannelIdsForCreate(
  valsList: readonly Readonly<Record<string, unknown>>[],
): bigint[] {
  const ids: bigint[] = [];
  for (const vals of valsList) {
    const id = vals['origin_channel_id'];
    if (typeof id === 'bigint') {
      ids.push(id);
    } else if (typeof id === 'number' && Number.isInteger(id) && id > 0) {
      ids.push(BigInt(id));
    }
  }
  return ids;
}

/**
 * Write guard (crm_lead.py:30-39): a truthy origin_channel_id in vals requires
 * a read-access check on that channel.
 */
export function originChannelIdForWrite(vals: Readonly<Record<string, unknown>>): bigint | null {
  const id = vals['origin_channel_id'];
  if (typeof id === 'bigint') {
    return id;
  }
  if (typeof id === 'number' && Number.isInteger(id) && id > 0) {
    return BigInt(id);
  }
  return null;
}

export type OriginChannelAccessError =
  | typeof CREATE_ORIGIN_CHANNEL_ACCESS_ERROR
  | typeof WRITE_ORIGIN_CHANNEL_ACCESS_ERROR;

export function canLinkOriginChannel(input: { readonly hasChannelReadAccess: boolean }): boolean {
  return input.hasChannelReadAccess;
}
