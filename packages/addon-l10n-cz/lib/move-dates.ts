// Pure port of the Czech account.move date decisions.
//
// Source: odoo-old/addons/l10n_cz/models/account_move.py:8-27 (Odoo 20 @
// 67611077d3ee), with the base fallbacks of
// odoo-old/addons/account/models/account_move.py:901-903, :1142-1151 and
// :1164-1170. `countryCode` is `move.country_code`, related to
// `company_id.account_fiscal_country_id.code` (account_move.py:338). The port
// returns values; the ORM compute/inverse wiring stays out of scope.

/** The `country_code` every decision reads. */
export interface CzCountryCode {
  readonly countryCode: string | null;
}

export interface CzTaxableSupplyInput extends CzCountryCode {
  readonly taxableSupplyDate: string | null;
  /** `fields.Date.context_today(move)` as ISO date text. */
  readonly today: string;
}

export interface CzAccountingDateInput extends CzCountryCode {
  readonly taxableSupplyDate: string | null;
  readonly invoiceDate: string | null;
  readonly date: string | null;
}

export interface CzInvoiceRateDateInput extends CzCountryCode {
  readonly taxableSupplyDate: string | null;
  readonly invoiceDate: string | null;
  readonly today: string;
}

export interface CzDefaultRateDateInput extends CzCountryCode {
  readonly taxableSupplyDate: string | null;
  readonly invoiceDate: string | null;
  readonly createDate: string | null;
}

const isCzech = (input: CzCountryCode): boolean => input.countryCode === 'CZ';

/**
 * `_compute_taxable_supply_date` (l10n_cz/models/account_move.py:8-12): on a
 * Czech move without a taxable supply date, set the context today. The base
 * compute (account/models/account_move.py:1142-1143) is a no-op, so this is
 * the only write. The l10n_cz test test_cz_bank_rec_no_taxable_supply_date only
 * checks that a bank statement move does not copy the statement line date.
 */
export function czTaxableSupplyDate(input: CzTaxableSupplyInput): string | null {
  if (isCzech(input) && !input.taxableSupplyDate) return input.today;
  return input.taxableSupplyDate;
}

/**
 * `_compute_show_taxable_supply_date` (l10n_cz/models/account_move.py:14-18):
 * the field is shown on Czech moves except journal entries. The base compute
 * sets it false (account/models/account_move.py:1145-1147).
 */
export function czShowTaxableSupplyDate(
  input: CzCountryCode & { readonly moveType: string },
): boolean {
  return isCzech(input) && input.moveType !== 'entry';
}

/**
 * `_get_accounting_date_source` (l10n_cz/models/account_move.py:20-21): the
 * taxable supply date wins on Czech moves; otherwise the base source is
 * `invoice_date or date` (account/models/account_move.py:901-903).
 */
export function czAccountingDateSource(input: CzAccountingDateInput): string | null {
  if (isCzech(input) && input.taxableSupplyDate) return input.taxableSupplyDate;
  return input.invoiceDate ?? input.date;
}

/**
 * `_get_invoice_currency_rate_date` (l10n_cz/models/account_move.py:23-24):
 * the taxable supply date wins on Czech moves; otherwise the base is
 * `invoice_date or context today` (account/models/account_move.py:1164-1166).
 */
export function czInvoiceCurrencyRateDate(input: CzInvoiceRateDateInput): string {
  if (isCzech(input) && input.taxableSupplyDate) return input.taxableSupplyDate;
  return input.invoiceDate ?? input.today;
}

/**
 * `_get_default_currency_rate_date` (l10n_cz/models/account_move.py:26-27):
 * the taxable supply date wins on Czech moves; otherwise the base is
 * `invoice_date or create_date.date()` (account/models/account_move.py:1168-1170).
 * Returns null only when no date is available at all.
 */
export function czDefaultCurrencyRateDate(input: CzDefaultRateDateInput): string | null {
  if (isCzech(input) && input.taxableSupplyDate) return input.taxableSupplyDate;
  return input.invoiceDate ?? input.createDate;
}
