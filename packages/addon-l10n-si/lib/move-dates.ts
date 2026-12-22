// Pure port of the l10n_si account.move date decisions.
//
// Source: odoo-old/addons/l10n_si/models/account_move.py:11-30 (Odoo 20 @
// 67611077d3ee). Each function returns the value Odoo would assign, with the
// base method's fallback inlined because there is no recordset to call
// super() on. Dates are ISO `YYYY-MM-DD` strings; null stands for Odoo's
// False. The country code is res.partner/res.company country_id.code.

/** The country code l10n_si reacts to. */
export const SI_COUNTRY_CODE = 'SI';

/** The placeholder text of _compute_taxable_supply_date_placeholder (English source). */
export const SI_TAXABLE_SUPPLY_DATE_PLACEHOLDER = 'Invoice Date';

export interface SiTaxableSupplyVisibilityInput {
  readonly countryCode: string | null | undefined;
  readonly moveType: string;
  readonly state: string;
  readonly taxableSupplyDate: string | null | undefined;
}

/**
 * _compute_show_taxable_supply_date (account_move.py:11-15): the base compute
 * starts every move at false; l10n_si sets true for non-entry SI moves that are
 * draft or already carry a taxable supply date.
 */
export function showTaxableSupplyDate(input: SiTaxableSupplyVisibilityInput): boolean {
  return (
    input.countryCode === SI_COUNTRY_CODE &&
    input.moveType !== 'entry' &&
    (input.state === 'draft' || Boolean(input.taxableSupplyDate))
  );
}

/**
 * _compute_taxable_supply_date_placeholder (account_move.py:17-21): the base
 * compute starts every move at ''; SI moves get "Invoice Date".
 */
export function taxableSupplyDatePlaceholder(countryCode: string | null | undefined): string {
  return countryCode === SI_COUNTRY_CODE ? SI_TAXABLE_SUPPLY_DATE_PLACEHOLDER : '';
}

export interface SiAccountingDateSourceInput {
  readonly countryCode: string | null | undefined;
  readonly taxableSupplyDate: string | null | undefined;
  readonly invoiceDate: string | null | undefined;
  readonly date: string | null | undefined;
}

/**
 * _get_accounting_date_source (account_move.py:23-24) over the base
 * account_move.py:901-903: the taxable supply date for SI moves, else
 * invoice_date or date.
 */
export function accountingDateSource(input: SiAccountingDateSourceInput): string | null {
  if (input.countryCode === SI_COUNTRY_CODE && input.taxableSupplyDate) {
    return input.taxableSupplyDate;
  }
  return input.invoiceDate || input.date || null;
}

export interface SiCurrencyRateDateInput {
  readonly countryCode: string | null | undefined;
  readonly taxableSupplyDate: string | null | undefined;
  readonly invoiceDate: string | null | undefined;
  /** fields.Date.context_today(self). */
  readonly today: string;
}

/**
 * _get_invoice_currency_rate_date (account_move.py:26-27) over
 * account_move.py:1164-1166: the taxable supply date for SI moves, else
 * invoice_date or today.
 */
export function invoiceCurrencyRateDate(input: SiCurrencyRateDateInput): string {
  if (input.countryCode === SI_COUNTRY_CODE && input.taxableSupplyDate) {
    return input.taxableSupplyDate;
  }
  return input.invoiceDate || input.today;
}

export interface SiDefaultCurrencyRateDateInput {
  readonly countryCode: string | null | undefined;
  readonly taxableSupplyDate: string | null | undefined;
  readonly invoiceDate: string | null | undefined;
  /** create_date.date(): the calendar day of the record creation timestamp. */
  readonly createDate: string | null | undefined;
}

/**
 * _get_default_currency_rate_date (account_move.py:29-30) over
 * account_move.py:1168-1170: the taxable supply date for SI moves, else
 * invoice_date or create_date.date().
 */
export function defaultCurrencyRateDate(input: SiDefaultCurrencyRateDateInput): string | null {
  if (input.countryCode === SI_COUNTRY_CODE && input.taxableSupplyDate) {
    return input.taxableSupplyDate;
  }
  return input.invoiceDate || input.createDate || null;
}
