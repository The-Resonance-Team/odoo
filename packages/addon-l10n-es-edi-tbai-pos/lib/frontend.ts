// Pure decisions of the POS web-client patches that TicketBAI adds.
// Sources under odoo-old/addons/l10n_es_edi_tbai_pos/static/src/app/.

import type { PosReceiptImageData } from './receipt';

/**
 * `PosOrder.waitForPushOrder` (models/order.js:6-10): a TicketBAI company
 * always waits for the order push, otherwise the super decision stands.
 */
export function waitForPushOrder<T>(isTbaiEnabled: boolean, superValue: T): true | T {
  return isTbaiEnabled ? true : superValue;
}

/**
 * `afterOrderValidation` (utils/order_payment_validation.js:7-17): only a
 * TicketBAI company fetches the order's TicketBAI QR over RPC. The RPC itself
 * is the boundary.
 */
export function fetchQrAfterValidation(isTbaiEnabled: boolean): boolean {
  return isTbaiEnabled;
}

/**
 * The `uiState.l10n_es_pos_tbai_qrsrc` assignment of `afterOrderValidation`
 * (order_payment_validation.js:10-15): the fetched URL, or nothing when the
 * company is not TicketBAI-enabled.
 */
export function validationQrSrc(input: {
  readonly isTbaiEnabled: boolean;
  readonly qrUrl: string;
}): string | null {
  return input.isTbaiEnabled ? input.qrUrl : null;
}

/** The popup state that `addAdditionalRefundInfo` reads (ticket_screen.js:14-23). */
export interface TbaiRefundReasonPayload {
  readonly l10n_es_invoice_type: string | false | null;
}

/** The write `addAdditionalRefundInfo` performs on the destination order. */
export interface TbaiRefundReasonWrite {
  readonly l10n_es_invoice_type: string | false | null;
  readonly to_invoice: true;
}

/**
 * `TicketScreen.addAdditionalRefundInfo`
 * (screens/ticket_screen/ticket_screen.js:11-29): when TicketBAI is enabled
 * and the refunded order was invoiced, the popup is shown and a confirmed
 * payload sets the refund reason and forces invoicing on the destination
 * order. The popup and its dialog service are the UI boundary; `null` means
 * nothing is written.
 */
export function refundReasonWrite(input: {
  readonly isTbaiEnabled: boolean;
  readonly orderHasAccountMove: boolean;
  readonly popupPayload: TbaiRefundReasonPayload | null;
}): TbaiRefundReasonWrite | null {
  if (!input.isTbaiEnabled || !input.orderHasAccountMove || !input.popupPayload) return null;
  return {
    l10n_es_invoice_type: input.popupPayload.l10n_es_invoice_type,
    to_invoice: true,
  };
}

/**
 * `TicketScreen.print` (ticket_screen.js:30-44): the QR is fetched only for a
 * TicketBAI company, a saved order (numeric id) and a missing cached source.
 */
export function printQrFetchNeeded(input: {
  readonly isTbaiEnabled: boolean;
  readonly orderIdIsNumber: boolean;
  readonly hasQrSrc: boolean;
}): boolean {
  return input.isTbaiEnabled && input.orderIdIsNumber && !input.hasQrSrc;
}

/**
 * `GeneratePrinterData.generateReceiptData`
 * (utils/printer/generate_printer_data.js:10-22): a cached TicketBAI URL is
 * rendered into the receipt image under `l10n_es_pos_tbai_qrsrc`. The QR
 * rendering (`generateQrCode`) is the boundary: the caller passes the
 * rendered data URL. Odoo mutates `data`; this returns a copy.
 */
export function printerDataWithTbaiQr<T extends PosReceiptImageData>(
  data: T,
  qrUrl: string | null | undefined,
  qrCodeDataUrl: string,
): T {
  if (!qrUrl) return data;
  return { ...data, image: { ...data.image, l10n_es_pos_tbai_qrsrc: qrCodeDataUrl } };
}

/**
 * The initial popup state
 * (components/popups/add_tbai_refund_reason_popup/add_tbai_refund_reason_popup.js:24-30):
 * the order's current reason or `R1`.
 */
export function refundReasonPopupDefault(current: string | false | null | undefined): string {
  return current || 'R1';
}

/**
 * `confirm` (add_tbai_refund_reason_popup.js:31-34): the payload is the popup
 * state, a `l10n_es_invoice_type` value.
 */
export function refundReasonPopupPayload(state: { readonly l10n_es_invoice_type: string }): {
  readonly l10n_es_invoice_type: string;
} {
  return { l10n_es_invoice_type: state.l10n_es_invoice_type };
}
