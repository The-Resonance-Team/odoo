import type { OpaqueId } from '@odoo/pkg-tax';
import { selectSaleInvoiceableLineIds } from './invoiceable-lines';
import type { SaleInvoiceableLine } from './invoiceable-lines';

export interface SaleInvoiceSourceLine extends SaleInvoiceableLine {
  readonly name: string;
  readonly productName: string;
  readonly productId: OpaqueId | false;
  readonly productType: string | false;
  readonly productUomId: OpaqueId | false;
  readonly discount: number;
  readonly priceUnit: number;
  readonly taxIds: readonly OpaqueId[];
  readonly collapsePrices: boolean;
  readonly collapseComposition: boolean;
  readonly extraTaxData: Readonly<Record<string, unknown>> | false | null;
  /** Linked down-payment lines in relation order, including missing accounts. */
  readonly downpaymentAccountIds: readonly (OpaqueId | false)[];
}

export interface SaleInvoiceLinesInput {
  readonly orders: readonly {
    readonly id: OpaqueId;
    /** Order sequence, unique IDs within the order, quantities already resolved. */
    readonly lines: readonly SaleInvoiceSourceLine[];
    readonly digits: number;
    readonly downpaymentSectionName: string;
  }[];
  readonly final?: boolean;
}

interface InvoiceLine {
  sequence: number;
  name: string;
  displayType: string;
  quantity: number;
  productUomId: OpaqueId | false;
  productId?: OpaqueId | false;
  discount?: number;
  priceUnit?: number;
  taxIds?: OpaqueId[];
  saleLineIds?: [OpaqueId];
  isDownpayment?: boolean;
  extraTaxData?: SaleInvoiceSourceLine['extraTaxData'];
  collapsePrices?: boolean;
  collapseComposition?: boolean;
  accountId?: OpaqueId | false;
}

export interface SaleInvoiceDraft {
  orderId: OpaqueId;
  lines: InvoiceLine[];
}

// Python uses scientific notation below 1e-4 and pads the exponent to two digits.
function comboQuantity(qty: number): string {
  if (Number.isInteger(qty)) return BigInt(qty).toString();
  if (Math.abs(qty) >= 0.0001) return String(qty);
  return qty.toExponential().replace(/e-(\d)$/, 'e-0$1');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function copyJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(copyJson);
  return isRecord(value) ? copyRecord(value) : value;
}

function copyRecord(data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, copyJson(value)]));
}

function reverseAmounts(data: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const amount = data[key];
    if (typeof amount === 'number' && amount !== 0) data[key] = -amount;
  }
}

// account_tax.py:1487–1510. The payload keeps its original JSON keys.
function reverseTaxData(data: SaleInvoiceSourceLine['extraTaxData']) {
  if (!data || !Object.keys(data).length) return null;
  const copy = copyRecord(data);
  reverseAmounts(copy, ['quantity', 'manual_total_excluded_currency', 'manual_total_excluded']);
  if (isRecord(copy.manual_tax_amounts)) {
    for (const amounts of Object.values(copy.manual_tax_amounts)) {
      if (!isRecord(amounts)) continue;
      reverseAmounts(amounts, [
        'base_amount',
        'tax_amount',
        'base_amount_currency',
        'tax_amount_currency',
      ]);
    }
  }
  return copy;
}

function prepareLine(line: SaleInvoiceSourceLine, sequence: number): InvoiceLine {
  const values: InvoiceLine = {
    sequence,
    displayType: line.displayType || 'product',
    name: line.name,
    productUomId: line.productUomId,
    quantity: line.isDownpayment ? -1 : line.qtyToInvoice,
    saleLineIds: [line.id],
    collapsePrices: line.collapsePrices,
    collapseComposition: line.collapseComposition,
  };
  if (line.isDownpayment) values.extraTaxData = reverseTaxData(line.extraTaxData);
  if (line.productType === 'combo') {
    values.displayType = 'line_section';
    values.name = `${line.productName} x ${comboQuantity(line.qtyToInvoice)}`;
    return values;
  }
  if (!line.isDownpayment) values.extraTaxData = line.extraTaxData;
  if (line.displayType) values.accountId = false;
  else if (line.isDownpayment && line.downpaymentAccountIds.length) {
    values.accountId = line.downpaymentAccountIds.find((id) => id !== false) ?? false;
  }
  return {
    ...values,
    productId: line.productId,
    discount: line.discount,
    priceUnit: line.priceUnit,
    taxIds: [...line.taxIds],
    isDownpayment: line.isDownpayment,
  };
}

/** Base sale._create_invoices through line preparation, before invoice grouping. */
export function prepareSaleInvoiceLines(input: SaleInvoiceLinesInput): SaleInvoiceDraft[] {
  const drafts: SaleInvoiceDraft[] = [];
  let sequence = 0;
  for (const { id, lines, digits, downpaymentSectionName } of input.orders) {
    const ids = selectSaleInvoiceableLineIds({ lines, digits, final: input.final ?? false });
    const byId = new Map(lines.map((line) => [line.id, line]));
    const selected = ids.map((lineId) => byId.get(lineId)!);
    if (selected.every((line) => line.displayType)) continue;
    const prepared: InvoiceLine[] = [];
    let hasHeading = false;
    for (const line of selected) {
      if (line.isDownpayment && !hasHeading) {
        prepared.push({
          sequence: sequence++,
          displayType: 'line_section',
          name: downpaymentSectionName,
          productId: false,
          productUomId: false,
          quantity: 0,
          discount: 0,
          priceUnit: 0,
          accountId: false,
        });
        hasHeading = true;
      }
      prepared.push(prepareLine(line, sequence++));
    }
    drafts.push({ orderId: id, lines: prepared });
  }
  return drafts;
}
