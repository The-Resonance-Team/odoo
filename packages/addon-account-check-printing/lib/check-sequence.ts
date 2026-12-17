// Pure port of account_check_printing/account.journal check sequencing.
//
// Source: odoo-old/addons/account_check_printing/models/account_journal.py
// (Odoo 20 @ 67611077d3ee). Sequences are database records in Odoo; these
// functions decide the displayed next number and validate a new one.

/** account_journal.py:7 */
export const MAX_INT32 = 2147483647;

/**
 * `_compute_check_next_number` (:48-55): the next sequence value formatted by
 * the sequence, or 1 when the journal has no sequence.
 */
export function computeCheckNextNumber(sequenceNextChar: string | null): string {
  return sequenceNextChar ?? '1';
}

export type CheckNextNumberResult =
  | { readonly kind: 'ok'; readonly next: number; readonly padding: number }
  | { readonly kind: 'error'; readonly message: string };

/**
 * `_inverse_check_next_number` (:57-77): the new number must be numeric, not
 * below the sequence's last number and not above the PostgreSQL integer range.
 * The sequence write itself is the caller's.
 */
export function validateCheckNextNumber(input: {
  readonly checkNextNumber: string;
  /** `check_sequence_id.number_next_actual`, when there is a sequence. */
  readonly sequenceNext: number | null;
}): CheckNextNumberResult {
  if (!/^[0-9]+$/.test(input.checkNextNumber)) {
    return { kind: 'error', message: 'Next Check Number should only contains numbers.' };
  }
  const next = Number(input.checkNextNumber);
  const sequenceNext = input.sequenceNext ?? 0;
  if (next < sequenceNext) {
    return {
      kind: 'error',
      message:
        `The last check number was ${sequenceNext}. In order to avoid a check being rejected ` +
        'by the bank, you can only use a greater number.',
    };
  }
  if (next > MAX_INT32) {
    return {
      kind: 'error',
      message:
        `The check number you entered (${next}) exceeds the maximum allowed value of ${MAX_INT32}. ` +
        'Please enter a smaller number.',
    };
  }
  return { kind: 'ok', next, padding: input.checkNextNumber.length };
}

export type CheckLayoutOption = readonly [value: string, label: string];

/**
 * `_get_check_printing_layouts` (:43-46): the company layout selection
 * without the disabled entry.
 */
export function getCheckPrintingLayouts(
  layouts: readonly CheckLayoutOption[],
): CheckLayoutOption[] {
  return layouts.filter(([value]) => value !== 'disabled');
}
