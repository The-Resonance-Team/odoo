// Norwegian organisation and VAT number checks used by l10n_no.
//
// Sources:
//   odoo-old/odoo/addons/base/models/res_partner.py:2143-2168  check_vat_no
//   odoo-old/odoo/tools/partner_identifiers.py:846-855          NO_EN metadata
//   odoo-old/odoo/tools/partner_identifiers.py:1023-1047        deduced identifiers
//   odoo-old/addons/account_edi_ubl_cii/tools/partner_identifiers.py:89-92
//                                                              normalize_vat_for_ubl
// The stdnum.no.orgnr / stdnum.no.mva validators come from python-stdnum.

/** Thrown when an organisation number cannot be normalized. */
export class NorwayIdentifierError extends Error {
  readonly code = 'invalid_no_en';

  constructor(message: string) {
    super(message);
    this.name = 'NorwayIdentifierError';
  }
}

const compactOrgNr = (value: string): string => value.replace(/\s+/g, '');

/** Mod-11 check digit of an organisation number's first 8 digits (weights 3,2,7,6,5,4,3,2). */
function orgNrCheckDigit(firstEight: string): number | null {
  const weights = [3, 2, 7, 6, 5, 4, 3, 2];
  let sum = 0;
  for (let index = 0; index < 8; index += 1) {
    sum += weights[index] * Number(firstEight[index]);
  }
  const check = 11 - (sum % 11);
  if (check === 11) return 0;
  if (check === 10) return null;
  return check;
}

/**
 * check_vat_no (res_partner.py:2143-2168): a 12-character value ending in MVA
 * loses that suffix (strictly the suffix is optional for 9 digits), then the
 * value must be 9 digits whose last digit is the mod-11 check digit. The
 * country prefix is not accepted here: 'NO974760673MVA' is 14 characters, so
 * Odoo does not strip it and the check fails. Python's int() also accepts
 * non-ASCII digits; this port keeps ASCII 0-9. A signed value such as
 * '-12345678' passes int() and then makes Odoo raise on int(vat[0]); this
 * port returns false instead.
 */
export function checkVatNo(vat: string): boolean {
  let value = vat;
  if (value.length === 12 && value.toUpperCase().endsWith('MVA')) {
    value = value.slice(0, -3);
  }
  if (!/^[0-9]{9}$/.test(value)) return false;
  return orgNrCheckDigit(value.slice(0, 8)) === Number(value[8]);
}

/**
 * stdnum.no.orgnr.validate: strip whitespace, require 9 digits and the mod-11
 * check digit; returns the compacted number. This is the NO_EN identifier's
 * validation_function (partner_identifiers.py:853), so it is what the
 * Brønnøysund number inverse stores.
 */
export function normalizeOrgNr(value: string): string {
  const compact = compactOrgNr(value);
  if (!/^[0-9]{9}$/.test(compact) || orgNrCheckDigit(compact.slice(0, 8)) !== Number(compact[8])) {
    throw new NorwayIdentifierError(`invalid_no_en: ${value}`);
  }
  return compact;
}

/** True when normalizeOrgNr accepts the value. */
export function isValidOrgNr(value: string): boolean {
  try {
    normalizeOrgNr(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * stdnum.no.mva.validate: an optional NO prefix and an optional MVA suffix
 * around a valid organisation number. Used by the EHF/Peppol NO-R-001 check
 * (account_edi_xml_ubl_bis3.py:378-386), where mva.is_valid('179728982MVA')
 * is true even without the NO prefix.
 */
export function isValidMva(value: string): boolean {
  let compact = value.replace(/\s+/g, '').toUpperCase();
  if (compact.endsWith('MVA')) compact = compact.slice(0, -3);
  if (compact.startsWith('NO')) compact = compact.slice(2);
  return isValidOrgNr(compact);
}

/**
 * get_deduced_identifiers NO_VAT -> NO_EN (partner_identifiers.py:1043-1044):
 * strip an optional NO prefix and keep the first 9 characters, with no
 * validation (the caller validates deduced values before storing them).
 */
export function deduceNoEnFromVat(vat: string): string {
  const withoutPrefix = vat.startsWith('NO') ? vat.slice(2) : vat;
  return withoutPrefix.slice(0, 9);
}

/**
 * The Norway rules of normalize_vat_for_ubl
 * (account_edi_ubl_cii/tools/partner_identifiers.py:89-92): prefix NO when
 * missing (case-insensitive test) and append MVA when missing (case-sensitive
 * test). The HU and DK rules of the same function belong to those countries
 * and are not part of this package.
 */
export function normalizeNorwayVatForUbl(vat: string): string {
  let value = vat;
  if (!value.toUpperCase().startsWith('NO')) value = `NO${value}`;
  if (!value.endsWith('MVA')) value += 'MVA';
  return value;
}
