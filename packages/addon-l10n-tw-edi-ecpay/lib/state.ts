/**
 * ECPay state and button decisions on account.move.
 *
 * l10n_tw_edi_ecpay/models/account_move.py:170-262 and :841-856.
 */

export interface EcpayCancelAction {
  readonly name: 'Cancel Ecpay Invoice';
  readonly type: 'ir.actions.act_window';
  readonly view_type: 'form';
  readonly view_mode: 'form';
  readonly res_model: 'l10n_tw_edi.invoice.cancel';
  readonly target: 'new';
  readonly context: { readonly default_invoice_id: number };
}

export interface EcpayPrintAction {
  readonly name: 'Print Ecpay Invoice';
  readonly type: 'ir.actions.act_window';
  readonly view_type: 'form';
  readonly view_mode: 'form';
  readonly res_model: 'l10n_tw_edi.invoice.print';
  readonly target: 'new';
  readonly context: { readonly default_invoice_id: number };
}

/**
 * account_move.py:175-182 `_compute_show_reset_to_draft_button`: a sent,
 * non-invalid invoice and a refund with a refund state hide the button.
 */
export function computeShowResetToDraft(
  baseValue: boolean,
  move: {
    readonly moveType: string;
    readonly ediState?: string | false;
    readonly refundState?: string | false;
  },
): boolean {
  let value = baseValue;
  if (move.moveType === 'out_invoice' && move.ediState && move.ediState !== 'invalid') {
    value = false;
  }
  if (move.moveType === 'out_refund' && move.refundState) {
    value = false;
  }
  return value;
}

/** account_move.py:184-186 `_need_cancel_request`: base need or an issued invoice. */
export function computeNeedCancelRequest(baseValue: boolean, ediState?: string | false): boolean {
  return baseValue || ediState === 'invoiced' || ediState === 'valid';
}

/**
 * account_move.py:188-202 `button_request_cancel`: the ECPay cancel wizard
 * action when the invoice was issued, otherwise Odoo falls back to super()
 * (null here).
 */
export function cancelRequestAction(input: {
  readonly id: number;
  readonly ediState?: string | false;
  readonly baseNeedCancelRequest: boolean;
}): EcpayCancelAction | null {
  const needCancel = computeNeedCancelRequest(input.baseNeedCancelRequest, input.ediState);
  if (needCancel && (input.ediState === 'invoiced' || input.ediState === 'valid')) {
    return {
      name: 'Cancel Ecpay Invoice',
      type: 'ir.actions.act_window',
      view_type: 'form',
      view_mode: 'form',
      res_model: 'l10n_tw_edi.invoice.cancel',
      target: 'new',
      context: { default_invoice_id: input.id },
    };
  }
  return null;
}

export interface DraftResetValues {
  l10n_tw_edi_related_number: false;
  l10n_tw_edi_state: false;
  l10n_tw_edi_ecpay_invoice_id: false;
  l10n_tw_edi_invoice_create_date: false;
  l10n_tw_edi_invalidate_reason: false;
}

export interface DraftResetPlan {
  readonly values: DraftResetValues | null;
  readonly unlinkFileAttachment: boolean;
}

/**
 * account_move.py:204-220 `button_draft`: a cancelled, invalidated invoice
 * clears the ECPay fields and unlinks its JSON attachment. The ORM write and
 * unlink are the caller's.
 */
export function draftResetPlan(move: {
  readonly dbState: string;
  readonly ediState?: string | false;
}): DraftResetPlan {
  if (move.dbState !== 'cancel' || move.ediState !== 'invalid') {
    return { values: null, unlinkFileAttachment: false };
  }
  return {
    values: {
      l10n_tw_edi_related_number: false,
      l10n_tw_edi_state: false,
      l10n_tw_edi_ecpay_invoice_id: false,
      l10n_tw_edi_invoice_create_date: false,
      l10n_tw_edi_invalidate_reason: false,
    },
    unlinkFileAttachment: true,
  };
}

/** Returns false when Odoo would assign the field, undefined when it leaves it. */
export function computeIsPrint(input: {
  readonly loveCode?: string | false;
  readonly carrierType?: string | number | false;
  readonly partnerVat?: string | false;
}): false | undefined {
  // Odoo compares the stored selection string with the integers [1, 2]
  // (account_move.py:225): "1" in [1, 2] is false in Python, so only a caller
  // that really passes a number matches. Kept as-is.
  if (
    input.loveCode ||
    (input.partnerVat && (input.carrierType === 1 || input.carrierType === 2))
  ) {
    return false;
  }
  return undefined;
}

/** account_move.py:228-232 `_compute_love_code`; undefined means "keep". */
export function computeLoveCode(input: {
  readonly isPrint?: boolean;
  readonly carrierType?: string | false;
  readonly partnerVat?: string | false;
}): false | undefined {
  if (input.isPrint || input.carrierType || input.partnerVat) {
    return false;
  }
  return undefined;
}

export interface CarrierInfoValues {
  readonly carrierType: false;
  readonly carrierNumber: false;
  readonly carrierNumber2: false;
}

/** account_move.py:234-240 `_compute_carrier_info`; undefined means "keep". */
export function computeCarrierInfo(input: {
  readonly isPrint?: boolean;
  readonly loveCode?: string | false;
}): CarrierInfoValues | undefined {
  if (input.isPrint || input.loveCode) {
    return { carrierType: false, carrierNumber: false, carrierNumber2: false };
  }
  return undefined;
}

/** account_move.py:257-262 `_compute_l10n_tw_edi_is_b2b`. */
export function computeIsB2b(commercialPartnerIsCompany: boolean): boolean {
  return commercialPartnerIsCompany;
}

/**
 * account_move.py:841-856 `_l10n_tw_edi_print_invoice`: an invoice that was
 * sent, is not invalid and is printable (print flag or B2B) opens the print
 * wizard; anything else is Odoo's UserError message.
 */
export function printInvoiceGuard(input: {
  readonly id: number;
  readonly ediState?: string | false;
  readonly ecpayInvoiceId?: string | false;
  readonly isPrint?: boolean;
  readonly isB2b?: boolean;
}): { readonly error: string } | { readonly action: EcpayPrintAction } {
  if (
    !(input.ediState === 'invoiced' || input.ediState === 'valid') ||
    !input.ecpayInvoiceId ||
    !(input.isPrint || input.isB2b)
  ) {
    return {
      error:
        'You cannot print an invoice that was not sent to Ecpay, without the print flag, or that is invalid.',
    };
  }
  return {
    action: {
      name: 'Print Ecpay Invoice',
      type: 'ir.actions.act_window',
      view_type: 'form',
      view_mode: 'form',
      res_model: 'l10n_tw_edi.invoice.print',
      target: 'new',
      context: { default_invoice_id: input.id },
    },
  };
}
