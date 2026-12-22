// Pure port of the DIN 5008 sale information block.
//
// Source: odoo-old/addons/l10n_din5008_sale/report/din5008_sale_templates.xml:5-50
// (Odoo 20); the variable is consumed by
// odoo-old/addons/l10n_din5008/report/din5008_report.xml:80-93. The QWeb table
// and record access stay in the caller.

import { formatDdMmYyyy, type CalendarDate } from './calendar-date';
import { isQuotationState, isSaleOrder, type SaleRecord } from './sale-record';

/** One row of the information table. */
export interface SaleInformationRow {
  readonly label: string;
  readonly value: string;
}

/** The record fields the information block reads. */
export interface SaleInformationInput extends SaleRecord {
  /** `doc.state`. */
  readonly state?: string | null;
  /** `doc.name`. */
  readonly name?: string | null;
  /** `doc.date_order`; a datetime, so the caller supplies its calendar day. */
  readonly dateOrder?: CalendarDate | null;
  /** `doc.validity_date`; a date. */
  readonly validityDate?: CalendarDate | null;
  /** `doc.commitment_date`; a datetime, so the caller supplies its calendar day. */
  readonly commitmentDate?: CalendarDate | null;
  /** `doc.client_order_ref`. */
  readonly clientOrderRef?: string | null;
  /** `doc.user_id.name`; null when `doc.user_id` is unset. */
  readonly salespersonName?: string | null;
  /** `'incoterm' in doc._fields` (sale defines the field). */
  readonly hasIncotermField?: boolean;
  /** `doc.incoterm.code`; null when `doc.incoterm` is unset. */
  readonly incotermCode?: string | null;
}

/**
 * The rows of the information block (din5008_sale_templates.xml:5-50), in QWeb
 * order. Draft and sent orders show the quotation rows (name, order date,
 * expiration); every other state shows the order rows (name, order date,
 * delivery date). The customer reference, salesperson and incoterm rows follow
 * in both branches, each only when its record or field is set.
 */
export function saleInformationRows(
  input: SaleInformationInput | null | undefined,
): SaleInformationRow[] {
  if (!isSaleOrder(input)) {
    return [];
  }
  const rows: SaleInformationRow[] = [];
  const quotation = isQuotationState(input.state);
  if (input.name) {
    rows.push({ label: quotation ? 'Quotation No.:' : 'Order No.:', value: input.name });
  }
  if (input.dateOrder) {
    rows.push({
      label: quotation ? 'Quotation Date:' : 'Order Date:',
      value: formatDdMmYyyy(input.dateOrder),
    });
  }
  if (quotation) {
    if (input.validityDate) {
      rows.push({ label: 'Expiration:', value: formatDdMmYyyy(input.validityDate) });
    }
  } else if (input.commitmentDate) {
    rows.push({ label: 'Delivery Date:', value: formatDdMmYyyy(input.commitmentDate) });
  }
  if (input.clientOrderRef) {
    rows.push({ label: 'Customer Reference:', value: input.clientOrderRef });
  }
  if (input.salespersonName != null) {
    rows.push({ label: 'Salesperson:', value: input.salespersonName });
  }
  if (input.hasIncotermField && input.incotermCode != null) {
    rows.push({ label: 'Incoterm:', value: input.incotermCode });
  }
  return rows;
}
