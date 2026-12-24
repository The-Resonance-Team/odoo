// Pure ports of the stock_dropshipping picking decisions.
// Source: odoo-old/addons/stock_dropshipping/models/stock.py and
// models/product.py (pinned 67611077d3ee), lines cited per function.

import { isDropshipped, type LocationRef } from '@odoo/addon-stock-account';

export interface PickingLocations {
  /** picking.location_id. */
  readonly source: LocationRef;
  /** picking.location_dest_id. */
  readonly destination: LocationRef;
}

/**
 * `StockPicking._compute_is_dropship` (stock.py:37-41): a picking is a dropship
 * when its source is a supplier (or company-less transit) and its destination
 * a customer (or company-less transit). That is stock.move's `_is_dropshipped`
 * location predicate, already ported by addon-stock-account
 * (lib/stock-move-direction.ts).
 */
export function computeIsDropshipPicking(locations: PickingLocations): boolean {
  return isDropshipped(locations);
}

/** `StockPicking._is_to_external_location` (stock.py:43-46). */
export function isToExternalLocation(superValue: boolean, isDropship: boolean): boolean {
  return superValue || isDropship;
}

export interface DropshipPickingRef {
  readonly id: bigint;
  /** picking.is_dropship. */
  readonly isDropship: boolean;
}

export interface DropshipPickingSplit {
  /** Input of `action_view_picking` / `action_view_delivery`. */
  readonly regular: bigint[];
  /** Input of `action_view_dropship`. */
  readonly dropship: bigint[];
}

/**
 * `action_view_picking` / `action_view_dropship` (purchase.py:23-28) and
 * `action_view_delivery` / `action_view_dropship` (sale.py:20-25): each action
 * opens the pickings filtered on `is_dropship`. Building the action is the
 * caller's.
 */
export function splitPickingIdsByDropship(
  pickings: readonly DropshipPickingRef[],
): DropshipPickingSplit {
  const regular: bigint[] = [];
  const dropship: bigint[] = [];
  for (const picking of pickings) {
    (picking.isDropship ? dropship : regular).push(picking.id);
  }
  return { regular, dropship };
}

export interface PickingDescriptionInput {
  /** picking_type_id.code; null when the picking has no type. */
  readonly pickingTypeCode: string | null;
  /** product.description_pickingout. */
  readonly descriptionPickingout: string;
  /** product.display_name. */
  readonly displayName: string;
  /** super()._get_description(picking_type_id). */
  readonly superDescription: string;
}

/**
 * `ProductProduct._get_description` (product.py:9-13): a dropship picking
 * describes the product with its outgoing description, falling back to the
 * display name when that is empty; other picking types keep the base
 * description.
 */
export function selectPickingDescription(input: PickingDescriptionInput): string {
  if (input.pickingTypeCode === 'dropship') {
    return input.descriptionPickingout || input.displayName;
  }
  return input.superDescription;
}
