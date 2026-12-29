// Pure ports of the stock_delivery choose.delivery.carrier wizard.
// Source: odoo-old/addons/stock_delivery/wizard/choose_delivery_carrier.py
// (pinned 67611077d3ee), lines cited per function.
// The wizard record and the translated messages stay with the caller.

/**
 * `_compute_invoicing_message` (:9-13): a real-cost carrier replaces the
 * message with "the shipping price will be set once the delivery is done".
 */
export function computeInvoicingMessage(input: {
  readonly baseMessage: string;
  readonly invoicePolicy: string;
  readonly realCostMessage: string;
}): string {
  return input.invoicePolicy === 'real' ? input.realCostMessage : input.baseMessage;
}
