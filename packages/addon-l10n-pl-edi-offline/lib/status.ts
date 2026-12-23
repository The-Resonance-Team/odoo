// Pure port of the KSeF status decisions of Odoo 20's l10n_pl_edi_offline.
//
// Source: odoo-old/addons/l10n_pl_edi_offline/models/account_move.py
//   _l10n_pl_edi_apply_offline_status (:342-367)
//   _compute_show_reset_to_draft_button (:303-307)
//   button_draft (:309-317)
//
// The mapping values are l10n_pl_edi's _l10n_pl_edi_get_status_mapping, which
// the offline addon reads through the parent; they are repeated here so the
// package needs no parent dependency in this wave.
import { isOfflineStatus } from './offline-status';

export type KsefMoveStatus =
  | 'sent'
  | 'accepted'
  | 'rejected'
  | 'fetch_ready'
  | 'fetched'
  | 'fetch_failed';

export interface KsefStatusEntry {
  readonly status: KsefMoveStatus;
  readonly message: string;
}

/** l10n_pl_edi/models/account_move.py:377-394, verbatim. */
export const KSEF_STATUS_MAPPING: Readonly<Record<number, KsefStatusEntry>> = {
  100: {
    status: 'sent',
    message: 'KSeF Status: Invoice accepted for further processing (Code: 100).',
  },
  150: { status: 'sent', message: 'KSeF Status: Processing in progress (Code: 150).' },
  200: { status: 'accepted', message: 'KSeF Status: Success (Code: 200). Invoice accepted.' },
  405: { status: 'rejected', message: 'KSeF Status: Rejected (Code: 405). Processing canceled.' },
  410: {
    status: 'rejected',
    message: 'KSeF Status: Rejected (Code: 410). Incorrect scope of permissions.',
  },
  415: {
    status: 'rejected',
    message:
      'KSeF Status: Rejected (Code: 415). It is not possible to send an invoice with an attachment.',
  },
  430: {
    status: 'rejected',
    message: 'KSeF Status: Rejected (Code: 430). Invoice file verification error.',
  },
  435: { status: 'rejected', message: 'KSeF Status: Rejected (Code: 435). File decryption error.' },
  440: { status: 'rejected', message: 'KSeF Status: Rejected (Code: 440). Duplicate invoice.' },
  450: {
    status: 'rejected',
    message: 'KSeF Status: Rejected (Code: 450). Invoice document semantics verification error.',
  },
  500: { status: 'rejected', message: 'KSeF Status: Error (Code: 500). Unknown error.' },
  550: {
    status: 'rejected',
    message: 'KSeF Status: Rejected (Code: 550). Processing was canceled by KSeF.',
  },
};

export interface OfflineStatusValues {
  readonly l10n_pl_edi_status: KsefMoveStatus;
  readonly l10n_pl_edi_ref: string;
  readonly l10n_pl_edi_number: string | null;
  readonly l10n_pl_edi_header: string;
  readonly l10n_pl_edi_offline_error: false;
  readonly l10n_pl_edi_offline_next_attempt: false;
}

export type ApplyOfflineStatusResult =
  | {
      readonly kind: 'updated';
      readonly status: KsefMoveStatus;
      readonly message: string;
      readonly values: OfflineStatusValues;
      /** Whether the accepted invoice's existing PDF must be re-rendered. */
      readonly refreshPdf: boolean;
    }
  | { readonly kind: 'unknown'; readonly code: number | null; readonly message: string };

/**
 * _l10n_pl_edi_apply_offline_status (account_move.py:342-367): map a KSeF
 * answer code to a status and message, fill the status fields and clear the
 * offline error and retry date. An unknown code raises Odoo's UserError; this
 * port returns it as a result. Code null renders like Python's None.
 */
export function applyOfflineStatus(input: {
  readonly statusCode: number | null;
  readonly referenceNumber: string;
  readonly ksefNumber?: string | null;
  readonly hasPdf?: boolean;
  readonly mapping?: Readonly<Record<number, KsefStatusEntry>>;
}): ApplyOfflineStatusResult {
  const mapping = input.mapping ?? KSEF_STATUS_MAPPING;
  const entry = input.statusCode === null ? undefined : mapping[input.statusCode];
  if (!entry) {
    const code = input.statusCode === null ? 'None' : String(input.statusCode);
    return {
      kind: 'unknown',
      code: input.statusCode,
      message: `KSeF returned an unknown invoice status after the submission timed out: ${code}.`,
    };
  }
  return {
    kind: 'updated',
    status: entry.status,
    message: entry.message,
    values: {
      l10n_pl_edi_status: entry.status,
      l10n_pl_edi_ref: input.referenceNumber,
      l10n_pl_edi_number: input.ksefNumber ?? null,
      l10n_pl_edi_header: entry.message,
      l10n_pl_edi_offline_error: false,
      l10n_pl_edi_offline_next_attempt: false,
    },
    refreshPdf: entry.status === 'accepted' && Boolean(input.hasPdf),
  };
}

/** The button_draft error for an Offline24 invoice (account_move.py:313-316). */
export const OFFLINE_RESET_ERROR =
  'An invoice issued in Offline24 cannot be reset to draft or canceled. Issue a credit note (correction invoice) to correct it.';

/**
 * button_draft (account_move.py:309-317): any offline invoice of the recordset
 * blocks the reset; the message is raised once.
 */
export function offlineResetError(statuses: readonly (string | null | undefined)[]): string | null {
  return statuses.some((status) => isOfflineStatus(status)) ? OFFLINE_RESET_ERROR : null;
}

/**
 * _compute_show_reset_to_draft_button (account_move.py:303-307): the parent's
 * value is kept except for an Offline24 invoice, which hides the button.
 */
export function showResetToDraftButton(status: string | null, current: boolean): boolean {
  return current && !isOfflineStatus(status);
}
