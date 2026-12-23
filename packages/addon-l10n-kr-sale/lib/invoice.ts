import { KR_SALE_ISSUANCE_FIELD } from './issuance';

/**
 * Invoice mapping of the Korean sales localization.
 *
 * Odoo source: odoo-old/addons/l10n_kr_sale/models/sale_order.py:29-39
 * (_get_invoice_grouping_keys and _prepare_invoice extensions). The super()
 * bodies (odoo-old/addons/sale/models/sale_order.py:1938-1948 and
 * 1840-1893) stay in addon-sale: the caller passes their plain values.
 */

/**
 * _get_invoice_grouping_keys (sale_order.py:29-32): the super keys plus the
 * proof of issuance, because orders under different proofs are reported in
 * different VAT boxes and must not be merged into one invoice. Appended
 * exactly like Odoo, without deduplication.
 */
export function krSaleInvoiceGroupingKeys(baseKeys: readonly string[]): readonly string[] {
  return [...baseKeys, KR_SALE_ISSUANCE_FIELD];
}

export interface KrSalePrepareInvoiceInput {
  /** company_id.account_fiscal_country_id.code (sale_order.py:37). */
  readonly fiscalCountryCode: string | null | undefined;
  /** sale.order.l10n_kr_issuance_type; Odoo False when unset. */
  readonly issuanceType: string | null | undefined;
  /** The values super()._prepare_invoice() returned (sale_order.py:36). */
  readonly values: Readonly<Record<string, unknown>>;
}

/**
 * _prepare_invoice (sale_order.py:34-39): for a KR company the order's proof
 * of issuance is copied onto the invoice values (Odoo False becomes null);
 * any other company keeps the super values. Returns a new object and never
 * mutates the input.
 */
export function krSalePrepareInvoiceValues(
  input: KrSalePrepareInvoiceInput,
): Record<string, unknown> {
  if (input.fiscalCountryCode !== 'KR') return { ...input.values };
  return { ...input.values, [KR_SALE_ISSUANCE_FIELD]: input.issuanceType ?? null };
}
