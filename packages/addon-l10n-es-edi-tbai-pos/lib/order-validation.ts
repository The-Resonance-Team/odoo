// Validations of POS orders that require TicketBAI.
// Source: odoo-old/addons/l10n_es_edi_tbai_pos/models/pos_order.py:69-115.

/**
 * Python `%s` of an Odoo Float. The limit is a float field, so Odoo prints
 * `400.0`; JavaScript prints the same shortest form except that integral
 * numbers lose the `.0`, which is added back here.
 */
function formatOdooFloat(value: number): string {
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
}

/** A linked refunded order, reduced to what the checks read. */
export interface RefundedPosOrder {
  readonly hasAccountMove: boolean;
}

/**
 * The checks of `_process_saved_order` (pos_order.py:69-84). The method
 * returns early when the order does not require TicketBAI; then a
 * non-invoiced order may not exceed the simplified-invoice limit, and a
 * refund must be invoiced exactly when its linked order was. Each failure is
 * the `UserError` message; `null` means `super()._process_saved_order` runs.
 */
export function savedOrderError(input: {
  readonly isRequired: boolean;
  readonly toInvoice: boolean;
  readonly amountTotal: number;
  readonly simplifiedInvoiceLimit: number;
  readonly refundedOrder: RefundedPosOrder | null;
}): string | null {
  if (!input.isRequired) return null;
  if (!input.toInvoice && input.amountTotal > input.simplifiedInvoiceLimit) {
    const limit = formatOdooFloat(input.simplifiedInvoiceLimit);
    return `Please create an invoice for an amount over ${limit}.`;
  }
  const refunded = input.refundedOrder;
  if (refunded) {
    if (input.toInvoice && !refunded.hasAccountMove) {
      return "You cannot invoice a refund whose linked order hasn't been invoiced.";
    }
    if (!input.toInvoice && refunded.hasAccountMove) {
      return 'Please invoice the refund as the linked order has been invoiced.';
    }
  }
  return null;
}

/** One order of a consolidation, reduced to what `_prepare_invoice_vals` reads. */
export interface PosInvoiceOrder {
  readonly isTbaiRequired: boolean;
  readonly l10nEsInvoiceType: string | false | null;
}

/** The result of the TicketBAI part of `_prepare_invoice_vals`. */
export interface PosInvoiceValsPlan {
  readonly error: string | null;
  readonly values: Record<string, unknown>;
}

/**
 * The TicketBAI part of `_prepare_invoice_vals` (pos_order.py:104-115): all
 * consolidated orders must agree on whether TicketBAI is required; when it
 * is, they must also agree on the refund reason, which is copied to the
 * invoice values. The `super()` values are passed in and returned as a copy.
 *
 * Odoo indexes `mapped(...)[0]` and raises on an empty order list; that case
 * is a caller error and is not modelled (the base values come back).
 */
export function prepareInvoiceVals(input: {
  readonly baseValues: Readonly<Record<string, unknown>>;
  readonly orders: readonly PosInvoiceOrder[];
}): PosInvoiceValsPlan {
  const values: Record<string, unknown> = { ...input.baseValues };
  const required = new Set(input.orders.map((order) => order.isTbaiRequired));
  if (required.size > 1) {
    return {
      error: "You cannot mix orders that require TicketBAI with those that don't.",
      values,
    };
  }
  const [isRequired] = required;
  if (isRequired) {
    // Odoo stores an unset selection as False; null is normalized to it so
    // that two unset orders agree.
    const reasons = new Set(input.orders.map((order) => order.l10nEsInvoiceType ?? false));
    if (reasons.size > 1) {
      return {
        error: 'You cannot consolidate orders with different TicketBAI refund reasons.',
        values,
      };
    }
    values['l10n_es_invoice_type'] = [...reasons][0];
  }
  return { error: null, values };
}
