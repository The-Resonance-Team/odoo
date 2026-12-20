/**
 * `res.company` l10n_fr decisions: accounting unalterability and the closing
 * securisation sequence.
 *
 * Ported from addons/l10n_fr/models/res_company.py:28-72. The ORM side effects
 * (creating `ir.sequence` rows and writing the id back) stay with the ledger;
 * these functions return the same decision and values as data.
 */
import { isFranceCountryCode } from './countries';

/** The only sequence field the addon secures (l10n_fr/models/res_company.py:39, :48). */
export const CLOSING_SEQUENCE_FIELD = 'l10n_fr_closing_sequence_id';

/** The company inputs `_is_accounting_unalterable` reads. */
export interface FrCompanyAccountingState {
  /** `company.has_vat`, itself computed from the VAT. */
  readonly hasVat: boolean;
  /** `company.country_id.code`; null when no country is set. */
  readonly countryCode: string | null | undefined;
}

/**
 * `_is_accounting_unalterable` (l10n_fr/models/res_company.py:28-31).
 *
 * Odoo returns `False` for no VAT and no country, otherwise the country
 * recordset (truthy) or an empty recordset (falsy). The boolean value is the
 * same as this function's.
 */
export function isAccountingUnalterable(state: FrCompanyAccountingState): boolean {
  if (!state.hasVat && !state.countryCode) return false;
  return state.countryCode != null && isFranceCountryCode(state.countryCode);
}

/** The `ir.sequence` values `_create_secure_sequence` builds. */
export interface FrSecureSequenceValues {
  readonly name: string;
  readonly code: string;
  readonly implementation: 'no_gap';
  readonly prefix: '';
  readonly suffix: '';
  readonly padding: 0;
  readonly companyId: number;
}

export interface FrSecureSequenceInput {
  readonly companyId: number;
  readonly companyName: string;
  readonly sequenceField: string;
}

/**
 * The `vals` dict of `_create_secure_sequence`
 * (l10n_fr/models/res_company.py:61-68). The `_()` call is not ported: the
 * English source string is kept.
 */
export function secureSequenceValues(input: FrSecureSequenceInput): FrSecureSequenceValues {
  return {
    name: `Securisation of ${input.sequenceField} - ${input.companyName}`,
    code: `FRSECURE${input.companyId}-${input.sequenceField}`,
    implementation: 'no_gap',
    prefix: '',
    suffix: '',
    padding: 0,
    companyId: input.companyId,
  };
}

export interface FrClosingSequencePlanInput extends FrCompanyAccountingState {
  readonly companyId: number;
  readonly companyName: string;
  /** The current `l10n_fr_closing_sequence_id`, falsy when unset. */
  readonly closingSequenceId: number | null | undefined;
}

/**
 * The decision inside `_create_secure_sequence` (l10n_fr/models/res_company.py:57-70):
 * a French/DOM company with a VAT or country only gets a sequence when the
 * closing-sequence field is empty. `create` and `write` both call it only when
 * `_is_accounting_unalterable` is true (:33-50), so that guard is part of the plan.
 */
export function closingSequencePlan(
  input: FrClosingSequencePlanInput,
): FrSecureSequenceValues | null {
  if (!isAccountingUnalterable(input)) return null;
  if (input.closingSequenceId) return null;
  return secureSequenceValues({
    companyId: input.companyId,
    companyName: input.companyName,
    sequenceField: CLOSING_SEQUENCE_FIELD,
  });
}
