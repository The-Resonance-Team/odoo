// Source: odoo-old/addons/l10n_ae_ubl_pint/models/l10n_ae_transaction_type.py
//   _get_flags_code      :34-40
//   _get_from_flags_code :42-49
// and account_move.py:62-79 (_compute_l10n_ae_transaction_type_ids),
// account_move.py:90-93 (_l10n_ae_has_transaction_type).
//
// A transaction type (BTAE-02) is one position of an 8-character flag string,
// e.g. 00000001 for Exports; several types combine with a bitwise or.

/**
 * _get_flags_code (l10n_ae_transaction_type.py:34-40): the flag string of
 * these codes together, false when there are none.
 */
export function getAeFlagsCode(codes: readonly string[]): string | false {
  let flags = 0;
  for (const code of codes) {
    flags |= Number.parseInt(code, 2);
  }
  return flags ? flags.toString(2).padStart(8, '0') : false;
}

/**
 * _get_from_flags_code (l10n_ae_transaction_type.py:42-49): the codes set in
 * a flag string such as 00000011, one per '1', in flag position order.
 */
export function getAeTransactionTypeCodes(flagsCode: string): string[] {
  return [...flagsCode].flatMap((flag, position) =>
    flag === '1' ? ['0'.repeat(position) + '1' + '0'.repeat(flagsCode.length - position - 1)] : [],
  );
}

/** _l10n_ae_has_transaction_type (account_move.py:90-93). */
export function hasAeTransactionType(
  codes: readonly string[] | null | undefined,
  code: string,
): boolean {
  return (codes ?? []).includes(code);
}

export interface AeTransactionTypeComputeInput {
  /** The move's current transaction type codes. */
  readonly codes: readonly string[];
  /** `transaction_type_exports.code`, or null when the record is absent. */
  readonly exportsCode?: string | null;
  readonly countryCode?: string | null;
  readonly state?: string | null;
  readonly moveType?: string | null;
  readonly isForeignFiscalPosition: boolean;
}

/**
 * _compute_l10n_ae_transaction_type_ids (account_move.py:62-79): a draft UAE
 * customer document follows its fiscal position, adding Exports under a
 * foreign one and removing it otherwise; every other case keeps the codes.
 * Odoo assigns an x2many and reads it in `_order = 'code desc'`, so the
 * result is returned in that order.
 */
export function computeAeTransactionTypeCodes(input: AeTransactionTypeComputeInput): string[] {
  const codes = new Set(input.codes);
  const exportsCode = input.exportsCode;
  if (
    exportsCode &&
    input.countryCode === 'AE' &&
    input.state === 'draft' &&
    (input.moveType === 'out_invoice' || input.moveType === 'out_refund')
  ) {
    if (input.isForeignFiscalPosition) {
      codes.add(exportsCode);
    } else {
      codes.delete(exportsCode);
    }
  }
  return [...codes].sort((left, right) => right.localeCompare(left));
}
