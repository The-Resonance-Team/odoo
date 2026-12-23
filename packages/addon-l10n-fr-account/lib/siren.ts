/**
 * French business identifiers: SIREN, SIRET and the SIREN carried by a VAT.
 *
 * Odoo 20 reads these through python-stdnum: `stdnum.fr.siren.is_valid`
 * (odoo-old/addons/l10n_fr_account/wizard/account_fr_fec_export_wizard.py:10,93),
 * `fr_siret.to_siren` (odoo-old/odoo/tools/partner_identifiers.py:1031-1032)
 * and the FR_SIREN/FR_SIRET validation metadata
 * (odoo-old/odoo/tools/partner_identifiers.py:660-681). The Luhn rules below
 * reproduce stdnum: a SIREN is 9 digits passing Luhn, a SIRET is 14 digits
 * passing Luhn except La Poste SIRETs (prefix 356000000), whose digit sum must
 * be a multiple of 5 (python-stdnum stdnum/fr/siret.py).
 */

/** stdnum's `compact`: drop the separators a user may type. */
export function compactIdentifier(value: string): string {
  return value.replace(/[\s.-]/g, '');
}

/**
 * The Luhn check digit rule shared by SIREN and SIRET (stdnum `luhn.validate`).
 * Returns false for anything that is not a non-empty digit string.
 */
export function luhnValid(digits: string): boolean {
  if (!/^[0-9]+$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = digits.charCodeAt(index) - 48;
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

/**
 * `stdnum.fr.siren.is_valid`: exactly 9 digits passing Luhn.
 * Odoo uses it on the 9 characters `vat[4:13]` of a French VAT
 * (account_fr_fec_export_wizard.py:93).
 */
export function isValidSiren(value: string): boolean {
  const number = compactIdentifier(value);
  return number.length === 9 && luhnValid(number);
}

/**
 * `stdnum.fr.siret.is_valid`: exactly 14 digits. La Poste SIRETs
 * (356000000…) are checked by digit sum modulo 5, every other SIRET by Luhn
 * (stdnum/fr/siret.py).
 */
export function isValidSiret(value: string): boolean {
  const number = compactIdentifier(value);
  if (number.length !== 14 || !/^[0-9]+$/.test(number)) return false;
  if (number.startsWith('356000000')) {
    const sum = [...number].reduce((total, digit) => total + Number(digit), 0);
    return sum % 5 === 0;
  }
  return luhnValid(number);
}

/**
 * `stdnum.fr.siret.to_siren`: the first 9 compacted characters, unvalidated
 * (partner_identifiers.py:1031-1032 deduces FR_SIREN from FR_SIRET).
 */
export function siretToSiren(value: string): string {
  return compactIdentifier(value).slice(0, 9);
}

const VAT_SIREN_RE = /^FR[A-Z0-9]{2}([0-9]{9})$/i;

/**
 * `res.partner._l10n_fr_get_siren_from_vat`
 * (odoo-old/addons/l10n_fr/models/res_partner.py:6,19-23): remove spaces, then
 * full-match `FR[A-Z0-9]{2}([0-9]{9})` case-insensitively. Returns null when
 * the VAT is not a French VAT shape.
 */
export function sirenFromVat(vat: string | null | undefined): string | null {
  const compact = (vat ?? '').replace(/ /g, '');
  const match = VAT_SIREN_RE.exec(compact);
  return match ? match[1]! : null;
}
