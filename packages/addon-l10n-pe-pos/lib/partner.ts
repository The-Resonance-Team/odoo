/**
 * `res.partner` decisions from l10n_pe_pos/models/res_partner.py:9-18.
 */

/** The master-data partner the Peruvian POS requires (data/res_partner_data.xml). */
export const CONSUMIDOR_FINAL_PARTNER_XMLID = 'l10n_pe_pos.partner_pe_cf';

/**
 * `_pe_unlink_except_master_data` (res_partner.py:9-18): deleting the
 * anonymous final consumer raises a UserError. Returns the message instead of
 * raising; null when that partner is not among the records being deleted.
 */
export function consumidorFinalUnlinkError(
  unlinkedPartnerIds: readonly number[],
  consumidorFinalId: number,
  consumidorFinalDisplayName: string,
): string | null {
  if (!unlinkedPartnerIds.includes(consumidorFinalId)) {
    return null;
  }
  return `Deleting the partner ${consumidorFinalDisplayName} is not allowed because it is required by the Peruvian point of sale.`;
}
