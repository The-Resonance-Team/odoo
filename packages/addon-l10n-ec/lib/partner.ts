// Pure port of l10n_ec's partner identification helpers
// (addons/l10n_ec/models/res_partner.py, addons/l10n_ec/tools/partner_identifiers.py).
//
// The ORM side is not ported: the caller supplies the identifier the base
// module's _get_preferred_*_identifier_vals selection produced, and this module
// only makes the Ecuadorian decisions on top of it.
import { ecIdentificationType, isFinalConsumer, EC_PARTNER_ID_CODES } from './identification';
import { validateEcCedula, type EcValidationResult } from './validation';

/** The identity-card metadata l10n_ec adds (tools/partner_identifiers.py:8-17). */
export interface EcAdditionalIdentifierMetadata {
  readonly label: string;
  readonly help: string;
  readonly placeholder: string;
  readonly category: string;
  readonly countries: readonly string[];
  readonly validate?: (value: string) => EcValidationResult;
}

/**
 * EC_DNI (Cédula). Odoo registers stdnum.ec.ci.validate as its validation
 * function (tools/partner_identifiers.py:8-17); validateEcCedula is the same
 * algorithm.
 */
export const EC_ADDITIONAL_IDENTIFIERS_METADATA: Readonly<
  Record<string, EcAdditionalIdentifierMetadata>
> = {
  EC_DNI: {
    label: 'Cédula',
    help: 'Citizenship card or Identity Card.',
    placeholder: '1714616123',
    category: 'CN',
    countries: ['EC'],
    validate: validateEcCedula,
  },
};

export interface EcAtsCodeFacts {
  /** account.move.move_type, e.g. 'out_invoice' or 'in_invoice'. */
  readonly moveType: string;
  /** Key of the partner's preferred legal-entity identifier. */
  readonly identifierKey: string | null | undefined;
  /** Value of that identifier. */
  readonly identifierValue: string | null | undefined;
}

/**
 * _l10n_ec_get_ats_code (res_partner.py:68-76): the SRI ATS code of Table 2.
 * Final consumer wins over the move direction; an unknown direction/type
 * combination returns null (Odoo's dict.get default).
 */
export function ecAtsCode(facts: EcAtsCodeFacts): string | null {
  if (isFinalConsumer(facts.identifierValue)) {
    return EC_PARTNER_ID_CODES.final_consumer ?? null;
  }
  const direction = facts.moveType.split('_')[0];
  const type = ecIdentificationType(facts.identifierKey);
  return EC_PARTNER_ID_CODES[`${direction}_${type}`] ?? null;
}

/** The identifiers l10n_ec adds to the base metadata map (res_partner.py:42-44). */
export function ecAdditionalIdentifiersMetadata(
  base: Readonly<Record<string, EcAdditionalIdentifierMetadata>>,
): Readonly<Record<string, EcAdditionalIdentifierMetadata>> {
  return { ...base, ...EC_ADDITIONAL_IDENTIFIERS_METADATA };
}

export interface EcPortalWhitelistFacts {
  readonly companyFiscalCountryCode: string | null | undefined;
  readonly partnerCountryCode: string | null | undefined;
}

/**
 * _get_portal_additional_identifiers_whitelist (res_partner.py:46-55): PASSPORT
 * for an Ecuadorian fiscal company, EC_DNI also when the partner is Ecuadorian.
 */
export function ecPortalAdditionalIdentifiersWhitelist(
  base: Iterable<string>,
  facts: EcPortalWhitelistFacts,
): ReadonlySet<string> {
  const whitelist = new Set(base);
  if (facts.companyFiscalCountryCode === 'EC') {
    whitelist.add('PASSPORT');
    if (facts.partnerCountryCode === 'EC') whitelist.add('EC_DNI');
  }
  return whitelist;
}
