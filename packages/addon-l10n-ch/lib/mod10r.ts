// Pure port of Odoo 20's recursive mod10 check digit (mod10r).
// Source: odoo-old/odoo/tools/business_data.py (mod10r :88-98).
// Plain strings only: no ORM, recordsets or database.

// The weighting table of the Swiss mod10 recursive algorithm.
const CODEC = [0, 9, 4, 6, 8, 2, 7, 1, 3, 5] as const;

/**
 * Append the recursive mod10 check digit to a number (business_data.py:88-98).
 *
 * Odoo walks the input and only digits move the carry; every other character
 * is copied through untouched. The returned string is the input plus one digit.
 * Python's `str.isdigit()` also accepts non-ASCII digits; this port recognises
 * ASCII 0-9 only, which is what Odoo's account and invoice numbers contain.
 */
export function mod10r(number: string): string {
  let report = 0;
  for (const digit of number) {
    if (digit >= '0' && digit <= '9') {
      report = CODEC[(Number(digit) + report) % 10];
    }
  }
  return number + String((10 - report) % 10);
}
