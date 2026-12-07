/** Prisma selects and their row shapes for the sale flow read service. */

export interface DecimalLike {
  toString(): string;
}

export const ORDER_SELECT = {
  id: true,
  name: true,
  state: true,
  partnerId: true,
  companyId: true,
  dateOrder: true,
  currencyId: true,
  deliveryStatus: true,
  invoiceStatus: true,
  invoicingClosed: true,
  amountUntaxed: true,
  amountTax: true,
  amountTotal: true,
  saleOrderLines: {
    select: {
      id: true,
      productId: true,
      name: true,
      productUomQty: true,
      qtyDelivered: true,
      qtyInvoiced: true,
      qtyToInvoice: true,
      invoiceStatus: true,
      displayType: true,
      isDownpayment: true,
    },
    orderBy: { id: 'asc' },
  },
} as const;

export interface OrderLineRow {
  readonly id: bigint;
  readonly productId: bigint | null;
  readonly name: string | null;
  readonly productUomQty: DecimalLike;
  readonly qtyDelivered: DecimalLike | null;
  readonly qtyInvoiced: DecimalLike | null;
  readonly qtyToInvoice: DecimalLike | null;
  readonly invoiceStatus: string | null;
  readonly displayType: string | null;
  readonly isDownpayment: boolean | null;
}

export interface OrderRow {
  readonly id: bigint;
  readonly name: string;
  readonly state: string | null;
  readonly partnerId: bigint;
  readonly companyId: bigint;
  readonly dateOrder: Date;
  readonly currencyId: bigint | null;
  readonly deliveryStatus: string | null;
  readonly invoiceStatus: string | null;
  readonly invoicingClosed: boolean | null;
  readonly amountUntaxed: DecimalLike | null;
  readonly amountTax: DecimalLike | null;
  readonly amountTotal: DecimalLike | null;
  readonly saleOrderLines: readonly OrderLineRow[];
}

export const PICKING_SELECT = {
  id: true,
  name: true,
  origin: true,
  state: true,
  moveType: true,
  scheduledDate: true,
  dateDone: true,
  location: { select: { usage: true } },
  moves: {
    select: {
      id: true,
      productId: true,
      state: true,
      productUomQty: true,
      quantity: true,
      procureMethod: true,
      isScrap: true,
      stockMoveSaleStock: { select: { saleLineId: true } },
    },
    orderBy: { id: 'asc' },
  },
} as const;

export interface MoveRow {
  readonly id: bigint;
  readonly productId: bigint;
  readonly state: string | null;
  readonly productUomQty: DecimalLike;
  readonly quantity: DecimalLike | null;
  readonly procureMethod: string;
  readonly isScrap: boolean | null;
  readonly stockMoveSaleStock: { readonly saleLineId: bigint | null } | null;
}

export interface PickingRow {
  readonly id: bigint;
  readonly name: string | null;
  readonly origin: string | null;
  readonly state: string | null;
  readonly moveType: string;
  readonly scheduledDate: Date | null;
  readonly dateDone: Date | null;
  readonly location: { readonly usage: string };
  readonly moves: readonly MoveRow[];
}

export const INVOICE_SELECT = {
  id: true,
  name: true,
  moveType: true,
  state: true,
  paymentState: true,
  invoiceDate: true,
  accountMoveLines: {
    select: {
      balance: true,
      amountCurrency: true,
      debit: true,
      displayType: true,
      taxRepartitionLineId: true,
    },
    orderBy: { id: 'asc' },
  },
} as const;

export interface InvoiceLineRow {
  readonly balance: DecimalLike | null;
  readonly amountCurrency: DecimalLike | null;
  readonly debit: DecimalLike | null;
  readonly displayType: string;
  readonly taxRepartitionLineId: bigint | null;
}

export interface InvoiceRow {
  readonly id: bigint;
  readonly name: string | null;
  readonly moveType: string;
  readonly state: string;
  readonly paymentState: string | null;
  readonly invoiceDate: Date | null;
  readonly accountMoveLines: readonly InvoiceLineRow[];
}
