// `res.partner` payment behavior.
// Source: Odoo 20 addons/payment/models/res_partner.py.

/**
 * `_compute_payment_token_count` (res_partner.py:16-25): token counts grouped
 * by partner, defaulting to zero. Tokens of other partners are ignored.
 */
export function computePaymentTokenCount(
  partnerIds: readonly number[],
  tokenPartnerIds: readonly number[],
): Map<number, number> {
  const counts = new Map<number, number>();
  for (const partnerId of partnerIds) counts.set(partnerId, 0);
  for (const tokenPartnerId of tokenPartnerIds) {
    if (counts.has(tokenPartnerId)) {
      counts.set(tokenPartnerId, (counts.get(tokenPartnerId) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * `_get_payment_tokens` (res_partner.py:27-40): tokens of the partner or of
 * its commercial partner are manageable, in search-domain order.
 */
export function getManageableTokenPartnerIds(
  partnerId: number,
  commercialPartnerId: number,
): number[] {
  return partnerId === commercialPartnerId ? [partnerId] : [partnerId, commercialPartnerId];
}
