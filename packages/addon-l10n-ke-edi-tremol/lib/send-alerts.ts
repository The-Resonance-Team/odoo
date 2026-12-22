import {
  isKeFiscalDeviceDetailsFilled,
  isKeSendWarningMove,
  type KeFiscalDeviceMove,
} from './fiscal-device';

/** Alert key added by `_get_alerts` (account_move_send.py:26). */
export const KE_SEND_WARNING_ALERT_KEY = 'l10n_ke_edi_tremol_warning_moves';

/** `_get_l10n_ke_edi_tremol_warning_moves` (account_move_send.py:7-9). */
export function keSendWarningMoves(moves: readonly KeFiscalDeviceMove[]): KeFiscalDeviceMove[] {
  return moves.filter(isKeSendWarningMove);
}

/**
 * `_get_l10n_ke_edi_tremol_warning_message` (account_move_send.py:11-16):
 * the header and every warning move name, newline separated.
 */
export function keSendWarningMessage(moves: readonly KeFiscalDeviceMove[]): string {
  return [
    'The following documents have no details related to the fiscal device.',
    ...moves.map((move) => move.name),
  ].join('\n');
}

/** The KE part of `_get_alerts` (account_move_send.py:22-31). */
export interface KeSendAlert {
  readonly key: typeof KE_SEND_WARNING_ALERT_KEY;
  readonly message: string;
  readonly actionText: string;
  /** `_get_records_action(name=...)` is ORM; only its name is represented. */
  readonly actionName: string;
}

/**
 * `_get_alerts` KE extension (account_move_send.py:22-31): no alert when no
 * move is missing device details, otherwise the warning alert descriptor. The
 * action record itself is not built here.
 */
export function keSendAlert(moves: readonly KeFiscalDeviceMove[]): KeSendAlert | null {
  const warningMoves = keSendWarningMoves(moves);
  if (warningMoves.length === 0) return null;
  return {
    key: KE_SEND_WARNING_ALERT_KEY,
    message: keSendWarningMessage(warningMoves),
    actionText: 'View Invoice(s)',
    actionName: 'Check Invoice(s)',
  };
}

/** `invoice_data['error']` set by the PDF render hook (account_move_send.py:37-45). */
export interface KeInvoiceRenderError {
  readonly errorTitle: string;
}

/**
 * `_hook_invoice_document_before_pdf_report_render` KE extension
 * (account_move_send.py:37-45): a Kenyan invoice without fiscal-device details
 * is rendered as a proforma, flagged with this error.
 */
export function keInvoiceRenderError(move: KeFiscalDeviceMove): KeInvoiceRenderError | null {
  if (move.countryCode !== 'KE' || isKeFiscalDeviceDetailsFilled(move)) return null;
  return {
    errorTitle:
      'This document does not have details related to the fiscal device, a proforma invoice will be used.',
  };
}

/**
 * The guard of `action_send_and_print` (wizard/account_move_send_wizard.py:8-14):
 * with no fallback allowed, a warning move blocks Send & Print with the
 * warning message; null means continue.
 */
export function keSendAndPrintBlockMessage(
  moves: readonly KeFiscalDeviceMove[],
  allowFallbackPdf: boolean,
): string | null {
  if (allowFallbackPdf) return null;
  const warningMoves = keSendWarningMoves(moves);
  return warningMoves.length > 0 ? keSendWarningMessage(warningMoves) : null;
}
