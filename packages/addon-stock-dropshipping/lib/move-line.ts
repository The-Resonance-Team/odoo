// Pure ports of the stock_dropshipping stock.move.line lot partner decisions.
// Source: odoo-old/addons/stock_dropshipping/models/stock_move_line.py
// (pinned 67611077d3ee), lines cited per function.

export interface LotPartnerInput {
  /** move_id.picking_id.is_dropship. */
  readonly isDropship: boolean;
  /** picking.purchase_id.dest_address_id. */
  readonly purchaseDestAddressId: bigint | null;
  /** picking.sale_id.partner_shipping_id. */
  readonly salePartnerShippingId: bigint | null;
  /** super()._get_lot_partner(). */
  readonly superPartnerId: bigint | null;
}

/**
 * `_get_lot_partner` (:7-12): a dropship line's lot belongs to the purchase
 * destination address, or else to the sale shipping partner; other lines keep
 * the base partner.
 */
export function selectLotPartner(input: LotPartnerInput): bigint | null {
  if (input.isDropship) {
    const partner = input.purchaseDestAddressId ?? input.salePartnerShippingId;
    if (partner !== null) {
      return partner;
    }
  }
  return input.superPartnerId;
}

export interface DropshipMoveLine {
  readonly isDropship: boolean;
  readonly lotId: bigint | null;
  /** move_line._get_lot_partner(). */
  readonly partnerId: bigint | null;
}

export interface LotPartnerLink {
  readonly lotId: bigint;
  readonly partnerId: bigint;
}

/**
 * `_action_done` (:14-20): after the base validation, every dropship move line
 * with a partner links it to its lot (`lot_id.partner_ids |= partner`). An
 * empty lot is a no-op write in Odoo, so a line without lot or partner plans
 * nothing. The write is the caller's.
 */
export function planLotPartnerLinks(lines: readonly DropshipMoveLine[]): LotPartnerLink[] {
  const links: LotPartnerLink[] = [];
  for (const line of lines) {
    if (line.isDropship && line.lotId !== null && line.partnerId !== null) {
      links.push({ lotId: line.lotId, partnerId: line.partnerId });
    }
  }
  return links;
}
