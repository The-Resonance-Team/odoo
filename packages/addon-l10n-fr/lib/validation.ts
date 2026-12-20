/**
 * French identifier checks used by the localization.
 *
 * Odoo 20 delegates these to python-stdnum:
 * - `stdnum.fr.siren.is_valid` in the FEC export
 *   (addons/l10n_fr_account/wizard/account_fr_fec_export_wizard.py:10, :93)
 * - `fr_siren.validate` / `fr_siret.validate` as the validation functions of the
 *   FR_SIREN / FR_SIRET identifier metadata
 *   (odoo/tools/partner_identifiers.py:660-680)
 * - the generic VAT check through `stdnum.util.get_cc_module`
 *   (odoo/addons/base/models/res_partner.py:1512, :1570)
 *
 * stdnum is a runtime dependency of Odoo, not vendored in the pinned tree, so the
 * checksum rules below are the documented French ones: Luhn for SIREN/SIRET (with
 * the La Poste exception) and the TVA key formula. Odoo's ORM validation and its
 * error messages are not modelled; callers get a boolean.
 */

/** stdnum's `compact`: drop separators and surrounding whitespace. */
export function compactIdentifier(value: string): string {
  return value.replace(/[\s.\-/]/g, '');
}

/** The Luhn (mod 10) check used by SIREN and, outside La Poste, SIRET. */
export function passesLuhn(value: string): boolean {
  if (!/^\d+$/.test(value)) return false;
  let sum = 0;
  for (let index = 0; index < value.length; index += 1) {
    let digit = Number(value[value.length - 1 - index]);
    if (index % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

/** SIREN: 9 digits and a valid Luhn checksum. */
export function isValidSiren(value: string | null | undefined): boolean {
  if (!value) return false;
  const number = compactIdentifier(value);
  return /^\d{9}$/.test(number) && passesLuhn(number);
}

/**
 * SIRET: 14 digits and a valid Luhn checksum, except La Poste SIRETs
 * (starting with 356000000), whose digits must sum to a multiple of 5.
 */
export function isValidSiret(value: string | null | undefined): boolean {
  if (!value) return false;
  const number = compactIdentifier(value);
  if (!/^\d{14}$/.test(number)) return false;
  if (number.startsWith('356000000')) {
    return [...number].reduce((sum, digit) => sum + Number(digit), 0) % 5 === 0;
  }
  return passesLuhn(number);
}

/**
 * French VAT (TVA): `FR` + 2-character key + 9-digit SIREN, with
 * key = (12 + 3 * (SIREN mod 97)) mod 97. Alphanumeric keys are not accepted:
 * stdnum's fr.vat rejects non-numeric keys.
 */
export function isValidFrenchVat(value: string | null | undefined): boolean {
  if (!value) return false;
  const number = compactIdentifier(value).toUpperCase();
  const match = /^FR(\d{2})(\d{9})$/.exec(number);
  if (!match) return false;
  const key = Number(match[1]);
  const siren = Number(match[2]);
  return (12 + 3 * (siren % 97)) % 97 === key;
}
