// Sale-order to invoice origin-document mapping for Italian e-invoicing.
//
// Source: odoo-old/addons/l10n_it_edi_sale/models/sale_order.py
//   field definitions :7-29
//   _prepare_invoice :39-66
//
// The columns live in the SaleOrderL10nItEdiSale sidecar
// (packages/pkg-db/prisma/models/l10n_it_edi_sale/sidecars.prisma); this module
// only decides the values Odoo merges into the invoice creation dict.

/** The `l10n_it_origin_document_type` selection (sale_order.py:7-11). */
export const ORIGIN_DOCUMENT_TYPES = [
  { value: 'purchase_order', label: 'Purchase Order' },
  { value: 'contract', label: 'Contract' },
  { value: 'agreement', label: 'Agreement' },
] as const;

export type OriginDocumentType = (typeof ORIGIN_DOCUMENT_TYPES)[number]['value'];

/**
 * The `sale.order` values `_prepare_invoice` reads (sale_order.py:39-66).
 * Dates stay opaque values: Odoo's datetime-to-date truncation happens when
 * the ORM writes the Date column, outside this addon.
 */
export interface ItSaleOrderOriginInput {
  /** `name`, the sale order number. */
  readonly name?: string | null;
  /** `date_order`, a Datetime. */
  readonly dateOrder?: string | Date | null;
  /** `l10n_it_origin_document_type`. */
  readonly originDocumentType?: OriginDocumentType | null;
  /** `l10n_it_origin_document_name`. */
  readonly originDocumentName?: string | null;
  /** `l10n_it_origin_document_date`. */
  readonly originDocumentDate?: string | Date | null;
  /** `l10n_it_cig`, the tender unique identifier. */
  readonly cig?: string | null;
  /** `l10n_it_cup`, the public investment unique identifier. */
  readonly cup?: string | null;
}

/** The invoice keys `_prepare_invoice` may add, under their Odoo field names. */
export interface ItInvoiceOriginValues {
  l10n_it_origin_document_type?: string | null;
  l10n_it_origin_document_name?: string | null;
  l10n_it_origin_document_date?: string | Date | null;
  l10n_it_cig?: string | null;
  l10n_it_cup?: string | null;
}

/**
 * `_prepare_invoice` (sale_order.py:39-66): the Italian values to merge into
 * the invoice values.
 *
 * - At least one origin-document field is filled: copy all five sale-order
 *   values, empty ones included, so a user-entered document name is never
 *   paired with the sale-order date.
 * - Otherwise, when CIG and/or CUP is filled: type `purchase_order`, and the
 *   sale order's number and date as document name and date.
 * - Neither: add nothing and keep the invoice defaults.
 */
export function prepareInvoiceOriginValues(order: ItSaleOrderOriginInput): ItInvoiceOriginValues {
  const hasOriginDocumentFieldsFilled = Boolean(
    order.originDocumentType || order.originDocumentName || order.originDocumentDate,
  );
  const hasCupOrCigFieldsFilled = Boolean(order.cig || order.cup);
  if (hasOriginDocumentFieldsFilled) {
    return {
      l10n_it_origin_document_type: order.originDocumentType ?? null,
      l10n_it_origin_document_name: order.originDocumentName ?? null,
      l10n_it_origin_document_date: order.originDocumentDate ?? null,
      l10n_it_cig: order.cig ?? null,
      l10n_it_cup: order.cup ?? null,
    };
  }
  if (hasCupOrCigFieldsFilled) {
    return {
      l10n_it_origin_document_type: 'purchase_order',
      l10n_it_origin_document_name: order.name ?? null,
      l10n_it_origin_document_date: order.dateOrder ?? null,
      l10n_it_cig: order.cig ?? null,
      l10n_it_cup: order.cup ?? null,
    };
  }
  return {};
}

/**
 * The base invoice values with the Italian keys replaced by the mapping: the
 * keys a branch writes are optional because the third branch writes none.
 */
export type ItPreparedInvoiceValues<T extends object> = Omit<T, keyof ItInvoiceOriginValues> &
  ItInvoiceOriginValues;

/**
 * The mapping applied to the dict `super()._prepare_invoice()` already built:
 * Odoo's `res.update(...)` overwrites the base keys when a branch applies and
 * leaves the dict untouched otherwise. Returns a new object, not a mutation.
 */
export function prepareInvoiceValues<T extends object>(
  base: T,
  order: ItSaleOrderOriginInput,
): ItPreparedInvoiceValues<T> {
  return { ...base, ...prepareInvoiceOriginValues(order) };
}
