// Pure port of the KSeF status decisions of Odoo 20's l10n_pl_edi.
//
// Source: odoo-old/addons/l10n_pl_edi/models/account_move.py
//   _l10n_pl_edi_get_status_mapping (:377-394)
//   action_l10n_pl_edi_update_invoice_status (:396-453), the mapping decision
//   button_draft (:555-571)
//   _compute_show_reset_to_draft_button (:573-583)
//   _get_fields_to_detach (:585-588)

/** The l10n_pl_edi_status selection values. */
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

/** _l10n_pl_edi_get_status_mapping (account_move.py:377-394), verbatim. */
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

export type KsefStatusUpdate =
  | {
      readonly kind: 'update';
      readonly status: KsefMoveStatus;
      readonly message: string;
      readonly ksefNumber: string | null;
    }
  | { readonly kind: 'unknown'; readonly message: string };

/**
 * The mapping read of action_l10n_pl_edi_update_invoice_status
 * (account_move.py:415-438): a known code updates the status and header, code
 * 500 appends KSeF's description, and an unknown code only sets a header.
 * The default description is Odoo's "No description provided.".
 */
export function ksefStatusUpdate(
  code: number | null,
  description?: string | null,
  ksefNumber?: string | null,
): KsefStatusUpdate {
  const statusDescription = description ?? 'No description provided.';
  const entry = code === null ? undefined : KSEF_STATUS_MAPPING[code];
  if (!entry) {
    // Python renders a missing code as None.
    const codeText = code === null ? 'None' : String(code);
    return {
      kind: 'unknown',
      message: `Unknown status received from KSeF (Code: ${codeText}): ${statusDescription}`,
    };
  }
  return {
    kind: 'update',
    status: entry.status,
    message: code === 500 ? `${entry.message} ${statusDescription}` : entry.message,
    ksefNumber: ksefNumber || null,
  };
}

/** button_draft clears these fields on a rejected Polish invoice (account_move.py:563-570). */
export const KSEF_RESET_FIELDS = [
  'l10n_pl_edi_status',
  'l10n_pl_edi_number',
  'l10n_pl_edi_ref',
  'l10n_pl_edi_session_id',
  'l10n_pl_edi_header',
] as const;

/** button_draft's filter (account_move.py:561-562): Polish and rejected only. */
export function shouldResetKsefFields(input: {
  readonly countryCode: string | null;
  readonly status: KsefMoveStatus | null;
}): boolean {
  return input.countryCode === 'PL' && input.status === 'rejected';
}

/**
 * _compute_show_reset_to_draft_button (account_move.py:573-583): a sent or
 * accepted KSeF invoice cannot be reset to draft.
 */
export function showResetToDraft(status: KsefMoveStatus | null, current: boolean): boolean {
  return status !== 'sent' && status !== 'accepted' && current;
}

/** _get_fields_to_detach (account_move.py:585-588): the binary KSeF fields. */
export const KSEF_DETACH_FIELDS = ['l10n_pl_edi_attachment_file', 'l10n_pl_edi_upo_file'] as const;
