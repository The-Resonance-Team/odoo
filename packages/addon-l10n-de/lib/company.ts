/**
 * German company rules: fiscal-country switch guard, forced audit trail and
 * Steuernummer normalization.
 *
 * Ported from addons/l10n_de/models/res_company.py (Odoo 20). Recordset loops
 * and the ORM constraint/write triggers stay with the caller; these functions
 * decide one company at a time from plain values.
 */
import { DeStnrError, isDeStnrValid, toDeCountryNumber } from './stnr';

/**
 * res_company.py:20-30 `write`: changing `account_fiscal_country_id` away
 * from DE is refused when a German company already has account moves. The
 * move search is `[('company_id', 'in', german_companies.ids)], limit=1`.
 */
export interface FiscalCountryChange {
  /** Company id -> current `account_fiscal_country_id.code` (null when unset). */
  readonly fiscalCountryCodeByCompany: Readonly<Record<number, string | null>>;
  /** `account_fiscal_country_id` from the write values. */
  readonly nextFiscalCountryCode: string;
  /** Companies for which the move search found at least one account.move. */
  readonly companiesWithMoves: ReadonlySet<number>;
}

export type FiscalCountryChangeError = 'cannot_change_fiscal_country';

/** True when the write may proceed; false reproduces the ValidationError. */
export function canChangeFiscalCountry(change: FiscalCountryChange): boolean {
  if (change.nextFiscalCountryCode === 'DE') return true;
  const germanCompanies = Object.entries(change.fiscalCountryCodeByCompany)
    .filter(([, code]) => code === 'DE')
    .map(([id]) => Number(id));
  if (germanCompanies.length === 0) return true;
  return !germanCompanies.some((id) => change.companiesWithMoves.has(id));
}

/**
 * res_company.py:32-36 `_compute_force_restrictive_audit_trail`: the
 * localization forces the flag for German companies; account's base compute
 * starts every company at false (account/models/company.py:432-434).
 */
export function forceRestrictiveAuditTrail(countryCode: string | null): boolean {
  return countryCode === 'DE';
}

/**
 * account/models/company.py:410-413 `_check_audit_trail_restriction`: a
 * company may not disable the audit trail while the localization forces it.
 * Returns the Odoo error text, or null when the value is allowed.
 */
export function restrictiveAuditTrailError(input: {
  readonly restrictiveAuditTrail: boolean;
  readonly forceRestrictiveAuditTrail: boolean;
}): string | null {
  if (!input.restrictiveAuditTrail && input.forceRestrictiveAuditTrail) {
    return "Can't disable restricted audit trail: forced by localization.";
  }
  return null;
}

export type DeStnrNationalError = 'not_compatible_with_state' | 'not_valid';

export interface DeStnrNationalResult {
  /** The national number, or the raw value when only the format check failed. */
  readonly national: string | null;
  readonly error: DeStnrNationalError | null;
}

/**
 * res_company.py:42-58 `get_l10n_de_stnr_national`: a German company's
 * Steuernummer is converted to the country-wide form; a non-German company
 * keeps it verbatim. `InvalidComponent` maps to "not compatible with your
 * state"; `InvalidFormat` falls back to the raw value when `is_valid`
 * accepts it, else "not valid". Any other stdnum error (notably
 * `InvalidLength`) is not caught by Odoo and propagates here as a
 * DeStnrError.
 */
export function getL10nDeStnrNational(input: {
  readonly stnr: string | null;
  readonly countryCode: string | null;
  readonly stateName: string | null;
}): DeStnrNationalResult {
  const stnr = input.stnr;
  if (!stnr) return { national: null, error: null };
  if (input.countryCode !== 'DE') return { national: stnr, error: null };
  const region = input.stateName ?? undefined;
  try {
    return { national: toDeCountryNumber(stnr, region), error: null };
  } catch (error) {
    if (!(error instanceof DeStnrError)) throw error;
    if (error.code === 'invalid_component') {
      return { national: null, error: 'not_compatible_with_state' };
    }
    if (error.code === 'invalid_format') {
      return isDeStnrValid(stnr, region)
        ? { national: stnr, error: null }
        : { national: null, error: 'not_valid' };
    }
    throw error;
  }
}
