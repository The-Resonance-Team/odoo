// Pure port of the Jordan POS receipt and UI decisions.
// Source: odoo-old/addons/l10n_jo_edi_pos (Odoo 20 @ 67611077d3ee):
//   receipt/pos_order_receipt.py:9-16 and receipt/pos_order_receipt.xml:4-23
//   static/src/overrides/models/pos_order.js:5-9
//   static/src/overrides/app/utils/generate_printer_data.js:8-16
//   static/src/overrides/models/invoice_button.js:6-22
//   static/src/overrides/screens/ticket_screen.js:6-34
//   static/src/overrides/models/feedback_screen.js:7-29
// plus point_of_sale/static/src/utils.js:81-83 (qrCodeSrc).

/**
 * qrCodeSrc (point_of_sale/static/src/utils.js:81-83): the barcode report URL
 * of a value, 200x200 by default. An unset JS Char is false, which encodes as
 * 'false' through the template string, exactly like Odoo.
 */
export function joPosQrCodeSrc(
  qr: string | false | null | undefined,
  options: { readonly size?: number } = {},
): string {
  const size = options.size ?? 200;
  return `/report/barcode/QR/${encodeURIComponent(String(qr))}?width=${size}&height=${size}`;
}

/**
 * order_receipt_generate_data (receipt/pos_order_receipt.py:9-16) and
 * generateData (generate_printer_data.js:8-16): only a Jordan company adds the
 * JoFotara QR to the receipt extra data; other companies keep their data
 * untouched (null here).
 */
export function joPosReceiptQr(
  countryCode: string | null,
  qr: string | false | null,
): string | null {
  return countryCode === 'JO' ? joPosQrCodeSrc(qr) : null;
}

/**
 * Receipt header notices (receipt/pos_order_receipt.xml:5-8): a demo order
 * says so, and an enabled order without a QR has no fiscal value. The first
 * matching line wins.
 */
export function joPosReceiptHeader(input: {
  readonly state: string | null;
  readonly enabled: boolean;
  readonly qr: string | null;
}): string | null {
  if (input.state === 'demo') {
    return 'THIS IS A DEMO RECEIPT';
  }
  if (input.enabled && !input.qr) {
    return 'RECEIPT WITHOUT FISCAL VALUE';
  }
  return null;
}

/**
 * InvoiceButton.click guard (invoice_button.js:6-22): with JoFotara enabled,
 * invoicing is blocked until the order was sent (or demo-sent).
 */
export function joPosInvoiceButtonBlocked(input: {
  readonly enabled: boolean;
  readonly state: string | null;
}): boolean {
  return input.enabled && !['sent', 'demo'].includes(input.state ?? '');
}

/** The warning dialog of the blocked invoice button (invoice_button.js:12-18). */
export const JO_POS_INVOICE_WARNING = {
  title: 'Odoo Warning',
  message:
    'Please synchronize this order with JoFotara first by clicking on Details > JoFotara (Jordan)',
} as const;

/** TicketScreen.showJoEdiStatus (ticket_screen.js:6-8): the status column follows the company switch. */
export function joPosShowEdiStatus(enabled: boolean): boolean {
  return enabled;
}

/** TicketScreen.joEdiStatus (ticket_screen.js:9-21): the state labels; other states show nothing. */
export function joPosTicketStatus(state: string | null): string {
  switch (state) {
    case 'to_send':
      return 'To Send';
    case 'sent':
      return 'Sent';
    case 'demo':
      return 'Sent (Demo)';
    default:
      return '';
  }
}

/** TicketScreen.addAdditionalRefundInfo (ticket_screen.js:23-33): Jordan refunds ask for a reason. */
export function joPosShouldAskReturnReason(countryCode: string | null): boolean {
  return countryCode === 'JO';
}

/** TicketScreen.addAdditionalRefundInfo (ticket_screen.js:27-30): only a non-empty answer is written. */
export function joPosReturnReason(payload: string | null): string | null {
  return payload || null;
}

/**
 * FeedbackScreen setup (feedback_screen.js:7-29): once loading finished, an
 * order error opens the JoFotara alert with the stuck-receipt explanation.
 * Returns the alert body, or null when no alert is shown.
 */
export function joPosFeedbackError(input: {
  readonly loading: boolean;
  readonly error: string | null;
}): string | null {
  if (input.loading || !input.error) {
    return null;
  }
  return (
    'The receipt is stuck due to an Error.\n' +
    'To send it, go to Orders > Select the Order > Details > JoFotara or Backend > Orders > Select the Order > JoFotara.\n\n' +
    'Error message:\n' +
    input.error
  );
}
