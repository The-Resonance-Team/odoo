// Pure port of the DIN 5008 sale document title.
//
// Source: odoo-old/addons/l10n_din5008_sale/report/din5008_sale_templates.xml:93-99
// (Odoo 20); the variable is consumed by
// odoo-old/addons/l10n_din5008/report/din5008_report.xml:105-114. QWeb
// rendering stays in the caller.

import { isQuotationState, isSaleOrder, type SaleRecord } from './sale-record';

/** A proforma context title (din5008_sale_templates.xml:95). */
export const SALE_PROFORMA_TITLE = 'Pro Forma Invoice';

/** A draft or sent order (din5008_sale_templates.xml:96). */
export const SALE_QUOTATION_TITLE = 'Quotation';

/** Every other state (din5008_sale_templates.xml:97). */
export const SALE_ORDER_TITLE = 'Sales Order';

/** The record fields the title decision reads. */
export interface SaleTitleInput extends SaleRecord {
  /** `doc.state`. */
  readonly state?: string | null;
  /** `doc.env.context.get('proforma')` is truthy. */
  readonly proforma?: boolean;
}

/**
 * The span of `din5008_document_title`
 * (din5008_sale_templates.xml:93-99): nothing for no record or another model,
 * "Pro Forma Invoice" when the context asks for a proforma, "Quotation" for
 * draft and sent, and "Sales Order" for every other state.
 */
export function saleDocumentTitle(record: SaleTitleInput | null | undefined): string {
  if (!isSaleOrder(record)) {
    return '';
  }
  if (record.proforma) {
    return SALE_PROFORMA_TITLE;
  }
  return isQuotationState(record.state) ? SALE_QUOTATION_TITLE : SALE_ORDER_TITLE;
}
