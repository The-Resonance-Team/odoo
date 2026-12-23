/**
 * Invoice-side delivery-note links from Odoo 20
 * `l10n_gr_edi_delivery_note/models/account_move.py`.
 */
import { TYPES_WITH_CORRELATE_INVOICE } from '@odoo/addon-l10n-gr-edi';

/** A delivery picking as the correlated-pickings compute reads it. */
export interface CorrelatedPicking {
  mydataMark?: string | null;
  pickingTypeCode?: string | null;
}

/**
 * Correlated delivery notes of a move.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/account_move.py:14-21`
 * (`_compute_l10n_gr_edi_correlated_picking_ids`): delivery notes only exist
 * for `out_invoice` moves; the pickings reached from the invoice lines' sale
 * lines and their moves are kept when they carry a myDATA mark and are
 * outgoing. Any other move type gets an empty value (Odoo's False).
 *
 * Odoo's `mapped` deduplicates by id in model order; pass the pickings
 * already in that order.
 */
export function correlatedPickings(input: {
  moveType: string;
  pickings: readonly CorrelatedPicking[];
}): CorrelatedPicking[] {
  if (input.moveType !== 'out_invoice') {
    return [];
  }
  return input.pickings.filter(
    (picking) => !!picking.mydataMark && picking.pickingTypeCode === 'outgoing',
  );
}

/** One invoice payload and the marks of its correlated delivery notes. */
export interface InvoiceValuesWithMarks {
  values: Readonly<Record<string, unknown>>;
  invoiceType: string | null | undefined;
  correlatedMarks: readonly string[];
}

/**
 * Add `connected_marks` to invoice payload values.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/account_move.py:23-34`
 * (`_l10n_gr_edi_get_invoices_xml_vals`): every invoice value whose
 * `header_invoice_type` is not one of `TYPES_WITH_CORRELATE_INVOICE` gets
 * the marks of its move's correlated delivery notes (or `[]`); correlated
 * types are skipped, so the key stays absent. Odoo mutates the existing
 * dictionaries in place; this port returns new ones.
 */
export function invoicesWithConnectedMarks(
  invoices: readonly InvoiceValuesWithMarks[],
): Record<string, unknown>[] {
  return invoices.map((invoice) => {
    if ((TYPES_WITH_CORRELATE_INVOICE as readonly string[]).includes(invoice.invoiceType ?? '')) {
      return { ...invoice.values };
    }
    return { ...invoice.values, connected_marks: [...invoice.correlatedMarks] };
  });
}
