import { describe, expect, test } from 'bun:test';

import {
  MoveFlowState,
  getPayloadGuard,
  splitPayloadMoves,
  getPayloadLogMessage,
  getSendSplit,
  getSendDecision,
  getCronSendDecision,
  getSendFromUiGuard,
  shouldOpenSendWizard,
} from '../index';

describe('payload and send decisions (pdp_flow.py:228-362,546-637)', () => {
  const move = (values: Partial<MoveFlowState> & { id: number }): MoveFlowState => ({
    hasError: false,
    ...values,
  });

  test('payload guard allows open and error flows', () => {
    expect(getPayloadGuard('ready', 'F').allowed).toBe(true);
    expect(getPayloadGuard('error', 'F').allowed).toBe(true);
    expect(getPayloadGuard('sent', 'F')).toEqual({
      allowed: false,
      message: 'Flow F has already been sent.',
    });
    expect(getPayloadGuard('completed', 'F').allowed).toBe(false);
  });

  test('payload keeps moves with a status in scope and no error', () => {
    const split = splitPayloadMoves([
      move({ id: 1, status: 'pending' }),
      move({ id: 2, status: null }),
      move({ id: 3, status: 'out_of_scope' }),
      move({ id: 4, status: 'ready', hasError: true }),
      move({ id: 5, status: 'ready' }),
    ]);
    expect(split.valid.map((m) => m.id)).toEqual([1, 5]);
    expect(split.invalidCount).toBe(3);
    expect(getPayloadLogMessage(2, 3)).toBe(
      'Payload built with 2 valid invoice(s) and 3 error(s).',
    );
    expect(getPayloadLogMessage(2, 0)).toBe('Payload built successfully with 2 invoice(s).');
  });

  test('send split separates error moves from valid ones', () => {
    expect(
      getSendSplit([
        move({ id: 1, status: null }),
        move({ id: 2, status: 'out_of_scope' }),
        move({ id: 3, status: 'ready', hasError: true }),
        move({ id: 4, status: 'ready' }),
      ]),
    ).toEqual({ validMoveIds: [4], errorMoveIds: [3] });
  });

  test('send decision guards and resend attempt', () => {
    expect(
      getSendDecision({
        flowState: 'ready',
        initialFlowId: null,
        validMoveIds: [],
        xmlAttachmentCount: 0,
      }),
    ).toEqual({ action: 'skip', message: 'No valid transactions/payments to send.' });
    expect(
      getSendDecision({
        flowState: 'ready',
        initialFlowId: null,
        validMoveIds: [1],
        xmlAttachmentCount: 0,
      }),
    ).toEqual({ action: 'send', sendAttempt: null });
    expect(
      getSendDecision({
        flowState: 'error',
        initialFlowId: null,
        validMoveIds: [1],
        xmlAttachmentCount: 3,
      }),
    ).toEqual({ action: 'send', sendAttempt: 3 });
    expect(
      getSendDecision({
        flowState: 'error',
        initialFlowId: null,
        validMoveIds: [1],
        xmlAttachmentCount: 0,
      }),
    ).toEqual({ action: 'send', sendAttempt: 1 });
    expect(
      getSendDecision({
        flowState: 'ready',
        initialFlowId: 1,
        previousFlow: { name: 'prev', state: 'ready', sentMoveIds: [] },
        validMoveIds: [1],
        xmlAttachmentCount: 0,
      }),
    ).toEqual({ action: 'skip', message: 'Previous flow prev shoul have been sent.' });
    expect(
      getSendDecision({
        flowState: 'ready',
        initialFlowId: 1,
        previousFlow: { name: 'prev', state: 'sent', sentMoveIds: [1, 2] },
        validMoveIds: [2, 1],
        xmlAttachmentCount: 0,
      }),
    ).toEqual({ action: 'skip', message: 'This flow is identical to the previous flow prev.' });
    expect(
      getSendDecision({
        flowState: 'error',
        initialFlowId: 1,
        previousFlow: { name: 'prev', state: 'sent', sentMoveIds: [1] },
        validMoveIds: [1],
        xmlAttachmentCount: 0,
      }),
    ).toEqual({ action: 'send', sendAttempt: 1 });
  });

  test('cron sends initial flows in their window and rectificative ones when ready', () => {
    const base = {
      transmissionType: 'initial' as const,
      today: '2025-09-15',
      duePeriodStart: '2025-09-20',
      duePeriodEnd: '2025-09-30',
      errorMovesCount: 0,
      flowState: 'ready',
    };
    expect(getCronSendDecision(base)).toBe(false);
    expect(getCronSendDecision({ ...base, today: '2025-09-20' })).toBe(true);
    expect(getCronSendDecision({ ...base, today: '2025-09-25', errorMovesCount: 1 })).toBe(false);
    expect(getCronSendDecision({ ...base, today: '2025-09-30', errorMovesCount: 1 })).toBe(true);
    expect(
      getCronSendDecision({
        ...base,
        transmissionType: 'rectificative',
        flowState: 'ready',
      }),
    ).toBe(true);
    expect(
      getCronSendDecision({
        ...base,
        transmissionType: 'rectificative',
        flowState: 'sent',
      }),
    ).toBe(false);
  });

  test('UI send guard needs an explicit override before the deadline', () => {
    const base = {
      errorMovesCount: 1,
      ignoreErrorInvoices: false,
      today: '2025-09-15',
      duePeriodEnd: '2025-09-30',
    };
    expect(getSendFromUiGuard(base).allowed).toBe(false);
    expect(getSendFromUiGuard(base).message).toContain('validation errors');
    expect(getSendFromUiGuard({ ...base, ignoreErrorInvoices: true }).allowed).toBe(true);
    expect(getSendFromUiGuard({ ...base, today: '2025-09-30' }).allowed).toBe(true);
    expect(getSendFromUiGuard({ ...base, errorMovesCount: 0 }).allowed).toBe(true);
    expect(shouldOpenSendWizard(1)).toBe(true);
    expect(shouldOpenSendWizard(0)).toBe(false);
  });
});
