// Hungary delivery-date decisions on account.move.
//
// Source: l10n_hu/models/account_move.py:9-21. `country_code` is the related
// field company_id.account_fiscal_country_id.code
// (addons/account/models/account_move.py:338), so the caller passes the
// company's fiscal country code. `is_sale_document()` without receipts is
// out_invoice/out_refund (addons/account/models/account_move.py:7400-7401,
// get_sale_types).

/** `account.move.get_sale_types(include_receipts=False)`. */
const SALE_DOCUMENT_TYPES: readonly string[] = ['out_invoice', 'out_refund'];

/** `account.move.is_sale_document(include_receipts=False)` for a move type. */
export function isSaleDocument(moveType: string): boolean {
  return SALE_DOCUMENT_TYPES.includes(moveType);
}

export interface HuDeliveryDateInput {
  /** The company fiscal country code (account.move.country_code). */
  readonly countryCode: string | null;
  readonly moveType: string;
  /** The delivery date before the compute, if any. */
  readonly deliveryDate: string | null;
}

/**
 * `_compute_show_delivery_date` (l10n_hu/models/account_move.py:9-15,
 * extending addons/account/models/account_move.py:1138-1140): the base value
 * is delivery_date and is_sale_document; for HU it is is_sale_document alone.
 */
export function showDeliveryDate(input: HuDeliveryDateInput): boolean {
  const base = Boolean(input.deliveryDate) && isSaleDocument(input.moveType);
  if (input.countryCode === 'HU') return isSaleDocument(input.moveType);
  return base;
}

export interface HuPostDeliveryDateInput extends HuDeliveryDateInput {
  /** `invoice_date`; Odoo assigns it as-is, so an empty value stays empty. */
  readonly invoiceDate: string | null;
}

/**
 * The delivery date after `_post` (l10n_hu/models/account_move.py:17-21):
 * for a HU sale document without one, the invoice date is set; otherwise the
 * value coming out of the base post is kept.
 */
export function deliveryDateOnPost(input: HuPostDeliveryDateInput): string | null {
  if (input.countryCode === 'HU' && isSaleDocument(input.moveType) && !input.deliveryDate) {
    return input.invoiceDate || null;
  }
  return input.deliveryDate;
}
