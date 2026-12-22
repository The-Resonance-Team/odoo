// Pure Flow 10 move-state decisions of Odoo 20 l10n_fr_pdp.
// Source: odoo-old/addons/l10n_fr_pdp/models/account_move.py:393-418,455-480,494-520,521-554,567-579

import type { CalendarDate } from './dates';
import type { MoveFlowState } from './flow';
import { FLOW_SENT_STATES } from './status-codes';

/** _compute_l10n_fr_pdp_last_flow_id's create condition (account_move.py:419-440). */
export function needsOpenFlow(input: {
  readonly lastFlowState: string | null | undefined;
  readonly anyMoveNotSentInFlow: boolean;
}): boolean {
  return (
    !input.lastFlowState ||
    (FLOW_SENT_STATES.includes(input.lastFlowState) && input.anyMoveNotSentInFlow)
  );
}

/** _compute_l10n_fr_pdp_status (account_move.py:455-480). */
export function getMoveFlowStatus(input: {
  readonly state: string;
  readonly reportType: 'transaction' | 'payment' | null;
  readonly hasError: boolean;
  readonly lastFlow?: { readonly state: string; readonly periodEnd: CalendarDate } | null;
  readonly today: CalendarDate;
}): string | null {
  if (input.state === 'draft') {
    return null;
  }
  if (!input.reportType) {
    return 'out_of_scope';
  }
  if (input.hasError) {
    return 'error';
  }
  if (!input.lastFlow) {
    return null;
  }
  if (input.lastFlow.periodEnd >= input.today) {
    return 'pending';
  }
  return input.lastFlow.state;
}

/** _l10n_fr_pdp_get_matched_transactions (account_move.py:567-579). */
export function getMatchedTransactions(
  move: MoveFlowState,
  reconciledMoves: readonly MoveFlowState[],
): readonly MoveFlowState[] | null {
  if (move.moveType !== 'entry') {
    return null;
  }
  return reconciledMoves.filter(
    (candidate) =>
      !candidate.pdpIsSent &&
      candidate.reportType === 'transaction' &&
      (candidate.isDownpayment || candidate.hasOnPaymentTax),
  );
}

/** _compute_l10n_fr_pdp_flow_10_operation_type (account_move.py:494-520). */
export function getFlow10OperationType(input: {
  readonly state: string;
  readonly f10Enabled: boolean;
  readonly matchedTransactions: readonly MoveFlowState[];
  readonly isPurchase: boolean;
  readonly isSale: boolean;
}): 'purchase' | 'sale' | null {
  if (input.state === 'draft' || !input.f10Enabled) {
    return null;
  }
  const target = input.matchedTransactions.length ? input.matchedTransactions[0] : null;
  const targetIsPurchase = target ? Boolean(target.isPurchase) : input.isPurchase;
  const targetIsSale = target ? Boolean(target.isSale) : input.isSale;
  if (targetIsPurchase) {
    return 'purchase';
  }
  if (targetIsSale) {
    return 'sale';
  }
  return null;
}

export interface ReportTypeDecision {
  readonly reportType: 'transaction' | 'payment' | null;
  readonly needsRectificativeFlow: boolean;
}

/** _compute_l10n_fr_pdp_flow_10_report_type (account_move.py:521-554). */
export function getFlow10ReportType(input: {
  readonly state: string;
  readonly pdpIsSent: boolean;
  readonly sentInFlowIds: boolean;
  readonly currentReportType: 'transaction' | 'payment' | null;
  readonly f10Enabled: boolean;
  readonly flow10StartDate: CalendarDate | null | undefined;
  readonly date: CalendarDate;
  readonly transactionType: 'b2c' | 'b2bi' | null;
  readonly isExemptFromReporting: boolean;
  readonly isPurchase: boolean;
  readonly isSale: boolean;
  readonly moveType: string;
  readonly matchedTransactions: readonly MoveFlowState[];
}): ReportTypeDecision {
  if (input.state !== 'draft' && input.pdpIsSent) {
    return {
      reportType: null,
      needsRectificativeFlow: Boolean(input.sentInFlowIds && input.currentReportType),
    };
  }
  if (
    input.state === 'draft' ||
    !input.f10Enabled ||
    !input.flow10StartDate ||
    input.date < input.flow10StartDate ||
    !input.transactionType ||
    input.isExemptFromReporting
  ) {
    return { reportType: null, needsRectificativeFlow: false };
  }
  if (input.isPurchase || input.isSale) {
    return { reportType: 'transaction', needsRectificativeFlow: false };
  }
  if (input.moveType === 'entry') {
    if (input.matchedTransactions.length) {
      return { reportType: 'payment', needsRectificativeFlow: false };
    }
    return {
      reportType: null,
      needsRectificativeFlow: Boolean(input.sentInFlowIds && input.currentReportType),
    };
  }
  return { reportType: null, needsRectificativeFlow: false };
}

