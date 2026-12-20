/**
 * Uruguayan RUT (VAT) validation.
 *
 * Source: odoo/addons/base/models/res_partner.py:2273-2293
 * (`check_vat_uy`, taken from python-stdnum's uy.rut), called with the
 * normalized number from `split_vat` (odoo/tools/business_data.py:34-74).
 */

/** python-stdnum uy.rut weights, applied to the first 11 digits. */
const RUT_WEIGHTS = [4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;

/**
 * The normalization `split_vat(vat, default_country_code='UY')` applies: the
 * stdnum `uy.vat.compact` helper uppercases, removes spaces and hyphens and
 * strips a leading `UY` prefix. Dots are intentionally kept (the Odoo test
 * `test_invalid_rut` rejects `21.55217500.17`). Non-string input is not
 * modelled.
 */
export function splitUyVat(vat: string): string {
  const compact = vat.replace(/[ -]/g, '').toUpperCase();
  return compact.startsWith('UY') ? compact.slice(2) : compact;
}

/**
 * The RUT check digit (res_partner.py:2280-2284): `-total % 11` on the
 * weighted digits, as a decimal string.
 */
export function uyRutCheckDigit(number: string): string {
  let total = 0;
  const length = Math.min(RUT_WEIGHTS.length, number.length);
  for (let i = 0; i < length; i += 1) {
    total += Number(number[i]) * (RUT_WEIGHTS[i] as number);
  }
  return String((11 - (total % 11)) % 11);
}

/**
 * `check_vat_uy` (res_partner.py:2273-2293): the number is 12 digits, its
 * first two digits are 01..22, digits 3-8 are not all zero, digits 9-11 are
 * `001`, and the last digit is the check digit. Non-ASCII decimal digits are
 * a documented gap: Odoo's `isdigit()`/`int()` accept them, this port does
 * not.
 */
export function checkUyVat(vat: string): boolean {
  const number = splitUyVat(vat);
  return (
    /^[0-9]+$/.test(number) &&
    number.length === 12 &&
    number.slice(0, 2) >= '01' &&
    number.slice(0, 2) <= '22' &&
    number.slice(2, 8) !== '000000' &&
    number.slice(8, 11) === '001' &&
    number[11] === uyRutCheckDigit(number)
  );
}
