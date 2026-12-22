// Italian partner values and export checks for FatturaPA.
//
// Source: odoo-old/addons/l10n_it_edi/models/res_partner.py
//   _l10n_it_edi_is_public_administration :34-37
//   _l10n_it_edi_get_values               :39-124
//   _l10n_it_edi_normalized_codice_fiscale:126-140
//   _l10n_it_onchange_vat                :142-151
//   _l10n_it_edi_export_check             :158-212
//   _compute_is_company                  :214-220
//   _deduce_country_code                 :222-225
//   _l10n_it_edi_is_italian               :248-253
// plus account_move.py:194-204 (_compute_l10n_it_partner_pa and its is-public
// sibling) and split_vat from odoo/tools/business_data.py:34-67.

import { hasVat, isPersonalCodiceFiscale, isValidItVat } from './vat';
import { splitVat } from './vat-split';

export interface ItEdiPartnerInput {
  readonly vat?: string | false | null;
  readonly countryCode?: string | false | null;
  readonly codiceFiscale?: string | false | null;
  readonly paIndex?: string | false | null;
  readonly zip?: string | false | null;
  readonly stateCode?: string | false | null;
  readonly isCompany?: boolean;
  readonly name?: string;
  /**
   * Country codes of base.europe. null means the country group record is
   * missing, which Odoo treats as "everyone is in the EU".
   */
  readonly europeCountryCodes?: ReadonlySet<string> | null;
}

export interface ItEdiPartnerValues {
  readonly codice_fiscale: string | null;
  readonly vat: string | false | null;
  readonly country_code: string | false | null;
  readonly state_code: string | false | null;
  readonly pa_index: string;
  readonly zip: string | false | null;
  readonly in_eu: boolean;
  readonly is_company: boolean;
  readonly first_name: string;
  readonly last_name: string;
}

/** _l10n_it_edi_normalized_codice_fiscale (:126-140): a personal code compacts as a personal one, a company code as a VAT. */
export function normalizedCodiceFiscale(
  codiceFiscale: string | false | null | undefined,
): string | null {
  if (!codiceFiscale) return null;
  if (isPersonalCodiceFiscale(codiceFiscale)) {
    return codiceFiscale.replace(/[ :-]/g, '').trim().toUpperCase();
  }
  return codiceFiscale.replace(/[ :-]/g, '').toUpperCase().replace(/^IT/, '');
}

/** _l10n_it_edi_is_public_administration (:34-37): Italian and a 6-character destination code. */
export function isPublicAdministration(partner: {
  readonly countryCode?: string | false | null;
  readonly paIndex?: string | false | null;
}): boolean {
  return partner.countryCode === 'IT' && (partner.paIndex || '').length === 6;
}

/** _l10n_it_edi_is_italian (:248-253). */
export function isItalianPartner(partner: {
  readonly countryCode?: string | false | null;
  readonly codiceFiscale?: string | false | null;
  readonly vat?: string | false | null;
}): boolean {
  return (
    partner.countryCode === 'IT' ||
    Boolean(partner.codiceFiscale) ||
    Boolean(partner.vat && partner.vat.toUpperCase().startsWith('IT') && isValidItVat(partner.vat))
  );
}

/** A move's l10n_it_partner_pa compute (account_move.py:194-198). */
export function isPartnerPaForMove(
  partner: {
    readonly countryCode?: string | false | null;
    readonly paIndex?: string | false | null;
  } | null,
): boolean {
  return (
    Boolean(partner) && (isPublicAdministration(partner!) || (partner!.paIndex || '').length === 7)
  );
}

/**
 * _l10n_it_edi_get_values (:39-124): the partner fields the FatturaPA export
 * reads. Returns {} for a missing partner, like Odoo does for an empty or
 * multi-record recordset.
 */
export function partnerEdiValues(
  partner: ItEdiPartnerInput | null | undefined,
): ItEdiPartnerValues | Record<string, never> {
  if (!partner) return {};

  const europe = partner.europeCountryCodes;
  const countryCode = partner.countryCode || false;
  const inEu = europe === null || europe === undefined || !countryCode || europe.has(countryCode);
  const isSm = countryCode === 'SM';

  let normalizedVat: string | false | null = partner.vat || false;
  let normalizedCountry: string | false | null = countryCode;
  const partnerHasVat = hasVat(partner.vat);
  if (partnerHasVat) {
    const vat = partner.vat as string;
    normalizedVat = vat.replace(/ /g, '');
    if (inEu) {
      // No country-code prefix means the VAT is domestic to Italy.
      if (/^\d\d/.test(normalizedVat)) {
        if (!normalizedCountry) normalizedCountry = 'IT';
      } else {
        [normalizedCountry, normalizedVat] = splitVat(normalizedVat, normalizedCountry || '');
      }
    } else if (isSm) {
      normalizedVat = splitVat(normalizedVat)[1];
    }
  }

  if (!normalizedCountry && partner.codiceFiscale) {
    normalizedCountry = 'IT';
  } else if (!partnerHasVat && countryCode && countryCode !== 'IT') {
    normalizedVat = inEu ? '0000000' : 'OO99999999999';
  }

  let paIndex: string;
  let zipcode: string | false | null;
  let stateCode: string | false | null;
  if (normalizedCountry === 'IT') {
    paIndex = (partner.paIndex || '0000000').toUpperCase();
    zipcode = partner.zip || false;
    stateCode = partner.stateCode || false;
  } else {
    // San Marino is externally integrated with the SdI and has one fixed code.
    paIndex = isSm ? '2R4GTO8' : 'XXXXXXX';
    zipcode = '00000';
    stateCode = false;
  }

  const words = (partner.name || '').split(/\s+/).filter(Boolean);
  return {
    codice_fiscale: normalizedCodiceFiscale(partner.codiceFiscale),
    vat: normalizedVat,
    country_code: normalizedCountry,
    state_code: stateCode,
    pa_index: paIndex,
    zip: zipcode,
    in_eu: inEu,
    is_company: Boolean(partner.isCompany),
    first_name: words.slice(0, 1).join(' '),
    last_name: words.slice(1).join(' '),
  };
}

