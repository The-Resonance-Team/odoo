// Pure port of the DIN 5008 purchase information block.
//
// Source: odoo-old/addons/l10n_din5008_purchase/report/
// din5008_purchase_order_templates.xml:3-38 (Odoo 20); the variable is
// consumed by odoo-old/addons/l10n_din5008/report/din5008_report.xml:80-93.
// The QWeb table and record access stay in the caller.

import { formatDdMmYyyy, type CalendarDate } from './calendar-date';
import { isPurchaseOrder, type PurchaseRecord } from './purchase-record';

/** One row of the information table. */
export interface PurchaseInformationRow {
  /** The label cell; null when QWeb renders no label cell for the state. */
  readonly label: string | null;
  readonly value: string;
}

/** The record fields the information block reads. */
export interface PurchaseInformationInput extends PurchaseRecord {
  /** `o.state`. */
  readonly state?: string | null;
  /** `o.name`. */
  readonly name?: string | null;
  /** `o.user_id.name`; null when `o.user_id` is unset. */
  readonly representativeName?: string | null;
  /** `o.partner_ref`. */
  readonly partnerReference?: string | null;
  /** `o.date_approve`. */
  readonly orderDate?: CalendarDate | null;
  /** `o.date_order`. */
  readonly orderDeadline?: CalendarDate | null;
  /** `o.date_planned`. */
  readonly expectedArrival?: CalendarDate | null;
  /** `o.incoterm_id.code`; null when `o.incoterm_id` is unset. */
  readonly incotermCode?: string | null;
}

/**
 * The label before the order name (din5008_purchase_order_templates.xml:7-9):
 * "Request for Quotation No.:" in draft, "Purchase Order No.:" for sent, to
 * approve and purchase, "Cancelled Purchase Order No.:" for cancel, and null
 * for any other state, where QWeb renders only the value cell.
 */
export function purchaseNameLabel(state?: string | null): string | null {
  switch (state) {
    case 'draft':
      return 'Request for Quotation No.:';
    case 'sent':
    case 'to approve':
    case 'purchase':
      return 'Purchase Order No.:';
    case 'cancel':
      return 'Cancelled Purchase Order No.:';
    default:
      return null;
  }
}

/**
 * The rows of the purchase information block
 * (din5008_purchase_order_templates.xml:4-37), in QWeb order: the order name
 * with its state label, the purchase representative, the order reference,
 * the three dd.MM.yyyy dates and the incoterm code. Each row renders only
 * when its record or field is set.
 */
export function purchaseInformationRows(
  input: PurchaseInformationInput | null | undefined,
): PurchaseInformationRow[] {
  if (!isPurchaseOrder(input)) {
    return [];
  }
  const rows: PurchaseInformationRow[] = [];
  if (input.name) {
    rows.push({ label: purchaseNameLabel(input.state), value: input.name });
  }
  if (input.representativeName != null) {
    rows.push({ label: 'Purchase Representative:', value: input.representativeName });
  }
  if (input.partnerReference) {
    rows.push({ label: 'Order Reference:', value: input.partnerReference });
  }
  if (input.orderDate != null) {
    rows.push({ label: 'Order Date:', value: formatDdMmYyyy(input.orderDate) });
  }
  if (input.orderDeadline != null) {
    rows.push({ label: 'Order Deadline:', value: formatDdMmYyyy(input.orderDeadline) });
  }
  if (input.expectedArrival != null) {
    rows.push({ label: 'Expected Arrival:', value: formatDdMmYyyy(input.expectedArrival) });
  }
  if (input.incotermCode != null) {
    rows.push({ label: 'Incoterm:', value: input.incotermCode });
  }
  return rows;
}
