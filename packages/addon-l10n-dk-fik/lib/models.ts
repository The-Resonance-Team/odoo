// FIK reference models, ported from l10n_dk_fik/models/account_journal.py.
//
// Source: odoo-old/addons/l10n_dk_fik/models/account_journal.py (Odoo 20 @
// 67611077d3ee). The ORM selection wiring, the stored field and translations
// stay in the caller.

/**
 * `L10N_DK_FIK_MODELS` (account_journal.py:6): the two invoice reference
 * models this addon adds to `account.journal.invoice_reference_model`.
 */
export const FIK_REFERENCE_MODEL_NAMES = ['dk_fik_71', 'dk_fik_75'] as const;

/** One of the FIK `invoice_reference_model` selection values. */
export type FikReferenceModel = (typeof FIK_REFERENCE_MODEL_NAMES)[number];

/** What each FIK reference model selects. */
export interface FikReferenceModelInfo {
  /** `selection_add` label (account_journal.py:14-15); the English source string. */
  readonly label: string;
  /** Leading FIK code inside `+<prefix><` (account_move.py:30-34). */
  readonly prefix: '71' | '75';
  /** Maximum digits of the invoice part before the Luhn check digit. */
  readonly maxDigits: number;
}

/**
 * `invoice_reference_model` `selection_add` (account_journal.py:12-16) joined
 * with the `_get_invoice_reference_dk_fik_*_invoice` arguments
 * (account_move.py:30-34).
 */
export const FIK_REFERENCE_MODELS: Readonly<Record<FikReferenceModel, FikReferenceModelInfo>> = {
  dk_fik_71: { label: 'Denmark FIK Number (+71)', prefix: '71', maxDigits: 14 },
  dk_fik_75: { label: 'Denmark FIK Number (+75)', prefix: '75', maxDigits: 15 },
};

/**
 * `ondelete` for both FIK values (account_journal.py:17-20): the journal falls
 * back to the Odoo reference model. The ORM write is the caller's.
 */
export const FIK_REFERENCE_MODEL_FALLBACK = 'odoo';

/** `invoice_reference_model in L10N_DK_FIK_MODELS` (account_journal.py:33, 48). */
export function isFikReferenceModel(value: string | null | undefined): value is FikReferenceModel {
  return value === 'dk_fik_71' || value === 'dk_fik_75';
}
