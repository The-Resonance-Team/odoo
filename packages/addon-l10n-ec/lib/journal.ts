// Pure port of l10n_ec's journal field decisions
// (addons/l10n_ec/models/account_journal.py).
import type { EcDomain } from './domain';

export interface EcRequireEmissionFacts {
  /** account.journal.type. */
  readonly type: string;
  readonly countryCode: string | null | undefined;
  readonly useDocuments: boolean;
}

/**
 * _compute_l10n_ec_require_emission (account_journal.py:30-33): only a sale
 * journal in Ecuador that uses documents requires an emission entity/point.
 */
export function ecRequireEmission(facts: EcRequireEmissionFacts): boolean {
  return facts.type === 'sale' && facts.countryCode === 'EC' && facts.useDocuments;
}

/**
 * The l10n_ec_emission_address_id domain (account_journal.py:23-28):
 * the company partner itself, or one of its non-contact children.
 */
export function ecEmissionAddressDomain(companyPartnerId: number | string): EcDomain {
  return [
    '|',
    ['id', '=', companyPartnerId],
    '&',
    ['id', 'child_of', companyPartnerId],
    ['type', '!=', 'contact'],
  ];
}
