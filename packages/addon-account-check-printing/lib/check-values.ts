// Pure port of account_check_printing/account.payment values and decisions.
//
// Source: odoo-old/addons/account_check_printing/models/account_payment.py
// (Odoo 20 @ 67611077d3ee). Recordsets, ORM fields and the report engine stay
// in the caller: these functions decide flags, numbers, labels and page data.
import { codePointLength } from './text';

/** account_payment.py:7 */
export const INV_LINES_PER_STUB = 9;

export type DisplayNamePart = readonly [
  field: 'label' | 'sep' | 'check_number' | 'memo',
  value: string,
];

/**
 * `_compute_show_check_number` (:38-44): the number shows only for the
 * check printing method and a set number.
 */
export function computeShowCheckNumber(
  paymentMethodCode: string | null,
  checkNumber: string | null,
): boolean {
  return paymentMethodCode === 'check_printing' && Boolean(checkNumber);
}

/** Python `str.isdecimal`: Unicode decimal digits, at least one. */
export function isDecimal(checkNumber: string): boolean {
  return /^\p{Nd}+$/u.test(checkNumber);
}

/**
 * `_constrains_check_number` (:46-50): a set check number must be decimal.
 * Returns the message or null; the caller raises it.
 */
export function validateCheckNumber(checkNumber: string | null): string | null {
  if (!checkNumber) {
    return null;
  }
  return isDecimal(checkNumber) ? null : 'Check numbers can only consist of digits';
}

/**
 * `_compute_check_number` (:95-102): with manual sequencing and the check
 * printing method the next sequence value is the number, else none.
 */
export function computeCheckNumber(input: {
  readonly manualSequencing: boolean;
  readonly paymentMethodCode: string | null;
  /** `sequence.get_next_char(sequence.number_next_actual)`. */
  readonly sequenceNextChar: string | null;
}): string | null {
  if (input.manualSequencing && input.paymentMethodCode === 'check_printing') {
    return input.sequenceNextChar;
  }
  return null;
}

/** `_inverse_check_number` (:104-108): the sequence padding is the number length. */
export function computeCheckNumberPadding(checkNumber: string | null): number | null {
  return checkNumber ? codePointLength(checkNumber) : null;
}

/**
 * `_get_aml_default_display_name_list` (:123-142): the move line label parts
 * for a check payment, or null when there is no check number (Odoo then keeps
 * the super() label). The label is returned untranslated.
 */
export function buildAmlDefaultDisplayNameList(input: {
  readonly checkNumber: string | null;
  readonly memo: string | null;
}): DisplayNamePart[] | null {
  if (!input.checkNumber) {
    return null;
  }
  const result: DisplayNamePart[] = [
    ['label', 'Checks'],
    ['sep', ' - '],
    ['check_number', input.checkNumber],
  ];
  if (input.memo) {
    result.push(['sep', ': '], ['memo', input.memo]);
  }
  return result;
}

/**
 * `_check_fill_line` (:214-215): the amount, one trailing space, then '*'
 * up to 200 code points; empty stays empty.
 */
export function fillCheckLine(amountStr: string | null): string {
  if (!amountStr) {
    return '';
  }
  const padded = amountStr + ' ';
  return padded + '*'.repeat(Math.max(0, 200 - codePointLength(padded)));
}
