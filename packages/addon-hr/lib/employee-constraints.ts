// Pure ports of the hr.employee constraints.
// Source: odoo-old/addons/hr/models/hr_employee.py:489-508 (salary
// distribution), :1922-1926 (pin) and :1928-1935 (barcode).

import { floatIsZero } from './float-utils';

/**
 * One value of hr.version.salary_distribution, keyed by bank account id: the
 * JSON stores {'amount': number, 'amount_is_percentage': bool, 'sequence': int}.
 */
export interface SalaryDistributionEntry {
  readonly amount?: number | null;
  readonly amount_is_percentage?: boolean | null;
}

/**
 * _verify_pin (hr_employee.py:1922-1926): a set PIN must be all digits.
 * Python's str.isdigit also accepts non-decimal digit characters
 * (Numeric_Type=Digit); this port accepts Unicode decimal digits (Nd) only.
 */
export function validatePin(pin: string | null | undefined): string | null {
  if (!pin) return null;
  return /^\p{Nd}+$/u.test(pin) ? null : 'The PIN must be a sequence of digits.';
}

/**
 * _verify_barcode (hr_employee.py:1928-1935): a set badge id is 1 to 18
 * printable ASCII characters, spaces excluded
 * (re.fullmatch(r'[!-~]{1,18}')).
 */
export function validateBarcode(barcode: string | null | undefined): string | null {
  if (!barcode) return null;
  const characters = [...barcode];
  const valid =
    characters.length <= 18 &&
    characters.every((character) => character >= '!' && character <= '~');
  return valid
    ? null
    : 'The Badge ID must contain only printable ASCII characters, without spaces, and be no longer than 18 characters.';
}

/**
 * _check_salary_distribution (hr_employee.py:489-508): each percentage entry
 * is a number in [0, 100] and, when any entry is a percentage, the total is
 * 100 at 4 digits of precision (float_is_zero). Entries with
 * amount_is_percentage False (or null, as Python's dict.get returns None for
 * an explicit null) are not checked nor summed.
 */
export function checkSalaryDistribution(
  distribution: Readonly<Record<string, SalaryDistributionEntry>> | null | undefined,
): string | null {
  if (!distribution) return null;
  let total = 0;
  let checkTotal = false;
  for (const values of Object.values(distribution)) {
    const amount = values.amount ?? null;
    const rawPercentage = values.amount_is_percentage;
    const isPercentage = rawPercentage === undefined ? true : Boolean(rawPercentage);
    if (isPercentage) {
      if (typeof amount !== 'number' || !(amount >= 0 && amount <= 100)) {
        return 'Each amount percentage must be a number between 0 and 100.';
      }
      checkTotal = true;
      total += amount;
    }
  }
  if (checkTotal && !floatIsZero(total - 100, 4)) {
    return 'Total salary distribution on bank accounts must be exactly 100%.';
  }
  return null;
}
