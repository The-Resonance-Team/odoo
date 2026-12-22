// FIK creditor number, ported from l10n_dk_fik/models/account_journal.py.
//
// Source: odoo-old/addons/l10n_dk_fik/models/account_journal.py (Odoo 20 @
// 67611077d3ee). Recordsets, the stored compute, the ORM dependencies and
// translations stay in the caller.

import { isFikReferenceModel } from './models';

/** `l10n_dk_fik_creditor_number` is exactly 8 digits (account_journal.py:52). */
export const FIK_CREDITOR_NUMBER_LENGTH = 8;

/** The default without a company bank account number (account_journal.py:38). */
export const FIK_CREDITOR_NUMBER_PLACEHOLDER = '00000000';

/** `ValidationError` text of `_check_fik_creditor_number` (account_journal.py:53). */
export const FIK_CREDITOR_NUMBER_ERROR = 'FIK Creditor Number must be exactly 8 digits.';

/**
 * The creditor digits of one bank account number (account_journal.py:39-41):
 * non-digits are removed, the last 8 digits win, and the result is zero
 * padded on the left. A missing account number gives the 00000000 placeholder.
 */
export function fikCreditorNumber(bankAccountNumber: string | null | undefined): string {
  const digits = (bankAccountNumber ?? '').replace(/\D/g, '');
  return digits.slice(-FIK_CREDITOR_NUMBER_LENGTH).padStart(FIK_CREDITOR_NUMBER_LENGTH, '0');
}

/**
 * `_compute_l10n_dk_fik_creditor_number` (account_journal.py:30-43) for one
 * journal: null when the reference model is not a FIK model (Odoo writes
 * False), else the creditor number of the first company bank account.
 * `bankAccountNumber` is `company_id.bank_ids[:1].account_number`.
 */
export function computeFikCreditorNumber(
  referenceModel: string | null | undefined,
  bankAccountNumber: string | null | undefined,
): string | null {
  if (!isFikReferenceModel(referenceModel)) {
    return null;
  }
  return fikCreditorNumber(bankAccountNumber);
}

/**
 * `_check_fik_creditor_number` (account_journal.py:45-53) for one journal: the
 * ValidationError message, or null when the value is acceptable. Non-FIK
 * models are skipped. The caller raises.
 */
export function checkFikCreditorNumber(
  referenceModel: string | null | undefined,
  creditorNumber: string | null | undefined,
): string | null {
  if (!isFikReferenceModel(referenceModel)) {
    return null;
  }
  if (
    !creditorNumber ||
    creditorNumber.length !== FIK_CREDITOR_NUMBER_LENGTH ||
    !/^\d+$/.test(creditorNumber)
  ) {
    return FIK_CREDITOR_NUMBER_ERROR;
  }
  return null;
}
