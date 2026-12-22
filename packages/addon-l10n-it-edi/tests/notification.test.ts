import { describe, expect, test } from 'bun:test';
import {
  canResetToDraft,
  checkDraftableMessage,
  checkSendAction,
  demoNotification,
  moveIsWaitingForSdiUpdate,
  parseFatturaPaDate,
  parseFatturaPaDatetime,
  SDI_RESETTABLE_STATES,
  transformNotification,
  WAITING_STATES,
  writeSendStatePlan,
} from '@odoo/addon-l10n-it-edi';

const today = new Date(Date.UTC(2026, 11, 22));

function transform(sdiState: string, extra: Record<string, unknown> = {}) {
  return transformNotification({
    notification: { sdiState, ...extra },
    currentTransaction: 'tx-1',
    attachmentName: 'IT01234567890_FPR01.xml',
    today,
  });
}

describe('SdI notification state machine', () => {
  test('waiting and resettable states are Odoo’s lists', () => {
    // account_move.py:27-28.
    expect(WAITING_STATES).toEqual(['being_sent', 'processing', 'forward_attempt']);
    expect(SDI_RESETTABLE_STATES).toEqual([false, 'rejected', 'rejected_by_pa_partner']);
    expect(canResetToDraft(false)).toBe(true);
    expect(canResetToDraft('rejected')).toBe(true);
    expect(canResetToDraft('forwarded')).toBe(false);
    expect(checkDraftableMessage(['rejected'])).toBe(null);
    expect(checkDraftableMessage(['forwarded'])).toBe(
      'You cannot reset to draft invoices that were sent to the SdI. If you need to modify them, you must issue a credit or debit note.',
    );
  });

  test('the SdI state maps to the move state', () => {
    // account_move.py:2577-2588.
    expect(transform('not_found').state).toBe(false);
    expect(transform('awaiting_outcome').state).toBe('processing');
    expect(transform('notificaScarto').state).toBe('rejected');
    expect(transform('ricevutaConsegna').state).toBe('forwarded');
    expect(transform('forward_attempt').state).toBe('forward_attempt');
    expect(transform('notificaMancataConsegna').state).toBe('forward_failed');
    expect(transform('notificaDecorrenzaTermini').state).toBe(
      'accepted_by_pa_partner_after_expiry',
    );
    expect(transform('whatever').state).toBe(false);
  });

  test('an outcome selects the partner acceptance state', () => {
    expect(transform('notificaEsito', { outcome: 'EC01' }).state).toBe('accepted_by_pa_partner');
    expect(transform('notificaEsito', { outcome: 'EC02' }).state).toBe('rejected_by_pa_partner');
    // An outcome on a state that has no outcome mapping resets the state.
    expect(transform('ricevutaConsegna', { outcome: 'EC01' }).state).toBe(false);
  });

  test('the transaction is kept unless unset or rejected, and a known state is acked', () => {
    // account_move.py:2598-2604.
    expect(transform('ricevutaConsegna')).toMatchObject({
      transaction: 'tx-1',
      sendAckToEdiProxy: true,
    });
    expect(transform('notificaScarto')).toMatchObject({
      transaction: false,
      sendAckToEdiProxy: true,
    });
    expect(transform('whatever')).toMatchObject({ transaction: false, sendAckToEdiProxy: false });
  });

  test('the filename falls back to the attachment and the date to today', () => {
    // account_move.py:2591-2597.
    expect(transform('ricevutaConsegna').filename).toBe('IT01234567890_FPR01.xml');
    expect(transform('ricevutaConsegna', { filename: 'IT01234567890_FPR02.xml' }).filename).toBe(
      'IT01234567890_FPR02.xml',
    );
    expect(transform('ricevutaConsegna').date).toEqual(today);
    const date = new Date(Date.UTC(2026, 0, 2));
    expect(transform('ricevutaConsegna', { date }).date).toEqual(date);
  });

  test('write plan posts only on a state change and drops the attachment on rejection', () => {
    // account_move.py:2608-2627.
    const forwarded = transform('ricevutaConsegna');
    expect(writeSendStatePlan(forwarded, 'processing')).toEqual({
      state: 'forwarded',
      transaction: 'tx-1',
      postMessage: true,
      clearAttachment: false,
    });
    expect(writeSendStatePlan(forwarded, 'forwarded').postMessage).toBe(false);
    expect(writeSendStatePlan(transform('notificaScarto'), 'processing').clearAttachment).toBe(
      true,
    );
  });

  test('demo mode fakes a forwarded notification', () => {
    // account_move.py:2490-2504.
    expect(demoNotification('IT01234567890_FPR01.xml', today, 'abc')).toMatchObject({
      state: 'forwarded',
      transaction: 'demo_abc',
      sendAckToEdiProxy: false,
      filename: 'IT01234567890_FPR01.xml',
      date: today,
    });
  });

  test('moves waiting for an SdI update', () => {
    // account_move.py:1271-1290.
    expect(
      moveIsWaitingForSdiUpdate({ transaction: 'tx', state: 'processing', partnerPaIndex: false }),
    ).toBe(true);
    expect(
      moveIsWaitingForSdiUpdate({
        transaction: 'tx',
        state: 'forwarded',
        partnerPaIndex: '123456',
      }),
    ).toBe(true);
    expect(
      moveIsWaitingForSdiUpdate({
        transaction: 'tx',
        state: 'forwarded',
        partnerPaIndex: '1234567',
      }),
    ).toBe(false);
    expect(
      moveIsWaitingForSdiUpdate({ transaction: false, state: 'processing', partnerPaIndex: false }),
    ).toBe(false);
  });

  test('check action waits for the SdI or reloads', () => {
    // account_move.py:441-453.
    expect(
      checkSendAction({
        transaction: 'tx',
        state: 'processing',
        partnerIsPublicAdministration: false,
      }),
    ).toBe('update');
    expect(
      checkSendAction({
        transaction: 'tx',
        state: 'being_sent',
        partnerIsPublicAdministration: false,
      }),
    ).toBe('reload');
    expect(
      checkSendAction({ transaction: false, state: false, partnerIsPublicAdministration: false }),
    ).toBe('error');
    expect(
      checkSendAction({
        transaction: 'tx',
        state: 'forwarded',
        partnerIsPublicAdministration: false,
      }),
    ).toBe('error');
    expect(
      checkSendAction({
        transaction: 'tx',
        state: 'forwarded',
        partnerIsPublicAdministration: true,
      }),
    ).toBe('update');
  });

  test('FatturaPA ISO 8601 dates parse like datetime.fromisoformat', () => {
    // account_move.py:46-59.
    const iso = (date: Date | false): string | false => (date ? date.toISOString() : date);
    expect(iso(parseFatturaPaDatetime('2014-12-18T13:12:00.000+01:00'))).toBe(
      '2014-12-18T12:12:00.000Z',
    );
    expect(iso(parseFatturaPaDatetime('2014-12-18T13:12:00'))).toBe('2014-12-18T13:12:00.000Z');
    expect(iso(parseFatturaPaDatetime('2014-12-18'))).toBe('2014-12-18T00:00:00.000Z');
    expect(parseFatturaPaDatetime('not a date')).toBe(false);
    expect(parseFatturaPaDatetime('')).toBe(false);
    expect(iso(parseFatturaPaDate('2014-12-18T23:59:00'))).toBe('2014-12-18T00:00:00.000Z');
    expect(parseFatturaPaDate(null)).toBe(false);
  });
});
