import { describe, expect, test } from 'bun:test';

import {
  DPOPAY_CANCEL_TIMEOUT_MS,
  DPOPAY_POLLING_MS,
  DPOPAY_RESULT_DELAY_MS,
  DPOPAY_TERMINAL_IDLE_DISPLAY_TEXT,
  buildDpopaySourceId,
  buildDpopayTransactionResultUpdate,
  formatDpopayPaymentDate,
  interpretDpopayPaymentStatus,
  interpretDpopayRecoveryResult,
  interpretDpopayRecoveryStatus,
  isDpopayCancelAccepted,
  isDpopayTerminalIdle,
  isDpopayTransactionAmountValid,
  shouldPollDpopayStatus,
  toDpopayAlphanumeric,
  toDpopaySmallestUnitAmount,
} from '../index';

describe('pos_dpopay frontend payment interface decisions (Odoo 20 JS)', () => {
  test('exports timing constants from the JS payment interface', () => {
    expect(DPOPAY_POLLING_MS).toBe(3000);
    expect(DPOPAY_CANCEL_TIMEOUT_MS).toBe(180000);
    expect(DPOPAY_RESULT_DELAY_MS).toBe(3000);
    expect(DPOPAY_TERMINAL_IDLE_DISPLAY_TEXT).toBe('NO TXN / SYSTEM IDLE');
  });

  test('validates transaction amount is strictly positive', () => {
    expect(isDpopayTransactionAmountValid(1)).toBe(true);
    expect(isDpopayTransactionAmountValid(0)).toBe(false);
    expect(isDpopayTransactionAmountValid(-1)).toBe(false);
  });

  test('converts amount to smallest currency unit as rounded string', () => {
    expect(toDpopaySmallestUnitAmount(10.5, 2)).toBe('1050');
    expect(toDpopaySmallestUnitAmount(10.505, 2)).toBe('1051');
    expect(toDpopaySmallestUnitAmount(99, 0)).toBe('99');
    expect(toDpopaySmallestUnitAmount(1.23, 3)).toBe('1230');
  });

  test('builds alphanumeric source id from config/order/random uuids (15 chars total)', () => {
    expect(toDpopayAlphanumeric('Main Shop-1')).toBe('MainShop1');
    expect(
      buildDpopaySourceId({
        configName: 'Main Shop',
        orderUuid: 'abc-def-12345',
        randomUuid: 'zz-yy-xx-ww-vv-uu',
      }),
    ).toBe('Main12345wwvvuu');
  });

  test('detects idle terminal by the exact displayText', () => {
    expect(isDpopayTerminalIdle({ displayText: 'NO TXN / SYSTEM IDLE' })).toBe(true);
    expect(isDpopayTerminalIdle({ displayText: 'BUSY' })).toBe(false);
    expect(isDpopayTerminalIdle({})).toBe(false);
    expect(isDpopayTerminalIdle(null)).toBe(false);
  });

  test('interprets recovery status response', () => {
    expect(interpretDpopayRecoveryStatus(null)).toBeNull();
    expect(interpretDpopayRecoveryStatus({ errorMessage: 'boom' })).toBeNull();
    expect(interpretDpopayRecoveryStatus({ errorMessage: 'Transaction not found' })).toBe(false);
    expect(interpretDpopayRecoveryStatus({ success: false })).toBe(false);
    expect(interpretDpopayRecoveryStatus({ success: true })).toBe(true);
  });

  test('interprets recovery result response', () => {
    expect(interpretDpopayRecoveryResult(null)).toBeNull();
    expect(interpretDpopayRecoveryResult({ errorMessage: 'oops' })).toBeNull();
    expect(interpretDpopayRecoveryResult({ success: false })).toBe(false);
    expect(interpretDpopayRecoveryResult({ success: true })).toBe(true);
  });

  test('interprets payment status poll decisions', () => {
    expect(interpretDpopayPaymentStatus(undefined)).toEqual({
      kind: 'error',
      message: null,
      lineStatus: 'force_done',
    });
    expect(interpretDpopayPaymentStatus({ errorMessage: 'bad' })).toEqual({
      kind: 'error',
      message: 'bad',
      lineStatus: 'retry',
    });
    expect(interpretDpopayPaymentStatus({ offline: true })).toEqual({ kind: 'offline' });
    expect(interpretDpopayPaymentStatus({ declined: true })).toEqual({ kind: 'declined' });
    expect(interpretDpopayPaymentStatus({ complete: true, success: false })).toEqual({
      kind: 'unsuccessful',
    });
    expect(
      interpretDpopayPaymentStatus({ complete: true, success: true, sourceid: 'src-1' }),
    ).toEqual({
      kind: 'complete',
      sourceId: 'src-1',
    });
    expect(interpretDpopayPaymentStatus({ complete: false })).toEqual({ kind: 'poll' });
    expect(interpretDpopayPaymentStatus({})).toEqual({ kind: 'poll' });
  });

  test('reports pollability for in-progress status responses', () => {
    expect(shouldPollDpopayStatus({})).toBe(true);
    expect(shouldPollDpopayStatus({ complete: false })).toBe(true);
    expect(shouldPollDpopayStatus({ complete: true, success: true })).toBe(false);
    expect(shouldPollDpopayStatus({ errorMessage: 'x' })).toBe(false);
    expect(shouldPollDpopayStatus({ offline: true })).toBe(false);
    expect(shouldPollDpopayStatus(null)).toBe(false);
  });

  test('maps DPO Pay result to POS payment line fields (card)', () => {
    expect(
      buildDpopayTransactionResultUpdate({
        'Acquirer Name': 'Bank',
        authCode: 'AUTH',
        CardHolderName: 'Jane Doe',
        panMasked: '************1234',
        cardType: 'VISA',
        rrn: 'RRN123',
        TransactionDate: '25/12/2024',
        TransactionTime: '14:05',
      }),
    ).toEqual({
      payment_method_issuer_bank: 'Bank',
      payment_method_authcode: 'AUTH',
      cardholder_name: 'Jane Doe',
      card_no: '1234',
      card_brand: 'VISA',
      payment_method_payment_mode: 'CARD',
      dpopay_rrn: 'RRN123',
      payment_date: '2024-12-25 14:05:00',
    });
  });

  test('maps DPO Pay result to POS payment line fields (mobile money)', () => {
    expect(
      buildDpopayTransactionResultUpdate({
        'Acquirer Name': 'MNO',
        authCode: 'A1',
        CardHolderName: undefined,
        panMasked: undefined,
        cardType: undefined,
        rrn: 'RRN999',
        TransactionDate: '01/02/2025',
        TransactionTime: '09:30:15',
        dataMap: {
          MNO: 'M-Pesa',
          'Transaction Ref': 'TX-REF',
          'Phone Number': '255700000999',
        },
      }),
    ).toEqual({
      payment_method_issuer_bank: 'MNO',
      payment_method_authcode: 'A1',
      cardholder_name: undefined,
      card_no: undefined,
      card_brand: undefined,
      payment_method_payment_mode: 'M-Pesa Mobile Money',
      dpopay_rrn: 'RRN999',
      payment_date: '2025-02-01 09:30:15',
      dpopay_transaction_ref: 'TX-REF',
      dpopay_mobile_money_phone: '0999',
    });
  });

  test('parses DPO Pay payment date format dd/MM/yyyy HH:mm', () => {
    expect(formatDpopayPaymentDate('25/12/2024', '14:05')).toBe('2024-12-25 14:05:00');
    expect(formatDpopayPaymentDate('25/12/2024', '14:05:09')).toBe('2024-12-25 14:05:09');
    expect(formatDpopayPaymentDate(undefined, '14:05')).toBeUndefined();
    expect(formatDpopayPaymentDate('2024-12-25', '14:05')).toBeUndefined();
  });

  test('treats cancel as accepted only when responseCode is present/truthy', () => {
    expect(isDpopayCancelAccepted({ responseCode: '00' })).toBe(true);
    expect(isDpopayCancelAccepted({ responseCode: 0 })).toBe(false);
    expect(isDpopayCancelAccepted({})).toBe(false);
    expect(isDpopayCancelAccepted(null)).toBe(false);
  });
});
