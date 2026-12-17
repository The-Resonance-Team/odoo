// Pure port of the UBL/CII VAT comparison of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_common.py
//   AccountEdiCommon._vat_is_equal :273-291
// and odoo-old/odoo/tools/partner_identifiers.py:1067-1076
//   (is_identifier_void, normalize_identifier).

export interface CountryRef {
  readonly code: string;
}

// Country-specific VAT prefix variants the comparison strips, besides the
// country code itself.
const VAT_PREFIX_VARIANTS: Readonly<Record<string, readonly string[]>> = {
  GB: ['XI'],
  GR: ['EL'],
  JP: ['T'],
};

/**
 * _vat_is_equal (account_edi_common.py:273-291): spaces and dots are
 * ignored, a Swiss VAT drops its TVA/IVA/MWST suffix and dashes, and country
 * prefixes (ISO code or the country's VAT variant) are stripped from both
 * sides. Case is ignored.
 */
export function vatIsEqual(
  partnerVat: string,
  otherVat: string,
  country?: CountryRef | null,
): boolean {
  let left = partnerVat.replaceAll(' ', '').toUpperCase();
  let right = otherVat.replaceAll(' ', '').replaceAll('.', '').toUpperCase();
  if (country && country.code === 'CH') {
    left = left
      .replaceAll('.', '')
      .replaceAll('-', '')
      .replace(/(TVA|IVA|MWST)?$/, '');
    right = right.replaceAll('-', '').replace(/(TVA|IVA|MWST)?$/, '');
  }
  if (country) {
    const prefixes = [country.code, ...(VAT_PREFIX_VARIANTS[country.code] ?? [])];
    for (const prefix of prefixes) {
      left = left.startsWith(prefix) ? left.slice(prefix.length) : left;
      right = right.startsWith(prefix) ? right.slice(prefix.length) : right;
    }
  }
  return left === right;
}

/**
 * is_identifier_void (partner_identifiers.py:1067-1071): the user-entered
 * placeholders that mean "no value".
 */
export function isIdentifierVoid(identifier: string | null | undefined): boolean {
  if (!identifier) {
    return true;
  }
  return ['/', 'na', 'NA', 'N/A', 'not applicable'].includes(identifier);
}

/**
 * normalize_identifier (partner_identifiers.py:1074-1076): trims a real
 * identifier and maps the void placeholders to null.
 */
export function normalizeIdentifier(identifier: string | null | undefined): string | null {
  if (identifier === null || identifier === undefined || isIdentifierVoid(identifier)) {
    return null;
  }
  return identifier.trim();
}
