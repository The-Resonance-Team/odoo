// Pure ports of the cross-model guards in the marketing_card addon.
// Sources: odoo-old/addons/marketing_card/models/ir_model.py
//          odoo-old/addons/marketing_card/models/utm_source.py
//          odoo-old/addons/marketing_card/models/card_campaign_tag.py
// The unlink, the env.ref lookup and the random draw stay in the caller.

/** `marketing_card.utm_source_marketing_card` (utm_source.py:9). */
export const MARKETING_CARD_UTM_SOURCE_XML_ID = 'marketing_card.utm_source_marketing_card';

/**
 * `ir.model._delete_linked_campaigns` (ir_model.py:7-11): campaigns whose
 * res_model is one of the removed models are unlinked. Returns their ids.
 */
export function campaignIdsOnRemovedModels(
  campaigns: Iterable<{ readonly id: number; readonly resModel: string | false }>,
  removedModels: Iterable<string>,
): number[] {
  const removed = new Set(removedModels);
  return [...campaigns]
    .filter((campaign) => campaign.resModel !== false && removed.has(campaign.resModel))
    .map((campaign) => campaign.id);
}

/**
 * `utm.source._unlink_except_utm_source_marketing_card` (utm_source.py:7-15):
 * the marketing card source may not be deleted. Returns Odoo's English
 * UserError message, or null when the unlink is allowed.
 */
export function checkProtectedUtmSourceUnlink(
  protectedSource: { readonly id: number; readonly name: string } | false,
  idsToUnlink: Iterable<number>,
): string | null {
  if (!protectedSource || !new Set(idsToUnlink).has(protectedSource.id)) {
    return null;
  }
  return `The UTM source '${protectedSource.name}' cannot be deleted as it is used to promote marketing cards campaigns.`;
}

/** `card.campaign.tag` constraints (card_campaign_tag.py:16-19). */
export const CARD_TAG_NAME_UNIQUE_MESSAGE = 'Tags may not reuse existing names.';

/** The 1..11 color range of `randint(1, 11)` (card_campaign_tag.py:10-11). */
export const CARD_TAG_COLOR_MIN = 1;
export const CARD_TAG_COLOR_MAX = 11;

/**
 * The pure decision of `_get_default_color` (card_campaign_tag.py:10-11):
 * map a uniform random draw in [0, 1) onto the inclusive 1..11 range.
 */
export function cardTagColorFromDraw(draw: number): number {
  if (!(draw >= 0 && draw < 1)) {
    throw new RangeError('draw must be in [0, 1)');
  }
  return CARD_TAG_COLOR_MIN + Math.floor(draw * (CARD_TAG_COLOR_MAX - CARD_TAG_COLOR_MIN + 1));
}
