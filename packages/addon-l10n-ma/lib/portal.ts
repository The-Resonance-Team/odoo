import { ICE_IDENTIFIER, MOROCCO_COUNTRY_CODE } from './document-layout';

/**
 * Portal address form ICE handling of l10n_ma controllers/portal.py:6-33 and
 * views/portal_address_templates.xml:5-27.
 *
 * The ORM rendering, the portal controller and the QWeb template are not
 * ported: these are the pure decisions they make.
 */

/**
 * Message shown when the ICE cannot be edited (portal.py:24-27). The source
 * splits the sentence across two adjacent string literals.
 */
export const ICE_WARNING =
  "Modifying the ICE number is not allowed once documents have been issued for your account. Please contact us directly if that's what you intend to do.";

/** `_is_morocco_fiscal_country` (portal.py:6-7): the company's fiscal country is MA. */
export function isMoroccoFiscalCountry(fiscalCountryCode: string | null | undefined): boolean {
  return fiscalCountryCode === MOROCCO_COUNTRY_CODE;
}

/**
 * `_get_checkout_additional_identifiers_metadata` (portal.py:9-13): MA_ICE is
 * removed because the ICE has its own field on the address form. The input is
 * not mutated; a shallow copy is returned.
 */
export function checkoutAdditionalIdentifiersMetadata<T>(
  metadata: Readonly<Record<string, T>>,
): Record<string, T> {
  const copy: Record<string, T> = { ...metadata };
  delete copy[ICE_IDENTIFIER];
  return copy;
}

export interface MaAddressIceInput {
  readonly countryCode: string | null | undefined;
  readonly fiscalCountryCode: string | null | undefined;
  /** The current partner's MA_ICE value, already read from the identifier map. */
  readonly currentIce: string | null | undefined;
  readonly canEditCommercialFields: boolean;
}

export interface MaAddressIceValues {
  readonly currentIce: string | null;
  readonly iceWarning: string;
}

/**
 * `_prepare_address_form_values` (portal.py:15-33): null means Odoo returns
 * the rendering values unchanged (address country is not MA and the fiscal
 * country is not MA). Otherwise it returns the ICE shown in the form and the
 * warning: a warning only when an ICE exists and commercial fields are locked.
 */
export function addressIceValues(input: MaAddressIceInput): MaAddressIceValues | null {
  if (
    input.countryCode !== MOROCCO_COUNTRY_CODE &&
    !isMoroccoFiscalCountry(input.fiscalCountryCode)
  ) {
    return null;
  }
  const currentIce = input.currentIce || null;
  return {
    currentIce,
    iceWarning: currentIce && !input.canEditCommercialFields ? ICE_WARNING : '',
  };
}

/** The view renders the ICE block only for the MA fiscal country (template line 6). */
export function addressFormShowsIce(fiscalCountryCode: string | null | undefined): boolean {
  return isMoroccoFiscalCountry(fiscalCountryCode);
}

/**
 * The view hides the ICE block unless the address country is MA (template
 * line 8: `(not country or country.code != 'MA') and 'display:none;'`).
 */
export function addressFormHidesIce(countryCode: string | null | undefined): boolean {
  return countryCode !== MOROCCO_COUNTRY_CODE;
}
