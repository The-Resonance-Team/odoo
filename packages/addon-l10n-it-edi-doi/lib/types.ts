/**
 * Plain-data shapes shared by the Declaration of Intent port.
 *
 * Odoo 20 works on recordsets; the port takes the values the ORM reads from
 * them as plain inputs, like the other localization ports. Nothing here owns
 * storage, and dates are ISO `YYYY-MM-DD` strings.
 */

/** `state` selection value (declaration_of_intent.py:14-30). */
export type DoiState = 'draft' | 'active' | 'revoked' | 'terminated';

/** A reduced many2one: database id and display name. */
export interface DoiNamedRef {
  readonly id: number;
  readonly name: string;
}

/** A reduced `res.currency`: identity plus the rounding `compare_amounts` uses. */
export interface DoiCurrencyRef extends DoiNamedRef {
  readonly rounding: number;
}

/** A reduced `account.tax`. */
export interface DoiTaxRef {
  readonly id: number;
  readonly name: string;
}

/** One search-domain leaf: `[field, operator, value]`. */
export type DoiDomainItem = readonly [field: string, operator: string, value: unknown];

/** The stored values of one `l10n_it_edi_doi.declaration_of_intent`. */
export interface DoiDeclarationRecord {
  readonly id: number;
  readonly displayName: string;
  readonly state: DoiState;
  readonly company: DoiNamedRef;
  readonly partner: DoiNamedRef;
  readonly currency: DoiCurrencyRef;
  readonly issueDate: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly threshold: number;
  readonly invoiced: number;
  readonly notYetInvoiced: number;
}
