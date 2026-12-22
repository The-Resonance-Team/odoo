import { serializeLineMessages, type KeLinesMessagesInput } from './line-messages';
import { serializeOpenInvoice, type KeOpenInvoiceInput } from './open-invoice-message';

/** Command: close fiscal receipt (account_move.py:252). */
export const KE_CLOSE_RECEIPT = 0x38;
/** Command: read date and time (account_move.py:254). */
export const KE_READ_DATETIME = 0x68;

export interface KeCuMessagesInput extends KeOpenInvoiceInput, KeLinesMessagesInput {}

/**
 * `_l10n_ke_get_cu_messages`
 * (l10n_ke_edi_tremol/models/account_move.py:244-256): open the fiscal record,
 * add every sale line, close the receipt and read the device date/time.
 */
export function serializeCuMessages(input: KeCuMessagesInput): Uint8Array[] {
  return [
    serializeOpenInvoice(input),
    ...serializeLineMessages(input),
    Uint8Array.of(KE_CLOSE_RECEIPT),
    Uint8Array.of(KE_READ_DATETIME),
  ];
}
