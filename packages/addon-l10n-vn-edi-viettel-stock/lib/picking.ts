// Pure port of the stock.picking EDI computes of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel_stock/models/stock_picking.py
//   _compute_l10n_vn_edi_show_send_button :77-106
//   _compute_l10n_vn_edi_symbol_id        :108-118
// (Odoo 20 @ 67611077d3ee).
// The recordset stays in the caller: each picking is passed as plain values.

/** The stock.location values the button compute reads. */
export interface PickingLocationRef {
  /** `location.usage`; null when the field is unset. */
  readonly usage: string | null;
  /** `location.warehouse_id` id, or false for the empty many2one. */
  readonly warehouseId: number | false | null;
}

/** The stock.picking.type values the button compute reads. */
export interface PickingTypeRef {
  /** `code` selection: incoming, outgoing, internal or mrp_operation. */
  readonly code: string | null;
  /**
   * `default_location_dest_id.subcontractor_ids` ids. The stock.subcontractor
   * mixin is only installed with the subcontracting module, so the caller
   * passes an empty list when it is absent.
   */
  readonly defaultLocationDestSubcontractorIds?: readonly number[];
}

export interface ShowSendButtonInput {
  /** `company.l10n_vn_edi_send_transfer_note` (read with sudo in Odoo). */
  readonly companySendTransferNote: boolean;
  readonly isSent: boolean;
  /** `picking.state`: draft, waiting, confirmed, assigned, done or cancel. */
  readonly state: string;
  readonly location: PickingLocationRef;
  readonly locationDest: PickingLocationRef;
  readonly pickingType: PickingTypeRef;
  /** `'subcontractor_ids' in env['stock.location']._fields`. */
  readonly hasSubcontracting: boolean;
}

/**
 * _compute_l10n_vn_edi_show_send_button (stock_picking.py:85-106): show the
 * Send to SInvoice button for an unsent pickable transfer to another
 * warehouse, a subcontractor or transit, never for an incoming receipt.
 */
export function showSendButton(input: ShowSendButtonInput): boolean {
  const destination = input.locationDest;
  const isInterWarehouse =
    destination.usage === 'internal' &&
    (destination.warehouseId ?? false) !== (input.location.warehouseId ?? false);
  const isSubcontractorTransfer =
    input.hasSubcontracting &&
    destination.usage === 'internal' &&
    Boolean(input.pickingType.defaultLocationDestSubcontractorIds?.length);
  const isTransit = destination.usage === 'transit';
  const isNotReceipts = input.pickingType.code !== 'incoming';

  return (
    input.companySendTransferNote &&
    !input.isSent &&
    (input.state === 'assigned' || input.state === 'done') &&
    (isInterWarehouse || isSubcontractorTransfer || isTransit) &&
    isNotReceipts
  );
}

export interface ComputePickingSymbolInput<Symbol> {
  /** `company.country_id.code`; null when the company has no country. */
  readonly countryCode: string | null;
  /** `picking_type_id.warehouse_id.l10n_vn_edi_sinvoice_symbol_id`. */
  readonly warehouseSymbol: Symbol | null | undefined;
  /** `company.l10n_vn_edi_stock_default_sinvoice_symbol_id` (sudo in Odoo). */
  readonly companyDefaultSymbol: Symbol | null | undefined;
}

/**
 * _compute_l10n_vn_edi_symbol_id (stock_picking.py:109-118): only a Vietnamese
 * company gets a symbol, and the warehouse's own symbol wins over the company
 * default. The many2one value is an empty recordset outside VN, modelled as
 * null.
 */
export function computePickingSymbol<Symbol>(
  input: ComputePickingSymbolInput<Symbol>,
): Symbol | null {
  if (input.countryCode !== 'VN') {
    return null;
  }
  return input.warehouseSymbol || input.companyDefaultSymbol || null;
}
