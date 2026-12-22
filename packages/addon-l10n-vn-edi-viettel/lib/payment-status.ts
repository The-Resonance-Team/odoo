// Pure port of the SInvoice payment-status decisions of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
//   AccountMove.action_l10n_vn_edi_update_payment_status :284-334
// (Odoo 20 @ 67611077d3ee).
// The API session, the company lock and the ORM writes stay in the caller.

export type SinvoicePaymentStatus = 'unpaid' | 'paid';

export interface InvoiceLookup {
  readonly result?: readonly { readonly status?: string }[];
}

/**
 * The status mapping of action_l10n_vn_edi_update_payment_status
 * (account_move.py:303-306): only the exact SInvoice text 'Chưa thanh toán'
 * means unpaid; any other returned status means paid. Without a lookup result
 * Odoo keeps its 'unpaid' default.
 */
export function sinvoicePaymentStatus(lookup: InvoiceLookup | null): SinvoicePaymentStatus {
  const data = lookup?.result?.[0];
  if (!data) {
    return 'unpaid';
  }
  return data.status === 'Chưa thanh toán' ? 'unpaid' : 'paid';
}

export type PaymentStatusAction = 'update' | 'cancel' | 'none';

/**
 * The action decision of action_l10n_vn_edi_update_payment_status
 * (account_move.py:312-321): mark the SInvoice invoice paid when Odoo is
 * in_payment/paid and SInvoice is unpaid, cancel that status in the opposite
 * case, and do nothing when both sides already agree.
 */
export function planPaymentStatusSync(input: {
  readonly odooPaymentState: string;
  readonly sinvoiceStatus: SinvoicePaymentStatus;
}): PaymentStatusAction {
  const odooPaid = input.odooPaymentState === 'in_payment' || input.odooPaymentState === 'paid';
  if (odooPaid && input.sinvoiceStatus === 'unpaid') {
    return 'update';
  }
  if (!odooPaid && input.sinvoiceStatus === 'paid') {
    return 'cancel';
  }
  return 'none';
}
