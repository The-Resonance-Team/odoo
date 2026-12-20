// Invoice label choice of Odoo 20's l10n_in
// (l10n_in/models/account_invoice.py:620-640).

import type { GstRegistrationType, GstTreatment } from './gst';

export type InvoiceLabel =
  | 'Tax Invoice'
  | 'Bill of Supply'
  | 'Invoice-cum-Bill of Supply'
  | 'Invoice';

const EXEMPT_TYPES = new Set(['exempt', 'nil_rated', 'non_gst']);

/**
 * `_get_l10n_in_invoice_label` (account_invoice.py:621-640): undefined outside an
 * Indian sale document (receipts excluded), otherwise 'Tax Invoice' for
 * regular/composition/SEZ exporters, 'Bill of Supply' when every line tax is
 * exempt/nil/non-GST (or the company is under composition), 'Invoice-cum-Bill
 * of Supply' for unregistered/consumer mixed invoices and 'Invoice' as the
 * fallback. `taxTypes` keeps null entries: Odoo maps the raw selection values
 * into a set, so a tax without an Indian type is not exempt.
 */
export function invoiceLabel(input: {
  readonly countryCode: string | null;
  readonly isSaleDocument: boolean;
  readonly gstTreatment: GstTreatment | null;
  readonly registrationType: GstRegistrationType | null;
  readonly taxTypes: readonly (string | null)[];
}): InvoiceLabel | undefined {
  if (input.countryCode !== 'IN' || !input.isSaleDocument) return undefined;
  const taxTypes = new Set(input.taxTypes);
  if (input.registrationType === 'regular' && taxTypes.size > 0) {
    if (input.gstTreatment === 'overseas' || input.gstTreatment === 'special_economic_zone') {
      return 'Tax Invoice';
    }
    if ([...taxTypes].every((type) => type !== null && EXEMPT_TYPES.has(type))) {
      return 'Bill of Supply';
    }
    if ([...taxTypes].every((type) => type === null || !EXEMPT_TYPES.has(type))) {
      return 'Tax Invoice';
    }
    if (input.gstTreatment === 'unregistered' || input.gstTreatment === 'consumer') {
      return 'Invoice-cum-Bill of Supply';
    }
  } else if (input.registrationType === 'composition') {
    return 'Bill of Supply';
  }
  return 'Invoice';
}
