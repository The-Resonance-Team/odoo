import { prepareSaleInvoiceHeader } from './invoice-header';
import type { SaleInvoiceHeader, SaleInvoiceHeaderInput } from './invoice-header';
import { prepareSaleInvoiceLines } from './invoice-lines';
import type { SaleInvoiceLinesInput } from './invoice-lines';

type Order = SaleInvoiceLinesInput['orders'][number] & { readonly header: SaleInvoiceHeaderInput };

export interface SaleInvoicesInput extends SaleInvoiceLinesInput {
  /** Unique order IDs in selection order. */
  readonly orders: readonly Order[];
  /** True keeps one invoice per retained order. */
  readonly grouped?: boolean;
  readonly raiseIfNothingToInvoice?: boolean;
  readonly nothingToInvoiceMessage?: string;
}

export class NothingToInvoiceError extends Error {
  override name = 'NothingToInvoiceError';

  constructor(
    message = `Cannot create an invoice. No items are available to invoice.

To resolve this issue, please ensure that:
   • The products have been delivered before attempting to invoice them.
   • The invoicing policy of the product is configured correctly.

If you want to invoice based on ordered quantities instead:
   • For consumable or storable products, open the product, go to the 'General Information' tab and change the 'Invoicing Policy' from 'Delivered Quantities' to 'Ordered Quantities'.
   • For services (and other products), change the 'Invoicing Policy' to 'Prepaid/Fixed Price'.
`,
  ) {
    super(message);
  }
}

const keys = [
  'companyId',
  'partnerId',
  'partnerShippingId',
  'currencyId',
  'fiscalPositionId',
  'invoiceIncotermId',
  'incotermLocation',
  'documentTaxMode',
] as const;

// A shared code point prefix occupies the same number of UTF-16 units on both sides.
function compareText(a: string, b: string): number {
  let offset = 0;
  for (const char of a) {
    const difference = char.codePointAt(0)! - (b.codePointAt(offset) ?? -1);
    if (difference) return difference;
    offset += char.length;
  }
  return a.length - b.length;
}

function compareHeaders(a: SaleInvoiceHeader, b: SaleInvoiceHeader): number {
  for (const key of keys) {
    const left = a[key];
    const right = b[key];
    if (left === right) continue;
    if (typeof left === 'string' && typeof right === 'string') return compareText(left, right);
    if (typeof left === 'string' || typeof right === 'string') {
      throw new TypeError(`Cannot compare text and numeric values for ${key}`);
    }
    const difference = Number(left) - Number(right);
    if (difference) return difference;
  }
  return 0;
}

function groupInvoices(headers: SaleInvoiceHeader[]): SaleInvoiceHeader[] {
  headers.sort(compareHeaders);
  const invoices: SaleInvoiceHeader[] = [];
  let index = 0;
  while (index < headers.length) {
    const first = headers[index];
    const refs = new Set<string>();
    const origins = new Set<string>();
    do {
      const current = headers[index++];
      refs.add(current.ref);
      origins.add(current.invoiceOrigin);
      if (current.paymentReference !== first.paymentReference) first.paymentReference = false;
      if (current !== first) {
        for (const line of current.lines) first.lines.push(line);
      }
    } while (index < headers.length && compareHeaders(first, headers[index]) === 0);

    // Use first appearance for a deterministic prefix where Odoo joins unordered sets.
    first.ref = Array.from([...refs].join(', '))
      .slice(0, 2000)
      .join('');
    first.invoiceOrigin = [...origins].join(', ');
    first.paymentReference ||= false;
    invoices.push(first);
  }
  return invoices;
}

// Wave 109 passes ordinary extra tax data through by reference. Isolate its JSON tree too.
function copyTaxData(data: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, copyValue(value)]));
}

function copyValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(copyValue);
  if (value && typeof value === 'object') return copyTaxData(value);
  return value;
}

/** Base sale.order._create_invoices up to the call to _create_account_invoices. */
export function prepareSaleInvoices(input: SaleInvoicesInput): SaleInvoiceHeader[] {
  const drafts = prepareSaleInvoiceLines(input);
  if (!drafts.length) {
    if (input.raiseIfNothingToInvoice === false) return [];
    throw new NothingToInvoiceError(input.nothingToInvoiceMessage);
  }
  const headers = new Map(input.orders.map((order) => [order.id, order.header]));
  const values = drafts.map(({ orderId, lines }) => ({
    ...prepareSaleInvoiceHeader(headers.get(orderId)!),
    lines,
  }));
  const invoices = input.grouped ? values : groupInvoices(values);
  const resequence = invoices.length < input.orders.length;
  for (const invoice of invoices) {
    for (const [index, line] of invoice.lines.entries()) {
      if (resequence) line.sequence = index + 1;
      if (!line.isDownpayment && line.extraTaxData)
        line.extraTaxData = copyTaxData(line.extraTaxData);
    }
  }
  return invoices;
}
