// Pure ports of Odoo 20 mrp_subcontracting_account production valuation bridge.
// Source: odoo-old/addons/mrp_subcontracting_account/models/mrp_production.py
//   _cal_price :10-25
//
// The finished-move filtering, the reception move lookup, _get_value_from_account_move,
// _get_value_from_quotation and _select_seller stay with the caller. The ported
// piece is the extra_cost decision that feeds mrp_account's computeCalPrice.

/**
 * _cal_price (mrp_production.py:10-25): when the last done reception move is a
 * subcontract move, extra_cost is derived from the bill/quotation values or,
 * when neither is present, from the resolved supplier price (falling back to
 * the reception move's price unit). A non-subcontract reception leaves
 * extra_cost untouched (null here).
 */
export interface SubcontractExtraCostInput {
  readonly isSubcontract: boolean;
  readonly quantity: number;
  /** bill_data['value']. */
  readonly billValue: number;
  /** po_data['value']. */
  readonly poValue: number;
  /** supplier_info['price'] when resolved, else null. */
  readonly supplierPrice: number | null;
  /** last_done_receipt.price_unit. */
  readonly priceUnit: number;
}

export function computeSubcontractExtraCost(input: SubcontractExtraCostInput): number | null {
  if (!input.isSubcontract) return null;
  if (!input.billValue && !input.poValue) {
    return input.supplierPrice != null && input.supplierPrice
      ? input.supplierPrice
      : input.priceUnit;
  }
  if (input.quantity === 0)
    throw new Error('division by zero: subcontract receipt quantity is zero');
  return (input.billValue + input.poValue) / input.quantity;
}
