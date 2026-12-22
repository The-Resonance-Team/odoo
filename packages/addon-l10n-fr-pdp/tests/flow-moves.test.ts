import { describe, expect, test } from 'bun:test';

import {
  MoveFlowState,
  canDeleteFlow,
  canBuildPayloadManually,
  needsOpenFlow,
  getMoveFlowStatus,
  getMatchedTransactions,
  getFlow10OperationType,
  getFlow10ReportType,
  getCancelResponseStatus,
  computePdpUsesPdp,
  computePdpIsSent,
  canSendPdpResponse,
  peppolCanSendResponse,
  showResetToDraft,
  getPaymentDate,
  getPaidAmount,
  hasPdpError,
  getReferencedDocumentIds,
} from '../index';

describe('move flow decisions (account_move.py:393-579)', () => {
  test('open flow is needed when the last flow is sent and a move was not', () => {
    expect(needsOpenFlow({ lastFlowState: null, anyMoveNotSentInFlow: false })).toBe(true);
    expect(needsOpenFlow({ lastFlowState: 'ready', anyMoveNotSentInFlow: true })).toBe(false);
    expect(needsOpenFlow({ lastFlowState: 'sent', anyMoveNotSentInFlow: true })).toBe(true);
    expect(needsOpenFlow({ lastFlowState: 'sent', anyMoveNotSentInFlow: false })).toBe(false);
  });

  test('move flow status chains draft, scope, errors, pending and flow state', () => {
    const base = {
      state: 'posted',
      reportType: 'transaction' as const,
      hasError: false,
      lastFlow: { state: 'ready', periodEnd: '2025-09-30' },
      today: '2025-09-15',
    };
    expect(getMoveFlowStatus({ ...base, state: 'draft' })).toBeNull();
    expect(getMoveFlowStatus({ ...base, reportType: null })).toBe('out_of_scope');
    expect(getMoveFlowStatus({ ...base, hasError: true })).toBe('error');
    expect(getMoveFlowStatus({ ...base, lastFlow: null })).toBeNull();
    expect(getMoveFlowStatus(base)).toBe('pending');
    expect(
      getMoveFlowStatus({
        ...base,
        today: '2025-10-01',
        lastFlow: { state: 'sent', periodEnd: '2025-09-30' },
      }),
    ).toBe('sent');
  });

  test('matched transactions are payments of unpaid reported transactions', () => {
    const payment = { id: 9, hasError: false, moveType: 'entry' };
    const candidates: MoveFlowState[] = [
      { id: 1, hasError: false, pdpIsSent: false, reportType: 'transaction', isDownpayment: true },
      { id: 2, hasError: false, pdpIsSent: true, reportType: 'transaction', isDownpayment: true },
      { id: 3, hasError: false, pdpIsSent: false, reportType: 'payment', isDownpayment: true },
      {
        id: 4,
        hasError: false,
        pdpIsSent: false,
        reportType: 'transaction',
        hasOnPaymentTax: true,
      },
      { id: 5, hasError: false, pdpIsSent: false, reportType: 'transaction' },
    ];
    expect(getMatchedTransactions(payment, candidates)?.map((m) => m.id)).toEqual([1, 4]);
    expect(
      getMatchedTransactions({ id: 1, hasError: false, moveType: 'out_invoice' }, candidates),
    ).toBeNull();
  });

  test('operation type follows the matched transaction or the move', () => {
    const base = {
      state: 'posted',
      f10Enabled: true,
      matchedTransactions: [],
      isPurchase: false,
      isSale: true,
    };
    expect(getFlow10OperationType({ ...base, state: 'draft' })).toBeNull();
    expect(getFlow10OperationType({ ...base, f10Enabled: false })).toBeNull();
    expect(getFlow10OperationType(base)).toBe('sale');
    expect(getFlow10OperationType({ ...base, isSale: false, isPurchase: true })).toBe('purchase');
    expect(
      getFlow10OperationType({
        ...base,
        matchedTransactions: [{ id: 1, hasError: false, isPurchase: true }],
      }),
    ).toBe('purchase');
    expect(getFlow10OperationType({ ...base, isSale: false })).toBeNull();
  });

  test('report type decides transaction, payment, or nothing', () => {
    const base = {
      state: 'posted',
      pdpIsSent: false,
      sentInFlowIds: false,
      currentReportType: null,
      f10Enabled: true,
      flow10StartDate: '2025-01-01',
      date: '2025-09-15',
      transactionType: 'b2bi' as const,
      isExemptFromReporting: false,
      isPurchase: false,
      isSale: true,
      moveType: 'out_invoice',
      matchedTransactions: [],
    };
    expect(getFlow10ReportType(base)).toEqual({
      reportType: 'transaction',
      needsRectificativeFlow: false,
    });
    expect(
      getFlow10ReportType({
        ...base,
        isSale: false,
        moveType: 'entry',
        matchedTransactions: [{ id: 1, hasError: false }],
      }),
    ).toEqual({ reportType: 'payment', needsRectificativeFlow: false });
    expect(getFlow10ReportType({ ...base, isSale: false, moveType: 'entry' })).toEqual({
      reportType: null,
      needsRectificativeFlow: false,
    });
    expect(
      getFlow10ReportType({
        ...base,
        isSale: false,
        moveType: 'entry',
        sentInFlowIds: true,
        currentReportType: 'payment',
      }),
    ).toEqual({ reportType: null, needsRectificativeFlow: true });
    expect(getFlow10ReportType({ ...base, isExemptFromReporting: true }).reportType).toBeNull();
    expect(getFlow10ReportType({ ...base, date: '2024-12-31' }).reportType).toBeNull();
    expect(getFlow10ReportType({ ...base, transactionType: null }).reportType).toBeNull();
    expect(getFlow10ReportType({ ...base, pdpIsSent: true }).reportType).toBeNull();
    expect(
      getFlow10ReportType({
        ...base,
        pdpIsSent: true,
        sentInFlowIds: true,
        currentReportType: 'transaction',
      }),
    ).toEqual({ reportType: null, needsRectificativeFlow: true });
    expect(getFlow10ReportType({ ...base, state: 'draft' }).reportType).toBeNull();
  });

  test('cancel opens a cancelled or refused response per document kind', () => {
    expect(getCancelResponseStatus(['out_invoice'])).toBe('cancelled');
    expect(getCancelResponseStatus(['out_refund', 'out_receipt'])).toBe('cancelled');
    expect(getCancelResponseStatus(['in_invoice'])).toBe('refused');
    expect(getCancelResponseStatus(['in_invoice', 'in_refund'])).toBe('refused');
    expect(getCancelResponseStatus(['out_invoice', 'in_invoice'])).toBeNull();
    expect(getCancelResponseStatus([])).toBeNull();
  });
});

