// Spanish tax-identification helpers shared by the TicketBAI recipient logic.
//
// `split_vat` is Odoo core, the others are l10n_es:
// - odoo-old/odoo/tools/business_data.py:34-73 (`split_vat`)
// - odoo-old/odoo/addons/base/models/res_partner.py:942-945 (`has_vat`)
// - odoo-old/addons/l10n_es/models/res_partner.py:71-107

/**
 * `res.partner.has_vat` (base res_partner.py:942-945): a VAT is present and is
 * not one of the "no VAT" markers.
 */
export function hasVat(vat: string | null | undefined): boolean {
  return Boolean(vat) && vat !== '/' && vat !== 'na' && vat !== 'NA';
}

/**
 * `split_vat` (odoo/tools/business_data.py:34-73): the country code and the VAT
 * without its country prefix. The default country code wins over the VAT
 * prefix; `/`, `na` and `NA` mean no VAT.
 *
 * Gap: Odoo first normalizes with stdnum (`get_cc_module(country_code, 'vat').compact`).
 * stdnum is not ported, so this always falls back to Odoo's own fallback:
 * remove spaces, dots and hyphens, uppercase, then strip the country prefix.
 * For the Spanish and Belgian identifiers used by TicketBAI the fallback gives
 * the same result as stdnum's `compact`.
 */
export function splitVat(
  vat: string | null | undefined,
  defaultCountryCode = '',
): [countryCode: string, vatWithoutPrefix: string] {
  const input = vat ?? '';
  let countryCode =
    defaultCountryCode || (input && /^[A-Za-z]{2}/.test(input) ? input.slice(0, 2) : '');
  countryCode = countryCode.toUpperCase();

  if (!input || input === '/' || input === 'na' || input === 'NA') {
    return [countryCode, ''];
  }

  // Odoo skips the stdnum normalization for these country codes
  // (business_data.py:55-64); since stdnum is not ported every country takes
  // the fallback path.
  let cleaned = input.replace(/[ .-]/g, '').toUpperCase();
  if (countryCode && cleaned.startsWith(countryCode)) {
    cleaned = cleaned.slice(countryCode.length);
  }
  return [countryCode, cleaned];
}

/**
 * `res.partner._l10n_es_is_foreign` (l10n_es res_partner.py:71-73): a country
 * other than Spain, or a VAT starting with `N`/`ESN` (a Spanish NIF for a
 * foreign entity is not a domestic NIF). An unset country behaves like Odoo's
 * `False` country code and is not foreign.
 */
export function l10nEsIsForeign(input: {
  countryCode: string | null | undefined;
  vat: string | null | undefined;
}): boolean {
  const countryCode = input.countryCode ?? false;
  const vat = (input.vat ?? '').toUpperCase();
  return (
    (countryCode !== 'ES' && countryCode !== false) || vat.startsWith('ESN') || vat.startsWith('N')
  );
}

/**
 * `res.partner._l10n_es_has_identification` (l10n_es res_partner.py:76-82):
 * a VAT/NIF or any of the alternative ES identification documents.
 */
export function l10nEsHasIdentification(input: {
  hasVat: boolean;
  passport?: string | null;
  foreignId?: string | null;
  resCert?: string | null;
  otherId?: string | null;
}): boolean {
  return Boolean(
    input.hasVat || input.passport || input.foreignId || input.resCert || input.otherId,
  );
}

/**
 * `res.partner._l10n_es_freelancer` (l10n_es res_partner.py:84-91): whether the
 * VAT is a Spanish individual NIF (DNI, NIE or a personal CIF `E\d{7}[A-J0-9]`).
 * Odoo returns the regex match or `False`; only its truthiness is used.
 */
export function l10nEsFreelancer(vat: string | null | undefined): boolean {
  if (!hasVat(vat)) return false;
  const [, number] = splitVat(vat, 'ES');
  return /^(\d{8}[TRWAGMYFPDXBNJZSQVHLCKE]|[XYZ]\d{7}[TRWAGMYFPDXBNJZSQVHLCKE]|E\d{7}[A-J0-9])$/.test(
    number,
  );
}

/**
 * `res.partner._l10n_es_get_additional_identifier_type` (l10n_es
 * res_partner.py:93-107): `[IDType, ID]` for a partner with no Spanish or
 * intra-EU NIF, by priority passport (03), residence ID or VAT (04), residence
 * certificate (05), other document (06), then `NO_DISPONIBLE`.
 */
export function l10nEsAdditionalIdentifierType(input: {
  passport?: string | null;
  foreignId?: string | null;
  vat?: string | null;
  resCert?: string | null;
  otherId?: string | null;
}): [idType: string, id: string] {
  if (input.passport) return ['03', input.passport];
  if (input.foreignId || input.vat) return ['04', input.vat || input.foreignId!];
  if (input.resCert) return ['05', input.resCert];
  if (input.otherId) return ['06', input.otherId];
  return ['06', 'NO_DISPONIBLE'];
}
