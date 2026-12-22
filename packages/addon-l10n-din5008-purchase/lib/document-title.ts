// Pure port of the DIN 5008 purchase document title.
//
// Source: odoo-old/addons/l10n_din5008_purchase/report/
// din5008_purchase_order_templates.xml:51-57 (Odoo 20); the variable is
// consumed by odoo-old/addons/l10n_din5008/report/din5008_report.xml:105-114.
// QWeb rendering stays in the caller.

import { isPurchaseOrder, type PurchaseRecord } from './purchase-record';

/** RFQ states share one title (din5008_purchase_order_templates.xml:53). */
export const PURCHASE_QUOTATION_TITLE = 'Request for Quotation';

/** A confirmed purchase order (din5008_purchase_order_templates.xml:54). */
export const PURCHASE_ORDER_TITLE = 'Purchase Order';

/** A cancelled purchase order (din5008_purchase_order_templates.xml:55). */
export const CANCELLED_PURCHASE_ORDER_TITLE = 'Cancelled Purchase Order';

/** The record fields the title decision reads. */
export interface PurchaseTitleInput extends PurchaseRecord {
  /** `o.state`. */
  readonly state?: string | null;
}

/**
 * The span of `din5008_document_title`
 * (din5008_purchase_order_templates.xml:51-57): '' for no record or another
 * model, "Request for Quotation" for draft, sent and to approve, "Purchase
 * Order" for purchase, "Cancelled Purchase Order" for cancel, and '' for any
 * other state (QWeb renders the empty span).
 */
export function purchaseDocumentTitle(record: PurchaseTitleInput | null | undefined): string {
  if (!isPurchaseOrder(record)) {
    return '';
  }
  switch (record.state) {
    case 'draft':
    case 'sent':
    case 'to approve':
      return PURCHASE_QUOTATION_TITLE;
    case 'purchase':
      return PURCHASE_ORDER_TITLE;
    case 'cancel':
      return CANCELLED_PURCHASE_ORDER_TITLE;
    default:
      return '';
  }
}
