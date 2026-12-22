/**
 * ECPay values of the reversal wizard and the allowance agreement page.
 *
 * l10n_tw_edi_ecpay/wizard/account_move_reversal.py, the cancel wizard guard
 * and controllers/main.py:12-19. The wizard records, the invalidate call and
 * the ORM writes stay with the caller.
 */

export interface ReversalMoveValues {
  readonly l10n_tw_edi_ecpay_invoice_id?: string | false;
  readonly l10n_tw_edi_invoice_create_date?: Date | false;
  readonly l10n_tw_edi_refund_agreement_type?: string | false;
  readonly l10n_tw_edi_allowance_notify_way?: string | false;
  readonly l10n_tw_edi_invalidate_reason?: string | false;
}

/**
 * wizard/account_move_reversal.py:20-25 `_compute_from_moves`: the ECPay
 * invoice number and B2B flag only exist for a single selected move.
 */
export function computeFromMoves(
  moves: readonly { readonly ecpayInvoiceId?: string | false; readonly isB2b?: boolean }[],
): { readonly l10n_tw_edi_ecpay_invoice_id: string | false; readonly l10n_tw_edi_is_b2b: boolean } {
  const only = moves.length === 1 ? moves[0] : undefined;
  return {
    l10n_tw_edi_ecpay_invoice_id: only?.ecpayInvoiceId || false,
    l10n_tw_edi_is_b2b: only?.isB2b || false,
  };
}

/** wizard/account_move_reversal.py:27-36 `_prepare_default_reversal`. */
export function prepareDefaultReversalValues(input: {
  readonly move: {
    readonly ecpayInvoiceId?: string | false;
    readonly invoiceCreateDate?: Date | false;
  };
  readonly refundAgreementType?: string | false;
  readonly allowanceNotifyWay?: string | false;
  readonly reason?: string | false;
}): ReversalMoveValues {
  return {
    l10n_tw_edi_ecpay_invoice_id: input.move.ecpayInvoiceId ?? false,
    l10n_tw_edi_invoice_create_date: input.move.invoiceCreateDate ?? false,
    l10n_tw_edi_refund_agreement_type: input.refundAgreementType ?? false,
    l10n_tw_edi_allowance_notify_way: input.allowanceNotifyWay ?? false,
    l10n_tw_edi_invalidate_reason: input.reason ?? false,
  };
}

export interface InvalidationPlanEntry {
  readonly ecpayInvoiceId: string;
  readonly l10n_tw_edi_invalidate_reason: string | false;
}

/**
 * wizard/account_move_reversal.py:38-44 `reverse_moves(is_modify=True)`: every
 * selected move that was sent gets the wizard reason and is invalidated.
 * The invalidation call itself is out of scope.
 */
export function planModifyInvalidation(
  moves: readonly { readonly ecpayInvoiceId?: string | false }[],
  isModify: boolean,
  reason?: string | false,
): readonly InvalidationPlanEntry[] {
  if (!isModify) {
    return [];
  }
  return moves
    .filter((move) => move.ecpayInvoiceId)
    .map((move) => ({
      ecpayInvoiceId: move.ecpayInvoiceId as string,
      l10n_tw_edi_invalidate_reason: reason ?? false,
    }));
}

/** wizard/l10n_tw_edi_invoice_cancel.py:22-26: a blank reason is refused. */
export function checkCancelReason(reason: string): string | null {
  if (!reason.trim()) {
    return 'You must provide a reason for canceling the invoice.';
  }
  return null;
}

/**
 * controllers/main.py:17-18 `agreed_invoice_allowance`: the customer's answer
 * to the allowance e-mail sets the refund state.
 */
export function agreementState(rtnCode: string): 'agreed' | 'disagreed' {
  return rtnCode === '1' ? 'agreed' : 'disagreed';
}
