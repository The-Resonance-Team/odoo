// stock.move extension (odoo-old/addons/sale_purchase_stock/models/stock_move.py):
//   _get_description :9-15
//
// The product description hook, the picking type record and the message
// rendering stay in the caller.

export interface MoveDescriptionInput {
  /** stock.move.purchase_line_id is set. */
  readonly hasPurchaseLine: boolean;
  /** purchase_line_id.order_id.dest_address_id is set (dropshipping). */
  readonly hasDestAddress: boolean;
  /** dest_address_id.lang, null when unset. */
  readonly destAddressLang: string | null;
  /** env.user.lang. */
  readonly userLang: string;
  /** picking_id.partner_id.lang, from stock.move._get_lang (:2570-2572). */
  readonly pickingPartnerLang?: string | null;
  /** move.partner_id.lang, from stock.move._get_lang. */
  readonly movePartnerLang?: string | null;
}

export interface MoveDescriptionPlan {
  /** true: describe the product; false: keep the purchase/super description. */
  readonly useProductDescription: boolean;
  readonly lang: string;
}

/**
 * _get_description: in a dropshipping context (the purchase order has a
 * destination address) the product is described in the destination address
 * language, or the user language; otherwise the super description is kept,
 * which stock.move._get_lang draws in the picking partner, move partner or
 * user language.
 */
export function planMoveDescription(input: MoveDescriptionInput): MoveDescriptionPlan {
  if (input.hasPurchaseLine && input.hasDestAddress) {
    return { useProductDescription: true, lang: input.destAddressLang || input.userLang };
  }
  return {
    useProductDescription: false,
    lang: input.pickingPartnerLang || input.movePartnerLang || input.userLang,
  };
}
