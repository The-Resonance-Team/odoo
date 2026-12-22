import { describe, expect, test } from 'bun:test';

import {
  computePeriodStatus,
  computeTransmissionType,
  getTrackingId,
  getScopeParamsForMove,
  getOpenFlowDecision,
  buildFlowName,
  getFlowMovesDomain,
} from '../index';

describe('flow state (pdp_flow.py:126-148)', () => {
  test('period status is open, grace or closed', () => {
    expect(computePeriodStatus('2025-09-01', '2025-09-10', '2025-09-20')).toBe('open');
    expect(computePeriodStatus('2025-09-10', '2025-09-10', '2025-09-20')).toBe('grace');
    expect(computePeriodStatus('2025-09-15', '2025-09-10', '2025-09-20')).toBe('grace');
    expect(computePeriodStatus('2025-09-20', '2025-09-10', '2025-09-20')).toBe('grace');
    expect(computePeriodStatus('2025-09-21', '2025-09-10', '2025-09-20')).toBe('closed');
    expect(computePeriodStatus('2025-09-21', null, '2025-09-20')).toBe(false);
    expect(computePeriodStatus('2025-09-21', '2025-09-10', null)).toBe(false);
  });

  test('transmission type follows the initial flow', () => {
    expect(computeTransmissionType(null)).toBe('initial');
    expect(computeTransmissionType(undefined)).toBe('initial');
    expect(computeTransmissionType(7)).toBe('rectificative');
  });
});

describe('flow identity (pdp_flow.py:273-289)', () => {
  test('tracking id is upper-cased and left-padded to 19 characters', () => {
    expect(
      getTrackingId({
        flowId: 255,
        operationType: 'sale',
        reportType: 'transaction',
        isRectificative: false,
        periodStart: '2025-09-01',
      }),
    ).toBe('00000000FFSTI250901');
  });

  test('a send attempt is inserted after the hex id', () => {
    expect(
      getTrackingId({
        flowId: 255,
        sendAttempt: 2,
        operationType: 'purchase',
        reportType: 'payment',
        isRectificative: true,
        periodStart: '2025-12-01',
      }),
    ).toBe('000000FF_2PPR251201');
  });

  test('a large id needs no padding', () => {
    expect(
      getTrackingId({
        flowId: 0x123456789abc,
        operationType: 'sale',
        reportType: 'payment',
        isRectificative: false,
        periodStart: '2025-01-01',
      }),
    ).toBe('123456789ABCSPI250101');
  });
});

describe('flow scope (pdp_flow.py:158-227)', () => {
  const base = {
    companyId: 3,
    date: '2025-09-15',
    periodicity: 'normal_monthly' as const,
    reportType: 'transaction' as const,
    isPurchase: false,
  };

  test('transactions take the move direction', () => {
    expect(getScopeParamsForMove(base)).toEqual({
      companyId: 3,
      periodStart: '2025-09-11',
      periodEnd: '2025-09-20',
      operationType: 'sale',
      reportType: 'transaction',
    });
    expect(getScopeParamsForMove({ ...base, isPurchase: true }).operationType).toBe('purchase');
  });

  test('payments take the matched transaction direction, then the last flow', () => {
    expect(
      getScopeParamsForMove({
        ...base,
        reportType: 'payment',
        matchedTransactions: [{ isPurchase: true }],
      }).operationType,
    ).toBe('purchase');
    expect(
      getScopeParamsForMove({
        ...base,
        reportType: 'payment',
        lastSentFlow: {
          id: 1,
          state: 'sent',
          companyId: 9,
          periodStart: '2025-08-01',
          periodEnd: '2025-08-31',
          operationType: 'purchase',
          reportType: 'payment',
        },
      }).operationType,
    ).toBe('purchase');
    expect(
      getScopeParamsForMove({ ...base, reportType: 'payment', operationType: 'purchase' })
        .operationType,
    ).toBe('purchase');
  });

  test('a move out of scope keeps the scope of the last flow it was sent in', () => {
    expect(
      getScopeParamsForMove({
        ...base,
        reportType: null,
        lastSentFlow: {
          id: 4,
          state: 'sent',
          companyId: 8,
          periodStart: '2025-07-01',
          periodEnd: '2025-07-31',
          operationType: 'purchase',
          reportType: 'payment',
        },
      }),
    ).toEqual({
      companyId: 8,
      periodStart: '2025-07-01',
      periodEnd: '2025-07-31',
      operationType: 'purchase',
      reportType: 'payment',
    });
  });

  test('open flow decision creates a rectificative after a sent flow', () => {
    expect(getOpenFlowDecision([])).toEqual({ isRectificative: false, initialFlowId: null });
    expect(getOpenFlowDecision([{ id: 1, state: 'ready' }])).toEqual({
      isRectificative: false,
      initialFlowId: null,
    });
    expect(
      getOpenFlowDecision([
        { id: 1, state: 'ready' },
        { id: 2, state: 'sent' },
      ]),
    ).toEqual({
      isRectificative: true,
      initialFlowId: 1,
    });
    expect(getOpenFlowDecision([{ id: 1, state: 'error' }])).toEqual({
      isRectificative: true,
      initialFlowId: 1,
    });
  });

  test('flow name joins period, report, operation and transmission', () => {
    expect(
      buildFlowName({
        periodStart: '2025-09-01',
        periodEnd: '2025-09-10',
        reportType: 'transaction',
        operationType: 'sale',
        isRectificative: false,
      }),
    ).toBe('2025-09-01 > 2025-09-10 • Transaction • Sale • Init.');
    expect(
      buildFlowName({
        periodStart: '2025-09-01',
        periodEnd: '2025-09-30',
        reportType: 'payment',
        operationType: 'purchase',
        isRectificative: true,
      }),
    ).toBe('2025-09-01 > 2025-09-30 • Payment • Purchase • Rect.');
  });

  test('moves domain selects posted moves of the flow scope', () => {
    expect(
      getFlowMovesDomain({
        companyId: 3,
        periodStart: '2025-09-01',
        periodEnd: '2025-09-10',
        reportType: 'transaction',
        operationType: 'sale',
      }),
    ).toEqual([
      ['company_id', '=', 3],
      ['date', '>=', '2025-09-01'],
      ['date', '<=', '2025-09-10'],
      ['state', '=', 'posted'],
      ['l10n_fr_pdp_flow_10_report_type', '=', 'transaction'],
      ['l10n_fr_pdp_flow_10_operation_type', '=', 'sale'],
    ]);
  });
});
