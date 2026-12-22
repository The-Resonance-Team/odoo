/**
 * Pure port of the `l10n_be_pos` `pos.config.create` override.
 *
 * Source: odoo-old/addons/l10n_be_pos/models/pos_config.py:9-23 (Odoo 20).
 * The ORM calls (`browse`/`exists`/`search`/`create`) are replaced by plain
 * values: the caller passes the existing companies and the stored
 * `account.cash.rounding` rows, and gets back the values `super().create()`
 * would receive.
 */

/**
 * Exact `name` of the cash rounding record created by the Belgian chart
 * templates (l10n_be/models/template_be_comp.py:14,
 * l10n_be/models/template_be_asso.py:14).
 */
export const BE_CASH_ROUNDING_NAME = 'Round to 0.05';

/** `res.company.country_id.code` of Belgium (`base.be`). */
export const BE_COUNTRY_CODE = 'BE';

/** `res.company`, reduced to what the create override reads. */
export interface BeCompany {
  readonly id: number;
  /** `res.company.country_id.code`; null/undefined when no country is set. */
  readonly countryCode?: string | null;
}

/** `account.cash.rounding`, reduced to the fields the search reads. */
export interface BeCashRoundingRow {
  readonly id: number;
  readonly name: string;
  readonly companyId?: number | false | null;
  /** `sequence` field; defaults to 10 like the Odoo field. `_order` is 'sequence, id'. */
  readonly sequence?: number;
  /** `active` field; defaults to true. The search keeps active rows only. */
  readonly active?: boolean;
}

/** `pos.config` create values. */
export type PosConfigValues = Readonly<Record<string, unknown>>;

export interface BePosCreateContext {
  /** Every existing `res.company`; a company id missing here does not exist. */
  readonly companies: readonly BeCompany[];
  /** `account.cash.rounding` rows as stored; the ORM search semantics are applied here. */
  readonly cashRoundingRows: readonly BeCashRoundingRow[];
}

/** `sequence` default of `account.cash.rounding` (account/models/account_cash_rounding.py). */
const DEFAULT_SEQUENCE = 10;

/**
 * `company_id.exists() and company_id.country_id.code == 'BE'`
 * (pos_config.py:12-13): an existing company whose country code is exactly
 * `BE` (the `==` is case-sensitive).
 */
function isBelgianCompany(company: BeCompany | undefined): company is BeCompany {
  return company !== undefined && company.countryCode === BE_COUNTRY_CODE;
}

/** `sequence, id` order of `account.cash.rounding._order`. */
function compareRows(a: BeCashRoundingRow, b: BeCashRoundingRow): number {
  const bySequence = (a.sequence ?? DEFAULT_SEQUENCE) - (b.sequence ?? DEFAULT_SEQUENCE);
  return bySequence !== 0 ? bySequence : a.id - b.id;
}

/**
 * The result of `search([('company_id', '=', company_id.id),
 * ('name', '=', 'Round to 0.05')], limit=1)` (pos_config.py:14-17): the first
 * active row of that company with the exact name, in `sequence, id` order.
 * Record rules and the translated-field context are not modelled.
 */
function findBeCashRoundingMethod(
  companyId: number,
  rows: readonly BeCashRoundingRow[],
): BeCashRoundingRow | undefined {
  let first: BeCashRoundingRow | undefined;
  for (const row of rows) {
    if (row.active === false || row.companyId !== companyId) continue;
    if (row.name !== BE_CASH_ROUNDING_NAME) continue;
    if (first === undefined || compareRows(row, first) < 0) first = row;
  }
  return first;
}

/**
 * One iteration of the create loop (pos_config.py:11-21): when the company
 * exists and is Belgian and has the 'Round to 0.05' rounding method, the
 * three rounding fields are set (overwriting any value already present);
 * otherwise the values pass through unchanged. Odoo mutates `val` in place;
 * this returns a copy and leaves the input untouched.
 */
export function bePosConfigCreateValues(
  vals: PosConfigValues,
  context: BePosCreateContext,
): PosConfigValues {
  const companyId = vals['company_id'];
  const company =
    typeof companyId === 'number'
      ? context.companies.find((candidate) => candidate.id === companyId)
      : undefined;
  if (!isBelgianCompany(company)) return { ...vals };
  const roundingMethod = findBeCashRoundingMethod(company.id, context.cashRoundingRows);
  if (roundingMethod === undefined) return { ...vals };
  return {
    ...vals,
    cash_rounding: true,
    rounding_method: roundingMethod.id,
    only_round_cash_method: true,
  };
}

/**
 * The whole create loop (pos_config.py:10-23) without the `create` itself:
 * each entry is mapped independently, exactly like the `for val in vals_list`
 * pass before `super().create(vals_list)`.
 */
export function bePosConfigCreateValuesList(
  valsList: readonly PosConfigValues[],
  context: BePosCreateContext,
): PosConfigValues[] {
  return valsList.map((vals) => bePosConfigCreateValues(vals, context));
}
