/**
 * Pure port of the Odoo 20 l10n_mk account.move extensions.
 *
 * Source: odoo-old/addons/l10n_mk/models/account_move.py:8-27, with the base
 * behavior it extends in odoo-old/addons/account/models/account_move.py:
 * _get_accounting_date_source (:901-903), _compute_show_taxable_supply_date
 * (:1145-1147), _compute_taxable_supply_date_placeholder (:1149-1151),
 * _get_invoice_currency_rate_date (:1164-1166) and
 * _get_default_currency_rate_date (:1168-1170).
 *
 * country_code is company_id.account_fiscal_country_id.code
 * (account_move.py:338), not the partner country. Dates are ISO YYYY-MM-DD
 * strings; null stands for Python False/None. ORM writes and the field
 * assignment are returned as values instead.
 */

export interface MkTaxableSupplyDisplayInput {
  /** company_id.account_fiscal_country_id.code. */
  readonly countryCode: string | null;
  readonly moveType: string;
  /** account.move.state: draft, posted or cancel. */
  readonly state: string;
  readonly taxableSupplyDate: string | null;
}

/**
 * _compute_show_taxable_supply_date (l10n_mk account_move.py:11): the base
 * compute sets False on every move, then MK sets True when the company fiscal
 * country is MK, the move is not an entry, and it is either draft or carries a
 * taxable supply date. The lambda filters the recordset, so the result is per
 * move.
 */
export function mkShowTaxableSupplyDate(input: MkTaxableSupplyDisplayInput): boolean {
  return (
    input.countryCode === 'MK' &&
    input.moveType !== 'entry' &&
    (input.state === 'draft' || Boolean(input.taxableSupplyDate))
  );
}

/**
 * _compute_taxable_supply_date_placeholder (l10n_mk account_move.py:15-18):
 * the base placeholder is '', and MK replaces it with the translated
 * "Invoice Date". Translation is not ported; the English source string is
 * returned.
 */
export function mkTaxableSupplyDatePlaceholder(countryCode: string | null): string {
  return countryCode === 'MK' ? 'Invoice Date' : '';
}

export interface MkAccountingDateSourceInput {
  readonly countryCode: string | null;
  readonly taxableSupplyDate: string | null;
  readonly invoiceDate: string | null;
  /** account.move.date. */
  readonly date: string | null;
}

/**
 * _get_accounting_date_source (l10n_mk account_move.py:21): the MK taxable
 * supply date wins when the fiscal country is MK and it is set; otherwise the
 * base invoice_date or date (:901-903). Feeds _compute_date (:906-921) and
 * posting (:6368).
 */
export function mkAccountingDateSource(input: MkAccountingDateSourceInput): string | null {
  if (input.countryCode === 'MK' && input.taxableSupplyDate) {
    return input.taxableSupplyDate;
  }
  return input.invoiceDate || input.date;
}

export interface MkCurrencyRateDateInput {
  readonly countryCode: string | null;
  readonly taxableSupplyDate: string | null;
  readonly invoiceDate: string | null;
  /** fields.Date.context_today(self). */
  readonly today: string;
  /** account.move.create_date, an ISO date or datetime; .date() is applied. */
  readonly createDate: string;
}

/**
 * _get_invoice_currency_rate_date (l10n_mk account_move.py:24): the MK
 * taxable supply date wins, otherwise invoice_date or today (:1164-1166).
 */
export function mkInvoiceCurrencyRateDate(input: MkCurrencyRateDateInput): string {
  if (input.countryCode === 'MK' && input.taxableSupplyDate) {
    return input.taxableSupplyDate;
  }
  return input.invoiceDate || input.today;
}

/**
 * _get_default_currency_rate_date (l10n_mk account_move.py:27): the MK
 * taxable supply date wins, otherwise invoice_date or create_date.date()
 * (:1168-1170).
 */
export function mkDefaultCurrencyRateDate(input: MkCurrencyRateDateInput): string {
  if (input.countryCode === 'MK' && input.taxableSupplyDate) {
    return input.taxableSupplyDate;
  }
  return input.invoiceDate || input.createDate.slice(0, 10);
}
