// Canadian Business Number (BN / BN15) formatting and validation.
//
// This is not l10n_ca code: the addon only stores the PST number
// (models/res_partner.py:4-7). The business number is the Canadian VAT
// identifier checked by base for a Canadian partner:
//   - res.partner.format_vat_ca (odoo/addons/base/models/res_partner.py:2376-2390)
//     uppercases then compacts with python-stdnum;
//   - res.partner._check_vat_number dispatches to stdnum's ca.bn validator
//     (odoo/addons/base/models/res_partner.py:1509-1512);
//   - odoo/addons/base/tests/test_vat_numbers.py:180-207 pins the accepted and
//     rejected vectors;
//   - python-stdnum is pinned in requirements.txt:46-47 (1.19 for Python <3.14),
//     and stdnum/ca/bn.py:validate is the exact algorithm ported here.
// GST/HST accounts are BN15 numbers whose program identifier is RT.

export type CaBusinessNumberError =
  | 'invalid_length'
  | 'invalid_format'
  | 'invalid_checksum'
  | 'invalid_component';

export type CaBusinessNumberResult =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly error: CaBusinessNumberError };

/** Program identifiers stdnum accepts after the 9-digit BN: RC, RM, RP, RT. */
export const CA_BN_PROGRAM_IDENTIFIERS = ['RC', 'RM', 'RP', 'RT'] as const;

/**
 * `format_vat_ca`: uppercase, then stdnum's compact (remove '-' and spaces,
 * strip surrounding whitespace). Other separators are kept, like stdnum.
 */
export function formatCaBusinessNumber(vat: string): string {
  return vat.toUpperCase().replace(/[- ]/g, '').trim();
}

function luhnChecksum(digits: string): number {
  let sum = 0;
  const reversed = [...digits].reverse();
  reversed.forEach((char, index) => {
    const value = Number(char);
    if (index % 2 === 0) {
      sum += value;
    } else {
      sum += Math.floor((value * 2) / 10) + ((value * 2) % 10);
    }
  });
  return sum % 10;
}

/**
 * stdnum `ca.bn.validate` as a result: a 9-digit BN or a 15-digit BN15
 * (9 digits + program identifier + 4-digit reference), with the Luhn check on
 * the first 9 digits. Error names mirror stdnum's exceptions.
 */
export function validateCaBusinessNumber(vat: string): CaBusinessNumberResult {
  const number = formatCaBusinessNumber(vat);
  if (number.length !== 9 && number.length !== 15) return { ok: false, error: 'invalid_length' };
  const base = number.slice(0, 9);
  if (!/^\d{9}$/.test(base)) return { ok: false, error: 'invalid_format' };
  if (luhnChecksum(base) !== 0) return { ok: false, error: 'invalid_checksum' };
  if (number.length === 15) {
    const program = number.slice(9, 11);
    if (!(CA_BN_PROGRAM_IDENTIFIERS as readonly string[]).includes(program)) {
      return { ok: false, error: 'invalid_component' };
    }
    if (!/^\d{4}$/.test(number.slice(11))) return { ok: false, error: 'invalid_format' };
  }
  return { ok: true, value: number };
}

/** stdnum `ca.bn.is_valid`: true only when validation succeeds. */
export function isCaBusinessNumberValid(vat: string): boolean {
  return validateCaBusinessNumber(vat).ok;
}
