// _compute_name (odoo-old/addons/sale/models/sale_order_line.py:524-539) with
// _get_sale_order_line_multiline_description_sale (:541-569).
//
// The ORM reads are the caller's: the product description_sale, the compiled
// variant description (_get_sale_order_line_multiline_description_variants,
// :571-619) and the downpayment description (:621-651, dates and invoice
// references) are passed in. Translation (env._) is not ported: the English
// format is used.

import type { OpaqueId } from '@odoo/pkg-tax';

export interface SaleLineNameInput {
  /** line.name before the compute. */
  readonly currentName: string;
  readonly productId: OpaqueId | null;
  readonly isDownpayment?: boolean;
  /** product_id.get_product_multiline_description_sale(with_display_name=False). */
  readonly productDescriptionSale?: string | null;
  /** _get_sale_order_line_multiline_description_variants() result. */
  readonly variantDescription?: string | null;
  readonly hasLinkedLine?: boolean;
  readonly hasComboItem?: boolean;
  /** linked_line_id.product_id.display_name. */
  readonly linkedLineProductDisplayName?: string | null;
  /** _get_downpayment_description() result. */
  readonly downpaymentDescription?: string | null;
}

/** _get_sale_order_line_multiline_description_sale: the non-empty parts joined by newlines. */
function multilineDescriptionSale(input: SaleLineNameInput): string {
  const parts: string[] = [];
  if (input.productDescriptionSale) parts.push(input.productDescriptionSale);
  if (input.variantDescription) parts.push(input.variantDescription);
  if (input.hasLinkedLine && !input.hasComboItem) {
    parts.push(`Option for: ${input.linkedLineProductDisplayName ?? ''}`);
  }
  return parts.join('\n');
}

/** _compute_name: a product line gets the sale description, a downpayment its description. */
export function computeSaleLineName(input: SaleLineNameInput): string {
  if (!input.productId && !input.isDownpayment) return input.currentName;
  if (input.productId) return multilineDescriptionSale(input);
  return input.downpaymentDescription ?? '';
}
