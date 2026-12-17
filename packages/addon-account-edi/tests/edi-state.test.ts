import { describe, expect, test } from 'bun:test';

import {
  canForceCancel,
  checkEdiDocumentsForResetToDraft,
  computeEdiErrorMessage,
  computeEdiErrorCount,
  computeEdiShowAbandonCancelButton,
  computeEdiShowCancelButton,
  computeEdiState,
  computeEdiWebServicesToProcess,
  computeShowResetToDraftButton,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi/models/account_move.py.

describe('computeEdiState (account_move.py:42-55)', () => {
  test('a single sent state is sent', () => {
    expect(
      computeEdiState([
        { state: 'sent', needsWebServices: true },
        { state: 'sent', needsWebServices: true },
      ]),
    ).toBe('sent');
  });

  test('a single cancelled state is cancelled', () => {
    expect(computeEdiState([{ state: 'cancelled', needsWebServices: true }])).toBe('cancelled');
  });

  test('mixed states fall back to to_send then to_cancel', () => {
    expect(
      computeEdiState([
        { state: 'sent', needsWebServices: true },
        { state: 'to_send', needsWebServices: true },
        { state: 'to_cancel', needsWebServices: true },
      ]),
    ).toBe('to_send');
    expect(
      computeEdiState([
        { state: 'sent', needsWebServices: true },
        { state: 'to_cancel', needsWebServices: true },
      ]),
    ).toBe('to_cancel');
  });

  test('documents without web service are ignored', () => {
    expect(computeEdiState([{ state: 'sent', needsWebServices: false }])).toBe(false);
    expect(
      computeEdiState([
        { state: 'sent', needsWebServices: true },
        { state: 'to_send', needsWebServices: false },
      ]),
    ).toBe('sent');
  });

  test('no document is false', () => {
    expect(computeEdiState([])).toBe(false);
  });
});

describe('computeEdiErrorCount and computeEdiErrorMessage (account_move.py:62-88)', () => {
  test('no error clears the message', () => {
    const documents = [{ state: 'sent', needsWebServices: true, error: false }] as const;
    expect(computeEdiErrorCount(documents)).toBe(0);
    expect(computeEdiErrorMessage(documents)).toEqual({ kind: 'none' });
  });

  test('one error shows its own error and level', () => {
    const documents = [
      { state: 'to_send', needsWebServices: true, error: 'boom', blockingLevel: 'warning' },
    ] as const;
    expect(computeEdiErrorCount(documents)).toBe(1);
    expect(computeEdiErrorMessage(documents)).toEqual({
      kind: 'single',
      error: 'boom',
      blockingLevel: 'warning',
    });
  });

  test('several errors keep the strongest level present on any document', () => {
    const errorDocuments = [
      { state: 'to_send', needsWebServices: true, error: 'a', blockingLevel: 'warning' },
      { state: 'to_send', needsWebServices: true, error: 'b', blockingLevel: 'error' },
    ] as const;
    expect(computeEdiErrorMessage(errorDocuments)).toEqual({
      kind: 'count',
      count: 2,
      blockingLevel: 'error',
    });
    const warningDocuments = [
      { state: 'to_send', needsWebServices: true, error: 'a', blockingLevel: 'warning' },
      { state: 'to_send', needsWebServices: true, error: 'b', blockingLevel: 'info' },
    ] as const;
    expect(computeEdiErrorMessage(warningDocuments)).toEqual({
      kind: 'count',
      count: 2,
      blockingLevel: 'warning',
    });
    const infoDocuments = [
      { state: 'to_send', needsWebServices: true, error: 'a', blockingLevel: 'info' },
      { state: 'to_send', needsWebServices: true, error: 'b' },
    ] as const;
    expect(computeEdiErrorMessage(infoDocuments)).toEqual({
      kind: 'count',
      count: 2,
      blockingLevel: 'info',
    });
  });
});

describe('computeEdiWebServicesToProcess (account_move.py:90-100)', () => {
  test('names the formats to process once, in document order', () => {
    expect(
      computeEdiWebServicesToProcess([
        { state: 'to_send', format: { id: 'f1', name: 'UBL', needsWebServices: true } },
        { state: 'to_cancel', format: { id: 'f1', name: 'UBL', needsWebServices: true } },
        { state: 'to_send', format: { id: 'f2', name: 'CII', needsWebServices: true } },
      ]),
    ).toBe('UBL, CII');
  });

  test('skips blocked documents, settled states and formats without web service', () => {
    expect(
      computeEdiWebServicesToProcess([
        {
          state: 'to_send',
          blockingLevel: 'error',
          format: { id: 'f1', name: 'UBL', needsWebServices: true },
        },
        { state: 'sent', format: { id: 'f2', name: 'CII', needsWebServices: true } },
        { state: 'to_send', format: { id: 'f3', name: 'Local', needsWebServices: false } },
      ]),
    ).toBe('');
  });
});

describe('reset-to-draft and cancel button computes (account_move.py:102-149)', () => {
  test('a sent document with a cancel method blocks reset to draft', () => {
    expect(
      checkEdiDocumentsForResetToDraft([
        { needsWebServices: true, state: 'sent', hasCancelMethod: true },
      ]),
    ).toBe(false);
    expect(
      checkEdiDocumentsForResetToDraft([
        { needsWebServices: true, state: 'sent', hasCancelMethod: false },
        { needsWebServices: false, state: 'to_cancel', hasCancelMethod: true },
        { needsWebServices: true, state: 'cancelled', hasCancelMethod: true },
      ]),
    ).toBe(true);
  });

  test('the reset button is only turned off by the documents', () => {
    // account_move.py:113-119 keeps the super value but can clear it.
    expect(computeShowResetToDraftButton(true, [])).toBe(true);
    expect(
      computeShowResetToDraftButton(true, [
        { needsWebServices: true, state: 'sent', hasCancelMethod: true },
      ]),
    ).toBe(false);
    expect(computeShowResetToDraftButton(false, [])).toBe(false);
  });

  test('the cancel button needs a posted move, a sent document and a cancel method', () => {
    const sent = [{ needsWebServices: true, state: 'sent', hasCancelMethod: true }] as const;
    expect(computeEdiShowCancelButton('posted', sent)).toBe(true);
    expect(computeEdiShowCancelButton('draft', sent)).toBe(false);
    expect(computeEdiShowCancelButton('posted', [])).toBe(false);
    expect(
      computeEdiShowCancelButton('posted', [
        { needsWebServices: true, state: 'sent', hasCancelMethod: false },
      ]),
    ).toBe(false);
  });

  test('the abandon-cancel button follows documents awaiting cancellation', () => {
    expect(
      computeEdiShowAbandonCancelButton([
        { needsWebServices: true, state: 'to_cancel', hasCancelMethod: true },
      ]),
    ).toBe(true);
    expect(
      computeEdiShowAbandonCancelButton([
        { needsWebServices: false, state: 'to_cancel', hasCancelMethod: true },
      ]),
    ).toBe(false);
  });

  test('the base force-cancel hook is false', () => {
    // account/models/account_move.py:8271-8276, no override at the pin.
    expect(canForceCancel()).toBe(false);
  });
});
