// The delivery-slip main-address override and its stock picking decisions.
//
// Source: odoo-old/addons/stock/models/stock_picking.py:768-774 and
// odoo-old/addons/l10n_din5008_stock/report/din5008_stock_picking_layout.xml:6-15
// (Odoo 20). The contact widget and the address markup stay in the caller.
//
// `should_print_delivery_address` belongs to stock, but addon-stock does not
// port it, so the pure decision lives here with its source.

import { isToExternalLocation } from './picking-type';
import { isStockPicking, type StockPickingRecord } from './picking-record';

/**
 * Contact-widget fields of the delivery address
 * (din5008_stock_picking_layout.xml:10,13): address, name and phone, with no
 * marker.
 */
export const DELIVERY_ADDRESS_CONTACT_FIELDS = ['address', 'name', 'phone'] as const;

/** The partners a picking reads for its delivery address. */
export interface StockPickingPartners {
  /** `o.partner_id`; null is the empty recordset. */
  readonly partnerId?: number | null;
  /**
   * `o.move_ids[i].partner_id`, in move order. Only the first move is read
   * (`o.move_ids[0]`); an empty list is the empty recordset.
   */
  readonly movePartnerIds?: readonly (number | null)[];
}

/** A picking as the delivery-address templates read it. */
export interface DeliveryAddressInput extends StockPickingRecord, StockPickingPartners {
  /** `picking_type_code`, related to `o.picking_type_id.code`. */
  readonly pickingTypeCode?: string | null;
}

/**
 * `should_print_delivery_address` (stock_picking.py:768-770): there is at
 * least one move, the first move's partner or the picking partner is set, and
 * the operation type is outgoing (`_is_to_external_location`, :772-774).
 * Odoo returns a partner recordset or False; this returns its truthiness.
 */
export function shouldPrintDeliveryAddress(input: DeliveryAddressInput): boolean {
  const movePartnerIds = input.movePartnerIds ?? [];
  if (movePartnerIds.length === 0) {
    return false;
  }
  const firstMovePartner = movePartnerIds[0] ?? null;
  return (
    (firstMovePartner != null || input.partnerId != null) &&
    isToExternalLocation(input.pickingTypeCode)
  );
}

/**
 * `main_address` (din5008_stock_picking_layout.xml:8; `main_address_box` in
 * din5008_stock_templates.xml:23): the first move's partner when the delivery
 * address should print, otherwise the picking partner. Either side may be the
 * empty recordset (null): when the picking partner alone makes
 * `should_print_delivery_address` truthy, the first move's partner is still
 * what renders.
 */
export function mainAddressPartnerId(input: DeliveryAddressInput): number | null {
  if (shouldPrintDeliveryAddress(input)) {
    return input.movePartnerIds?.[0] ?? null;
  }
  return input.partnerId ?? null;
}

/** What the delivery-slip layout override renders. */
export interface DeliverySlipAddressPlan {
  /**
   * The override renders (din5008_stock_picking_layout.xml:6): the record is a
   * stock.picking and either the delivery address should print or the picking
   * has a partner.
   */
  readonly showOverride: boolean;
  /** The address partner (:8); null is an empty address. */
  readonly partnerId: number | null;
  /** The contact widget fields (:10,13). */
  readonly contactFields: readonly string[];
  /** `no_marker: True` (:10,13). */
  readonly noMarker: boolean;
}

/**
 * The main-address override of the DIN 5008 delivery slip
 * (din5008_stock_picking_layout.xml:6-15). Any other record leaves the base
 * layout's main address untouched.
 */
export function deliverySlipAddressPlan(
  input: DeliveryAddressInput | null | undefined,
): DeliverySlipAddressPlan {
  if (!isStockPicking(input)) {
    return {
      showOverride: false,
      partnerId: null,
      contactFields: DELIVERY_ADDRESS_CONTACT_FIELDS,
      noMarker: true,
    };
  }
  return {
    showOverride: shouldPrintDeliveryAddress(input) || input.partnerId != null,
    partnerId: mainAddressPartnerId(input),
    contactFields: DELIVERY_ADDRESS_CONTACT_FIELDS,
    noMarker: true,
  };
}