/** _l10n_it_onchange_vat (:142-151): the codice fiscale derived from the VAT, or False. */
export function onchangeVat(input: {
  readonly vat?: string | false | null;
  readonly countryCode?: string | false | null;
}): string | false {
  const vat = input.vat || '';
  if (hasVat(vat) && (input.countryCode ? input.countryCode === 'IT' : vat.startsWith('IT'))) {
    return normalizedCodiceFiscale(vat) || false;
  }
  return false;
}

/** _compute_is_company (:214-220): true/false for Italian partners with a VAT, null when the base compute decides. */
export function isCompanyFromCodiceFiscale(partner: {
  readonly vat?: string | false | null;
  readonly countryCode?: string | false | null;
  readonly codiceFiscale?: string | false | null;
}): boolean | null {
  if (!partner.vat || partner.countryCode !== 'IT') return null;
  return (normalizedCodiceFiscale(partner.codiceFiscale) || '').length === 11;
}

/** _deduce_country_code (:222-225): a codice fiscale implies Italy, otherwise the base result stands. */
export function deduceCountryCode(
  codiceFiscale: string | false | null,
  baseCountryCode: string | false,
): string | false {
  return codiceFiscale ? 'IT' : baseCountryCode;
}

/** The check names accepted by _l10n_it_edi_export_check (:158-212). */
export type ItEdiPartnerCheckName =
  | 'partner_vat_missing'
  | 'partner_vat_codice_fiscale_missing'
  | 'partner_country_missing'
  | 'partner_address_missing'
  | 'partner_simplified';

export interface ItEdiPartnerCheckRecord {
  readonly vat?: string | false | null;
  readonly codiceFiscale?: string | false | null;
  readonly countryCode?: string | false | null;
  readonly street?: string | false | null;
  readonly street2?: string | false | null;
  readonly zip?: string | false | null;
  readonly city?: string | false | null;
  readonly paIndex?: string | false | null;
}

export interface ItEdiExportError {
  readonly message: string;
  /** Indexes of the invalid records, standing in for Odoo's recordset action. */
  readonly records: readonly number[];
}

const PARTNER_CHECK_DEFINITIONS: Readonly<
  Record<
    ItEdiPartnerCheckName,
    {
      readonly fields: readonly (readonly (keyof ItEdiPartnerCheckRecord)[])[];
      readonly checks?: readonly ((partner: ItEdiPartnerCheckRecord) => boolean)[];
      readonly message: string;
    }
  >
> = {
  partner_vat_missing: {
    fields: [['vat']],
    message: 'Partner(s) should have a VAT number.',
  },
  partner_vat_codice_fiscale_missing: {
    fields: [['vat', 'codiceFiscale']],
    message: 'Partner(s) should have a VAT number or Codice Fiscale.',
  },
  partner_country_missing: {
    fields: [['countryCode']],
    message: 'Partner(s) should have a Country when used for simplified invoices.',
  },
  partner_address_missing: {
    fields: [['street', 'street2'], ['zip'], ['city'], ['countryCode']],
    message:
      'Partner(s) should have a complete address, verify their Street, City, Zipcode and Country.',
  },
  partner_simplified: {
    fields: [],
    checks: [(partner) => isItalianPartner(partner), (partner) => !isPublicAdministration(partner)],
    message:
      'Simplified Invoices (TD07, TD08, TD09) can only be used with domestic partners' +
      ' that do not belong to the Public Administration.' +
      ' Please issue an ordinary invoice instead.',
  },
};

/**
 * _l10n_it_edi_export_check (:158-212): one error per failing check, keyed
 * like Odoo (`l10n_it_edi_<check>`). A later failing field tuple of the same
 * check replaces the earlier error, as in Odoo's dict update.
 */
export function partnerExportCheck(
  partners: readonly ItEdiPartnerCheckRecord[],
  checks?: readonly ItEdiPartnerCheckName[],
): Record<string, ItEdiExportError> {
  const selected = checks || ['partner_vat_codice_fiscale_missing', 'partner_address_missing'];
  const errors: Record<string, ItEdiExportError> = {};
  for (const name of selected) {
    const definition = PARTNER_CHECK_DEFINITIONS[name];
    if (!definition) continue;
    for (const fields of definition.fields) {
      const records = partners
        .map((partner, index) => (fields.some((field) => partner[field]) ? -1 : index))
        .filter((index) => index >= 0);
      if (records.length) {
        errors[`l10n_it_edi_${name}`] = { message: definition.message, records };
      }
    }
    for (const check of definition.checks || []) {
      const records = partners
        .map((partner, index) => (check(partner) ? -1 : index))
        .filter((index) => index >= 0);
      if (records.length) {
        errors[`l10n_it_edi_${name}`] = { message: definition.message, records };
      }
    }
  }
  return errors;
}
