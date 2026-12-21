// Pure port of l10n_br/models/account_fiscal_position.py.
//
// Source: odoo-old/addons/l10n_br/models/account_fiscal_position.py (Odoo 20
// @ 67611077d3ee). Recordsets, the company context and the database search
// stay in the caller: the caller passes states/countries as plain values,
// resolves the per-company manual position and performs the search.

/** Brazilian states in the South/Southeast region (account_fiscal_position.py:5). */
export const SOUTH_SOUTHEAST: ReadonlySet<string> = new Set([
  'PR',
  'RS',
  'SC',
  'SP',
  'ES',
  'MG',
  'RJ',
]);

/** The other states: North, Northeast and Midwest (account_fiscal_position.py:6-10). */
export const NORTH_NORTHEAST_MIDWEST: ReadonlySet<string> = new Set([
  'AC',
  'AP',
  'AM',
  'PA',
  'RO',
  'RR',
  'TO',
  'AL',
  'BA',
  'CE',
  'MA',
  'PB',
  'PE',
  'PI',
  'RN',
  'SE',
  'DF',
  'GO',
  'MT',
  'MS',
]);

/** The `l10n_br_fp_type` selection (account_fiscal_position.py:16-23). */
export type BrFiscalPositionType = 'internal' | 'ss_nnm' | 'interstate';

export interface BrState {
  readonly id: number;
  readonly code: string | null;
}

export interface BrCountry {
  readonly code: string | null;
}

/**
 * A partner as the decision sees it; the manual position is already resolved
 * per company (Odoo's `with_company(company).property_account_position_id`).
 */
export interface BrFiscalPositionParty<T = unknown> {
  readonly country: BrCountry;
  readonly state: BrState | null;
  readonly manualFiscalPosition: T | null;
}

export interface BrFiscalPositionCompany {
  readonly id: number;
  readonly country: BrCountry;
  readonly state: BrState | null;
}

/**
 * Which branch `_get_fiscal_position` takes (account_fiscal_position.py:24-43):
 * `super` for a non-Brazilian company or delivery, `manual` when a partner
 * already carries a position, otherwise one of the three `l10n_br_fp_type`
 * values.
 */
export type BrFiscalPositionBranch = 'super' | 'manual' | BrFiscalPositionType;

/** Odoo compares states as recordsets: two empty states are equal. */
function sameState(left: BrState | null, right: BrState | null): boolean {
  if (left === null || right === null) {
    return left === right;
  }
  return left.id === right.id;
}

/**
 * The branch decision of `_get_fiscal_position`
 * (account_fiscal_position.py:24-43). `delivery` defaults to `partner`.
 *
 * Manual priority is delivery then partner, matching the `or` chain after
 * `with_company(company)` resolution.
 */
export function brFiscalPositionBranch(
  company: BrFiscalPositionCompany,
  partner: BrFiscalPositionParty<unknown>,
  delivery: BrFiscalPositionParty<unknown> = partner,
): BrFiscalPositionBranch {
  if (company.country.code !== 'BR' || delivery.country.code !== 'BR') {
    return 'super';
  }
  if (delivery.manualFiscalPosition !== null || partner.manualFiscalPosition !== null) {
    return 'manual';
  }
  if (sameState(company.state, delivery.state)) {
    return 'internal';
  }
  if (
    company.state?.code &&
    SOUTH_SOUTHEAST.has(company.state.code) &&
    delivery.state?.code &&
    NORTH_NORTHEAST_MIDWEST.has(delivery.state.code)
  ) {
    return 'ss_nnm';
  }
  return 'interstate';
}

/**
 * The search domain used for a `l10n_br_fp_type`
 * (account_fiscal_position.py:35-43), as an array of `[field, operator, value]`
 * terms, with `limit` 1.
 */
export function fiscalPositionDomain(
  type: BrFiscalPositionType,
  companyId: number,
): { domain: (readonly [string, string, string | number])[]; limit: number } {
  return {
    domain: [
      ['l10n_br_fp_type', '=', type],
      ['company_id', '=', companyId],
    ],
    limit: 1,
  };
}

export interface BrFiscalPositionInput<T> {
  readonly company: BrFiscalPositionCompany;
  readonly partner: BrFiscalPositionParty<T>;
  readonly delivery?: BrFiscalPositionParty<T>;
  /** `search(domain, limit=1)` on account.fiscal.position for the current company. */
  readonly search: (
    domain: (readonly [string, string, string | number])[],
    limit: number,
  ) => T | null;
  /** The `super()._get_fiscal_position(partner, delivery=delivery)` fallback. */
  readonly base?: (
    partner: BrFiscalPositionParty<T>,
    delivery: BrFiscalPositionParty<T>,
  ) => T | null;
}

/**
 * `_get_fiscal_position` (account_fiscal_position.py:24-43): the manual
 * position first, then the state-dependent search; non-Brazilian records go
 * to the base implementation.
 */
export function getBrFiscalPosition<T>(input: BrFiscalPositionInput<T>): T | null {
  const delivery = input.delivery ?? input.partner;
  const branch = brFiscalPositionBranch(input.company, input.partner, delivery);
  if (branch === 'super') {
    return input.base ? input.base(input.partner, delivery) : null;
  }
  if (branch === 'manual') {
    return delivery.manualFiscalPosition ?? input.partner.manualFiscalPosition;
  }
  const { domain, limit } = fiscalPositionDomain(branch, input.company.id);
  return input.search(domain, limit);
}
