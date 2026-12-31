import { floatIsZero } from '@odoo/pkg-currency/float-round';
import type { OpaqueId } from '@odoo/pkg-tax';

export interface SaleInvoiceableLine {
  readonly id: OpaqueId;
  readonly displayType: string | false | null;
  readonly isDownpayment: boolean;
  readonly qtyToInvoice: number;
}

export interface SaleInvoiceableLinesInput {
  /** One order in order_line sequence, with finite quantities already computed. */
  readonly lines: readonly SaleInvoiceableLine[];
  /** Product Unit decimal places (a nonnegative integer). */
  readonly digits: number;
  readonly final?: boolean;
}

/** Odoo 20 sale_order.py:1968–2018, before _create_invoices processes the selection. */
export function selectSaleInvoiceableLineIds(input: SaleInvoiceableLinesInput): OpaqueId[] {
  const { lines, digits, final = false } = input;
  const precision = { precisionDigits: digits };
  const selected: OpaqueId[] = [];
  const downpayments: OpaqueId[] = [];
  let section: OpaqueId[] = [];
  let subsection: OpaqueId[] = [];

  for (const { id, displayType, qtyToInvoice, isDownpayment } of lines) {
    if (displayType === 'line_section') {
      section = [id];
      subsection = [];
      continue;
    }
    if (displayType === 'line_subsection') {
      subsection = [id];
      continue;
    }
    const isNote = displayType === 'line_note';
    if (!isNote && floatIsZero(qtyToInvoice, precision)) continue;
    if (!(qtyToInvoice > 0 || (qtyToInvoice < 0 && final) || isNote)) continue;
    if (isDownpayment) {
      downpayments.push(id);
      continue;
    }

    // A pending heading owns its notes until a regular line releases both levels.
    const pending = subsection.length ? subsection : section;
    if (pending.length && displayType) {
      pending.push(id);
      continue;
    }
    if (pending.length) {
      for (const headingId of section) selected.push(headingId);
      for (const headingId of subsection) selected.push(headingId);
      section = [];
      subsection = [];
    }
    selected.push(id);
  }
  return selected.concat(downpayments);
}
