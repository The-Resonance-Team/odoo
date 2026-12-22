import { describe, expect, test } from 'bun:test';

import {
  parseIncludedNote,
  extractResponseInfo,
  splitLines,
  formatMultilineValue,
  formatPaymentInfo,
  formatStatusInfo,
  statusInfosToDetails,
  proxyErrorMessage,
  selectionLabel,
  formatEinvoicingMessage,
  formatMessageBody,
} from '../index';

describe('CDAR extraction (account_edi_proxy_user.py:679-718)', () => {
  test('parseIncludedNote prefixes the subject code', () => {
    expect(parseIncludedNote('AAB', 'hello')).toBe('(AAB)hello');
    expect(parseIncludedNote(null, 'hello')).toBe('hello');
    expect(parseIncludedNote(undefined, undefined)).toBe('');
  });

  test('extractResponseInfo maps the process code, issue date and status nodes', () => {
    const info = extractResponseInfo({
      processConditionCode: '202',
      issueDateTimeText: '20241205000000',
      issueDateTimeFormat: '204',
      statusNodes: [
        {
          index: '1',
          reasonCode: 'TRANSAC_INC',
          reason: 'Unknown transaction',
          paymentInfos: [{ typeCode: 'MEN', amount: '100.00', currency: 'EUR', taxPercent: '20' }],
          includedNotes: [
            { subjectCode: 'AAB', content: 'first' },
            { subjectCode: null, content: 'second' },
          ],
        },
      ],
    });
    expect(info.processConditionCode).toBe('202');
    expect(info.responseCode).toBe('AB');
    expect(info.issueDate).toBe('2024-12-05T00:00:00');
    expect(info.statusInfos).toEqual([
      {
        index: '1',
        reasonCode: 'TRANSAC_INC',
        reason: 'Unknown transaction',
        paymentInfos: [{ typeCode: 'MEN', amount: '100.00', currency: 'EUR', taxPercent: '20' }],
        note: '(AAB)first\nsecond',
      },
    ]);
  });

  test('an unknown process code is returned unchanged and no status node is empty', () => {
    const info = extractResponseInfo({ processConditionCode: '999' });
    expect(info.responseCode).toBe('999');
    expect(info.issueDate).toBeNull();
    expect(info.statusInfos).toEqual([]);
  });
});

describe('status and payment formatting (account_edi_proxy_user.py:720-772)', () => {
  test('formatPaymentInfo', () => {
    expect(
      formatPaymentInfo({
        typeCode: 'MEN',
        amount: '100.00',
        currency: 'EUR',
        taxPercent: '20',
      }),
    ).toBe('[MEN] Amount collected (including tax)\n100.00 EUR (including 20% VAT)');
    expect(formatPaymentInfo({ typeCode: 'XYZ', amount: '5.00', currency: 'EUR' })).toBe(
      '[XYZ]\n5.00 EUR',
    );
    expect(formatPaymentInfo({})).toBe('');
    expect(
      formatPaymentInfo(
        { typeCode: 'MEN', amount: '100.00', currency: 'EUR', taxPercent: '20' },
        ' | ',
      ),
    ).toBe('[MEN] Amount collected (including tax) | 100.00 EUR (including 20% VAT)');
  });

  test('formatStatusInfo', () => {
    expect(
      formatStatusInfo({
        reasonCode: 'TRANSAC_INC',
        reason: 'Unknown transaction',
        note: 'Lifecycle note',
      }),
    ).toBe('[TRANSAC_INC] Unknown transaction\nLifecycle note');
    expect(formatStatusInfo({ reasonCode: 'X' })).toBe('[X]');
    expect(formatStatusInfo({ reason: 'Only a reason' })).toBe('Only a reason');
    expect(
      formatStatusInfo({
        paymentInfos: [{ typeCode: 'MEN', amount: '10.00', currency: 'EUR' }],
      }),
    ).toBe('Payment Info:\n[MEN] Amount collected (including tax)\n10.00 EUR');
    expect(formatStatusInfo({})).toBe('');
  });

  test('statusInfosToDetails drops empty messages', () => {
    expect(
      statusInfosToDetails([
        { index: null, reasonCode: 'A', reason: 'one', paymentInfos: [], note: '' },
        { index: null, reasonCode: null, reason: null, paymentInfos: [], note: '' },
      ]),
    ).toEqual(['[A] one']);
  });

  test('proxyErrorMessage prefers data.message, then message, then subject', () => {
    expect(
      proxyErrorMessage({ data: { message: 'data' }, message: 'message', subject: 'subject' }),
    ).toBe('data');
    expect(proxyErrorMessage({ message: 'message', subject: 'subject' })).toBe('message');
    expect(proxyErrorMessage({ subject: 'subject' })).toBe('subject');
    expect(proxyErrorMessage({})).toBe('Unknown error');
  });

  test('selectionLabel maps known values and keeps unknown ones', () => {
    const selection = new Map([
      ['PD', 'Payment'],
      ['RE', 'Rejected'],
    ]);
    expect(selectionLabel(selection, 'PD')).toBe('Payment');
    expect(selectionLabel(selection, 'ZZ')).toBe('ZZ');
    expect(selectionLabel(selection, null)).toBeNull();
  });
});

describe('multiline values and markup (account_edi_proxy_user.py:783-786,822-891)', () => {
  test('splitLines follows Python splitlines', () => {
    expect(splitLines('a\nb\r\nc')).toEqual(['a', 'b', 'c']);
    expect(splitLines('a\n')).toEqual(['a']);
    expect(splitLines('')).toEqual([]);
    expect(splitLines('a\u2028b')).toEqual(['a', 'b']);
  });

  test('formatMultilineValue joins lines with <br/>', () => {
    expect(formatMultilineValue('a\nb')).toBe('a<br/>b');
    expect(formatMultilineValue('single')).toBe('single');
    expect(formatMultilineValue('')).toBe('');
  });

  test('formatEinvoicingMessage builds the status update markup', () => {
    expect(formatEinvoicingMessage({ paStatus: 'Done', ppfStatus: 'Sent' })).toBe(
      '<strong>E-Invoicing Status Update</strong><ul class="mb-0">' +
        '<li><strong>PA Status:</strong> Done</li>' +
        '<li><strong>PPF Status:</strong> Sent</li></ul>',
    );
    expect(
      formatEinvoicingMessage({
        errors: ['boom'],
        errorSource: 'PPF Invoice',
      }),
    ).toBe(
      '<strong>E-Invoicing Status Update</strong><ul class="mb-0">' +
        '<li><strong>PPF Invoice:</strong><ul><li>boom</li></ul></li></ul>',
    );
    // An empty error list still renders the errors item (errors is not None).
    expect(formatEinvoicingMessage({ errors: [] })).toContain(
      '<li><strong>Errors:</strong><ul></ul></li>',
    );
    expect(formatEinvoicingMessage({ details: ['first', 'second'] })).toContain(
      '<li><strong>Details:</strong><ul><li>first</li><li>second</li></ul></li>',
    );
    expect(formatEinvoicingMessage({})).toBe('');
  });

  test('formatMessageBody wraps the flow number and optional status info', () => {
    expect(formatMessageBody('2', 'main')).toBe('[Flow 2] main');
    expect(formatMessageBody('6', 'main', 'info')).toBe(
      '[Flow 6] main<br/><br/>It included the following status info:<br/>info',
    );
  });
});
