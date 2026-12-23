// VAT identifier helpers the JST template calls.
//
// Sources:
//   odoo-old/addons/l10n_pl_edi/models/account_move.py:143-149
//     (get_vat_country / get_vat_number)
//   odoo-old/odoo/tools/business_data.py:34-73 (split_vat)
//   python-stdnum stdnum.pl.nip.compact (through split_vat for 'PL')

const VAT_NA_VALUES: ReadonlySet<string> = new Set(['/', 'na', 'NA']);

/** stdnum.pl.nip.compact: strip spaces, hyphens and the PL prefix, uppercase. */
function compactNip(value: string): string {
  let number = value.replace(/[ -]/g, '').toUpperCase().trim();
  if (number.startsWith('PL')) {
    number = number.slice(2);
  }
  return number;
}

/**
 * get_vat_country (account_move.py:143-146): the two-letter prefix, or null
 * when there is no VAT or the first two characters are decimal digits (a
 * domestic number). Python's isdecimal matches Unicode decimal digits, hence
 * \p{Nd}.
 */
export function vatCountryCode(vat: string | null | undefined): string | null {
  if (!vat || /^\p{Nd}{1,2}$/u.test(vat.slice(0, 2))) {
    return null;
  }
  return vat.slice(0, 2).toUpperCase();
}

/**
 * split_vat (business_data.py:34-73): the country code is the default or the
 * VAT's alphabetic prefix, and the number is stdnum's compact form.
 *
 * Gap: only the Polish NIP compact is ported. For every other country the
 * stdnum module is not available here, so the generic fallback runs: remove
 * ' .-', uppercase and strip the country prefix (business_data.py:66-73). For
 * Odoo's excluded countries (CH, RO, RS, SM, US) that fallback is exactly
 * Odoo's path too; for the rest it stands in for a stdnum compact.
 */
function splitVat(vat: string | null | undefined): { countryCode: string; number: string } {
  const value = vat ?? '';
  const prefix = /^\p{L}{1,2}$/u.test(value.slice(0, 2)) ? value.slice(0, 2) : '';
  const countryCode = prefix.toUpperCase();

  if (!value || VAT_NA_VALUES.has(value)) {
    return { countryCode, number: '' };
  }

  if (countryCode === 'PL') {
    return { countryCode, number: compactNip(value) };
  }
  // Other countries keep the generic fallback: their stdnum compact is a gap.
  let number = value.replace(/[ .-]/g, '').toUpperCase();
  if (countryCode && number.startsWith(countryCode)) {
    number = number.slice(countryCode.length);
  }
  return { countryCode, number };
}

/** get_vat_number (account_move.py:148-149): split_vat(vat)[1]. */
export function vatNumber(vat: string | null | undefined): string {
  return splitVat(vat).number;
}