/** button_cancel's response status (account_move.py:393-406). */
export function getCancelResponseStatus(
  moveTypes: readonly string[],
): 'cancelled' | 'refused' | null {
  const allSale = moveTypes.length > 0 && moveTypes.every((moveType) => isSaleType(moveType));
  const allPurchase =
    moveTypes.length > 0 && moveTypes.every((moveType) => isPurchaseType(moveType));
  if (allSale) {
    return 'cancelled';
  }
  if (allPurchase) {
    return 'refused';
  }
  return null;
}

// account.move.get_sale_types/get_purchase_types, receipts included.
function isSaleType(moveType: string): boolean {
  return ['out_invoice', 'out_refund', 'out_receipt'].includes(moveType);
}

function isPurchaseType(moveType: string): boolean {
  return ['in_invoice', 'in_refund', 'in_receipt'].includes(moveType);
}

/** _compute_pdp_uses_pdp (account_move.py:197-202). */
export function computePdpUsesPdp(proxyType: string | null | undefined): boolean {
  return proxyType === 'pdp';
}

/** _compute_pdp_is_sent (account_move.py:202-206). */
export function computePdpIsSent(peppolIsSent: boolean, pdpUsesPdp: boolean): boolean {
  return peppolIsSent && pdpUsesPdp;
}

/** _compute_pdp_can_send_response (account_move.py:178-187). */
export function canSendPdpResponse(input: {
  readonly hasPeppolMessageUuid: boolean;
  readonly peppolIsSent: boolean;
  readonly partnerIsPdp: boolean;
}): boolean {
  return input.hasPeppolMessageUuid && input.peppolIsSent && input.partnerIsPdp;
}

/** _compute_peppol_can_send_response (account_move.py:187-197): one channel only. */
export function peppolCanSendResponse(baseCanSend: boolean, pdpCanSend: boolean): boolean {
  return baseCanSend && !pdpCanSend;
}

/** _compute_show_reset_to_draft_button (account_move.py:124-134): hide it for sent sale documents. */
export function showResetToDraft(input: {
  readonly baseValue: boolean;
  readonly pdpIsSent: boolean;
  readonly isSaleDocument: boolean;
}): boolean {
  return input.pdpIsSent && input.isSaleDocument ? false : input.baseValue;
}

/** _pdp_get_payment_date (account_move.py:212-217): the latest reconciled AML date. */
export function getPaymentDate(reconciledDates: readonly CalendarDate[]): CalendarDate | null {
  if (!reconciledDates.length) {
    return null;
  }
  return reconciledDates.reduce((latest, date) => (date > latest ? date : latest));
}

/** _pdp_get_paid_amount (account_move.py:218-221). */
export function getPaidAmount(
  directionSign: number,
  reconciledBalances: readonly number[],
): number {
  return directionSign * reconciledBalances.reduce((total, balance) => total + balance, 0);
}

/** _compute_l10n_fr_pdp_has_error (account_move.py:481-493). */
export function hasPdpError(firstError: string | null | undefined): boolean {
  return Boolean(firstError);
}

/** _l10n_fr_pdp_get_referenced_documents (account_move.py:683-689). */
export function getReferencedDocumentIds(
  reversedEntryId: number | null | undefined,
  debitOriginId: number | null | undefined,
): number[] {
  const ids: number[] = [];
  if (reversedEntryId) {
    ids.push(reversedEntryId);
  }
  if (debitOriginId) {
    ids.push(debitOriginId);
  }
  return ids;
}
