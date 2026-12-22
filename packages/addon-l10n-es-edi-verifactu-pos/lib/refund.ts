// Refund reasons of POS orders and the ticket-screen refund decision.
import type { RefundReason } from './types';

/** One refund reason as exposed by the selection. */
export interface RefundReasonOption {
  readonly value: RefundReason;
  readonly name: string;
}

/**
 * `_l10n_es_refund_reason_selection` (l10n_es/models/account_move.py:168-177), reused by
 * `pos.order` (l10n_es_edi_verifactu_pos/models/pos_order.py:53-55) and loaded into the POS
 * config (l10n_es_edi_verifactu_pos/models/pos_config.py:17-20). Translations are not
 * ported: these are the English source strings.
 */
export const REFUND_REASONS: readonly RefundReasonOption[] = Object.freeze([
  { value: 'R1', name: 'R1: Art. 80.1, 80.2, 80.6 and rights founded error' },
  { value: 'R2', name: 'R2: Art. 80.3' },
  { value: 'R3', name: 'R3: Art. 80.4' },
  { value: 'R4', name: 'R4: Art. 80 - other' },
  { value: 'R5', name: 'R5: Corrective invoice for simplified invoices' },
]);

/**
 * `_load_pos_data_read` mapping of the refund reasons
 * (l10n_es_edi_verifactu_pos/models/pos_config.py:16-20): a list of `{ value, name }`.
 */
export function refundReasonTypes(
  reasons: readonly RefundReasonOption[] = REFUND_REASONS,
): Array<{ value: RefundReason; name: string }> {
  return reasons.map(({ value, name }) => ({ value, name }));
}

/**
 * Default state of the refund reason popup
 * (l10n_es_edi_verifactu_pos/static/src/app/components/popups/add_verifactu_refund_reason_popup/add_verifactu_refund_reason_popup.js:16-21):
 * the order's current reason, or R4.
 */
export function popupDefaultRefundReason(currentReason: RefundReason | null): RefundReason {
  return currentReason ?? 'R4';
}

/**
 * The popup payload applied by the ticket screen
 * (l10n_es_edi_verifactu_pos/static/src/app/screens/ticket_screen/ticket_screen.js:14-19):
 * the selected reason, or `null` when the popup was dismissed and nothing is set.
 */
export function refundReasonFromPopupPayload(
  payload: {
    readonly l10n_es_invoice_type: RefundReason;
  } | null,
): RefundReason | null {
  return payload?.l10n_es_invoice_type ?? null;
}

/** What the ticket screen does before creating a refund. */
export type RefundInfoDecision =
  | { readonly action: 'none' }
  | { readonly action: 'set_reason'; readonly reason: RefundReason }
  | { readonly action: 'popup'; readonly defaultReason: RefundReason };

/**
 * `addAdditionalRefundInfo` (l10n_es_edi_verifactu_pos/static/src/app/screens/ticket_screen/ticket_screen.js:7-23):
 * without Veri*Factu nothing happens; a refund of a non-invoiced order (a simplified
 * invoice) is always R5; an invoiced order asks for the reason in the popup, whose payload
 * then sets it.
 */
export function refundInfoDecision(input: {
  readonly verifactuRequired: boolean;
  readonly orderToInvoice: boolean;
  readonly currentReason: RefundReason | null;
}): RefundInfoDecision {
  if (!input.verifactuRequired) return { action: 'none' };
  if (!input.orderToInvoice) return { action: 'set_reason', reason: 'R5' };
  return { action: 'popup', defaultReason: popupDefaultRefundReason(input.currentReason) };
}
