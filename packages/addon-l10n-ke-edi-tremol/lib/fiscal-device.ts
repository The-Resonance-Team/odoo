/**
 * The fiscal-device state of one move, as plain values. The Odoo recordset
 * fields are account_move.py:32-36; `oscuActive` is
 * `company_id.l10n_ke_oscu_is_active` (l10n_ke/models/res_company.py:8-17).
 */
export interface KeFiscalDeviceMove {
  readonly name: string;
  readonly countryCode: string | null;
  readonly state: string;
  readonly moveType: string;
  readonly qrCode: string | null;
  readonly oscuActive: boolean;
  readonly cuInvoiceNumber: string | null;
  readonly cuSerialNumber: string | null;
  readonly cuDatetime: string | Date | null;
}

/**
 * `_compute_l10n_ke_cu_show_send_button`
 * (l10n_ke_edi_tremol/models/account_move.py:38-47): a Kenyan posted invoice or
 * credit note without a CU QR code, when the company is not on OSCU.
 */
export function showKeSendButton(move: KeFiscalDeviceMove): boolean {
  return (
    move.countryCode === 'KE' &&
    !move.qrCode &&
    move.state === 'posted' &&
    (move.moveType === 'out_invoice' || move.moveType === 'out_refund') &&
    !move.oscuActive
  );
}

/**
 * `_l10n_ke_fiscal_device_details_filled`
 * (l10n_ke_edi_tremol/models/account_move.py:111-122): an OSCU company never
 * blocks on device details; otherwise the move must be Kenyan and carry the
 * CU invoice number, serial number, QR code and signing datetime.
 */
export function isKeFiscalDeviceDetailsFilled(move: KeFiscalDeviceMove): boolean {
  if (move.oscuActive) return true;
  return Boolean(
    move.countryCode === 'KE' &&
    move.cuInvoiceNumber &&
    move.cuSerialNumber &&
    move.qrCode &&
    move.cuDatetime,
  );
}

/**
 * The `_get_l10n_ke_edi_tremol_warning_moves` filter
 * (l10n_ke_edi_tremol/models/account_move_send.py:7-9): Kenyan moves whose
 * fiscal-device details are not filled.
 */
export function isKeSendWarningMove(move: KeFiscalDeviceMove): boolean {
  return move.countryCode === 'KE' && !isKeFiscalDeviceDetailsFilled(move);
}
