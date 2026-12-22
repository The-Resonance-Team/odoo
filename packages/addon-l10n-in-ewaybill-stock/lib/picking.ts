// Pure port of the stock.picking e-waybill actions and computes.
// Source: odoo-old/addons/l10n_in_ewaybill_stock/models/stock_picking.py:20-65
// (Odoo 20 @ 67611077d3ee).

export interface EwaybillStockProduct {
  readonly id: number;
  /** `name` */
  readonly name: string | null;
  /** `l10n_in_hsn_code` */
  readonly hsnCode: string | null;
}

/**
 * The HSN guard of `action_l10n_in_ewaybill_create` (stock_picking.py:22-24):
 * the distinct move products without an HSN code, in first-seen order.
 */
export function missingHsnProductNames(products: readonly EwaybillStockProduct[]): string[] {
  const seen = new Set<number>();
  const names: string[] = [];
  for (const product of products) {
    if (seen.has(product.id)) continue;
    seen.add(product.id);
    if (!product.hsnCode) names.push(product.name ?? '');
  }
  return names;
}

export interface CreateEwaybillPlanInput {
  readonly missingHsnProductNames: readonly string[];
  readonly hasExistingEwaybill: boolean;
  /** `picking_type_code` */
  readonly pickingTypeCode: string;
}

export type CreateEwaybillPlan =
  | { readonly ok: true; readonly typeXmlId: string }
  | { readonly ok: false; readonly error: string };

/**
 * `action_l10n_in_ewaybill_create` (stock_picking.py:20-38): refuse products
 * without an HSN code first, then an already-created e-waybill, then choose the
 * e-waybill type: a sales return for incoming transfers, "others" otherwise.
 */
export function createEwaybillPlan(input: CreateEwaybillPlanInput): CreateEwaybillPlan {
  if (input.missingHsnProductNames.length) {
    return {
      ok: false,
      error: `Please set HSN code in below products: \n${input.missingHsnProductNames.join('\n')}`,
    };
  }
  if (input.hasExistingEwaybill) {
    return { ok: false, error: 'Ewaybill already created for this picking.' };
  }
  const trailing =
    input.pickingTypeCode === 'incoming'
      ? 'type_delivery_challan_sub_sales_return'
      : 'type_delivery_challan_sub_others';
  return { ok: true, typeXmlId: `l10n_in_ewaybill_stock.${trailing}` };
}

/**
 * `_compute_l10n_in_ewaybill_details` (stock_picking.py:46-56): the e-waybill
 * number is shown only for an Indian picking whose e-waybill is a challan or
 * generated.
 */
export function pickingEwaybillName(input: {
  readonly countryCode: string | null;
  readonly ewaybillState: string | null;
  readonly ewaybillName: string | null;
}): string | null {
  const printable = input.ewaybillState === 'challan' || input.ewaybillState === 'generated';
  return input.countryCode === 'IN' && printable ? input.ewaybillName : null;
}

export interface PickingWithEwaybills {
  /** `name` */
  readonly name: string | null;
  /** `l10n_in_ewaybill_ids.state` */
  readonly ewaybillStates: readonly string[];
}

/**
 * `_unlink_l10n_in_ewaybill_picking` (stock_picking.py:58-65): a picking with a
 * generated e-waybill or challan cannot be deleted; the message lists the
 * blocked picking names.
 */
export function pickingUnlinkError(pickings: readonly PickingWithEwaybills[]): string | null {
  const blocked = pickings.filter((picking) =>
    picking.ewaybillStates.some((state) => state === 'challan' || state === 'generated'),
  );
  if (!blocked.length) return null;
  const names = blocked.map((picking) => picking.name ?? '').join(', ');
  return `This documents (${names}) cannot be deleted since it already has a generated E-waybill / Challan.`;
}
