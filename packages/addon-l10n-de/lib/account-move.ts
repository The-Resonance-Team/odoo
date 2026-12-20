/**
 * German account.move date rules.
 *
 * Ported from addons/l10n_de/models/account_move.py (Odoo 20). Dates are ISO
 * `YYYY-MM-DD` strings standing for Odoo Date values; `today` is the caller's
 * `fields.Date.context_today`. The base behavior each function extends is
 * addons/account/models/account_move.py.
 */

/** account_move.py:7397-7401 `get_sale_types`/`is_sale_document` without receipts. */
export function isSaleDocument(moveType: string): boolean {
  return moveType === 'out_invoice' || moveType === 'out_refund';
}

export interface DeMoveDates {
  /** `country_code`, related to `company_id.account_fiscal_country_id.code`. */
  readonly countryCode: string | null;
  readonly moveType: string;
  readonly state: string;
  readonly taxableSupplyDate: string | null;
  readonly deliveryDate: string | null;
  readonly invoiceDate: string | null;
  readonly date: string | null;
  /** `fields.Date.context_today(self)`. */
  readonly today: string;
}

/**
 * account_move.py:8-14 `_compute_show_delivery_date`: the base compute is
 * `delivery_date and is_sale_document()` (account_move.py:1138-1140); the
 * German override shows the field for every sale document.
 */
export function showDeliveryDate(move: DeMoveDates): boolean {
  if (move.countryCode === 'DE') return isSaleDocument(move.moveType);
  return move.deliveryDate !== null && isSaleDocument(move.moveType);
}

/**
 * account_move.py:16-22 `_compute_show_taxable_supply_date`: the base compute
 * is false (account_move.py:1145-1147); for Germany it is true on a non-entry
 * move that is draft or already has a taxable supply date.
 */
export function showTaxableSupplyDate(move: DeMoveDates): boolean {
  if (
    move.countryCode === 'DE' &&
    move.moveType !== 'entry' &&
    (move.state === 'draft' || move.taxableSupplyDate !== null)
  ) {
    return true;
  }
  return false;
}

/**
 * account_move.py:24-28 `_post`: a German sale document without a delivery
 * date gets the invoice date, else today. Returns the date to set, or null.
 */
export function deliveryDateOnPost(move: DeMoveDates): string | null {
  if (move.countryCode !== 'DE' || !isSaleDocument(move.moveType) || move.deliveryDate) {
    return null;
  }
  return move.invoiceDate ?? move.today;
}

/**
 * account_move.py:30-31 `_get_accounting_date_source`: the taxable supply
 * date wins for Germany; otherwise the base is `invoice_date or date`
 * (account_move.py:901-903).
 */
export function accountingDateSource(move: DeMoveDates): string | null {
  if (move.countryCode === 'DE' && move.taxableSupplyDate) return move.taxableSupplyDate;
  return move.invoiceDate ?? move.date;
}

/**
 * account_move.py:33-34 `_get_invoice_currency_rate_date`: the taxable supply
 * date wins for Germany; otherwise the base is `invoice_date or today`
 * (account_move.py:1164-1166).
 */
export function invoiceCurrencyRateDate(move: DeMoveDates): string | null {
  if (move.countryCode === 'DE' && move.taxableSupplyDate) return move.taxableSupplyDate;
  return move.invoiceDate ?? move.today;
}
