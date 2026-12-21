/**
 * Pure decisions of the l10n_pl account.move extension (models/account_move.py).
 *
 * Each function takes the base module's result as an input and applies only
 * the Polish override, exactly like the Odoo methods call super() first.
 * Base semantics: addons/account/models/account_move.py:901-903
 * (_get_accounting_date_source = invoice_date or date), :1145-1150
 * (show_taxable_supply_date false, placeholder empty) and :1164-1170
 * (currency-rate dates = invoice_date or today / create_date).
 */

export interface PlShowTaxableSupplyDateInput {
  /** move.country_code, the move's fiscal country code. */
  readonly countryCode: string | null;
  readonly moveType: string;
  readonly state: string;
  readonly taxableSupplyDate: string | null;
  /** The value the base _compute_show_taxable_supply_date computed. */
  readonly baseShowTaxableSupplyDate: boolean;
}

/**
 * account_move.py:21-25. The extension only ever turns the flag on: a Polish
 * non-entry move shows the field while it is draft or once a taxable supply
 * date is set; every other move keeps the base value.
 */
export function showTaxableSupplyDate(input: PlShowTaxableSupplyDateInput): boolean {
  if (
    input.countryCode === 'PL' &&
    input.moveType !== 'entry' &&
    (input.state === 'draft' || Boolean(input.taxableSupplyDate))
  ) {
    return true;
  }
  return input.baseShowTaxableSupplyDate;
}

/**
 * account_move.py:27-30. Polish moves label the field "Invoice Date"; other
 * moves keep the base placeholder.
 */
export function taxableSupplyDatePlaceholder(
  countryCode: string | null,
  basePlaceholder: string,
): string {
  return countryCode === 'PL' ? 'Invoice Date' : basePlaceholder;
}

/**
 * The shared shape of the three source overrides: Python's
 * `(country_code == 'PL' and taxable_supply_date) or super()` returns the
 * taxable supply date when it is set on a Polish move, and the base source
 * otherwise.
 */
export function preferTaxableSupplyDate(
  countryCode: string | null,
  taxableSupplyDate: string | null,
  baseSource: string | null,
): string | null {
  return countryCode === 'PL' && taxableSupplyDate ? taxableSupplyDate : baseSource;
}

/** account_move.py:32-33: _get_accounting_date_source. */
export function accountingDateSource(
  countryCode: string | null,
  taxableSupplyDate: string | null,
  baseSource: string | null,
): string | null {
  return preferTaxableSupplyDate(countryCode, taxableSupplyDate, baseSource);
}

/** account_move.py:35-36: _get_invoice_currency_rate_date. */
export function invoiceCurrencyRateDate(
  countryCode: string | null,
  taxableSupplyDate: string | null,
  baseSource: string | null,
): string | null {
  return preferTaxableSupplyDate(countryCode, taxableSupplyDate, baseSource);
}

/** account_move.py:38-39: _get_default_currency_rate_date. */
export function defaultCurrencyRateDate(
  countryCode: string | null,
  taxableSupplyDate: string | null,
  baseSource: string | null,
): string | null {
  return preferTaxableSupplyDate(countryCode, taxableSupplyDate, baseSource);
}