describe('move flags and payment helpers (account_move.py:124-254,481-493,683-689)', () => {
  test('PDP flags', () => {
    expect(computePdpUsesPdp('pdp')).toBe(true);
    expect(computePdpUsesPdp('peppol')).toBe(false);
    expect(computePdpIsSent(true, true)).toBe(true);
    expect(computePdpIsSent(true, false)).toBe(false);
    expect(
      canSendPdpResponse({ hasPeppolMessageUuid: true, peppolIsSent: true, partnerIsPdp: true }),
    ).toBe(true);
    expect(
      canSendPdpResponse({ hasPeppolMessageUuid: true, peppolIsSent: false, partnerIsPdp: true }),
    ).toBe(false);
    expect(peppolCanSendResponse(true, true)).toBe(false);
    expect(peppolCanSendResponse(true, false)).toBe(true);
    expect(peppolCanSendResponse(false, true)).toBe(false);
  });

  test('reset to draft is hidden for sent sale documents', () => {
    expect(showResetToDraft({ baseValue: true, pdpIsSent: true, isSaleDocument: true })).toBe(
      false,
    );
    expect(showResetToDraft({ baseValue: true, pdpIsSent: true, isSaleDocument: false })).toBe(
      true,
    );
    expect(showResetToDraft({ baseValue: true, pdpIsSent: false, isSaleDocument: true })).toBe(
      true,
    );
    expect(showResetToDraft({ baseValue: false, pdpIsSent: false, isSaleDocument: false })).toBe(
      false,
    );
  });

  test('payment date and paid amount', () => {
    expect(getPaymentDate([])).toBeNull();
    expect(getPaymentDate(['2025-01-01', '2025-03-01', '2025-02-01'])).toBe('2025-03-01');
    expect(getPaidAmount(1, [-100, -20])).toBe(-120);
    expect(getPaidAmount(-1, [100])).toBe(-100);
    expect(getPaidAmount(1, [])).toBe(0);
  });

  test('error flag and referenced documents', () => {
    expect(hasPdpError('boom')).toBe(true);
    expect(hasPdpError(null)).toBe(false);
    expect(getReferencedDocumentIds(3, 4)).toEqual([3, 4]);
    expect(getReferencedDocumentIds(null, 4)).toEqual([4]);
    expect(getReferencedDocumentIds(3, null)).toEqual([3]);
    expect(getReferencedDocumentIds(null, null)).toEqual([]);
  });

  test('sent flows cannot be deleted and rejected flows cannot rebuild manually', () => {
    expect(canDeleteFlow(['ready', 'sent'])).toBe(false);
    // Error flows are sent flows too: they stay immutable.
    expect(canDeleteFlow(['ready', 'error'])).toBe(false);
    expect(canDeleteFlow([])).toBe(true);
    expect(canBuildPayloadManually(['error'])).toBe(false);
    expect(canBuildPayloadManually(['ready'])).toBe(true);
  });
});
