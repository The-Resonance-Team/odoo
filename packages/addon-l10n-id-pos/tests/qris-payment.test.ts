import { describe, expect, test } from 'bun:test';

import {
  isQrisVerificationNeeded,
  QRIS_MISSING_TRANSACTION_MESSAGE,
  verifyQrisPaymentStatus,
  type QrisLatestTransaction,
} from '@odoo/addon-l10n-id-pos';

// Ported from odoo-old/addons/l10n_id_pos/models/pos_payment_method.py:9-21
// (Odoo 20 @ 67611077d3ee). Odoo runs this through the ORM; the rewrite passes
// the method configuration and a lookup callback with the same values.

const QRIS_METHOD = { paymentMethodType: 'bank_qr_code', qrCodeMethod: 'id_qr' } as const;

const PAID: QrisLatestTransaction = { found: true, paid: true };
const UNPAID: QrisLatestTransaction = { found: true, paid: false };
const NONE: QrisLatestTransaction = { found: false };

/** The callback records whether Odoo would have searched for a transaction. */
function lookupOf(transaction: QrisLatestTransaction) {
  const calls: number[] = [];
  const lookup = () => {
    calls.push(1);
    return transaction;
  };
  return { calls, lookup };
}

describe('l10n_id_verify_qris_status guard (pos_payment_method.py:14-15)', () => {
  test('a non-bank-QR payment method is not verified and answers True', () => {
    expect(isQrisVerificationNeeded({ paymentMethodType: 'cash', qrCodeMethod: 'id_qr' })).toBe(
      false,
    );
    const { calls, lookup } = lookupOf(NONE);
    expect(
      verifyQrisPaymentStatus({ paymentMethodType: 'cash', qrCodeMethod: 'id_qr' }, lookup),
    ).toEqual({ kind: 'skipped' });
    expect(calls).toHaveLength(0);
  });

  test('a bank QR code with another QR method is not verified', () => {
    expect(
      isQrisVerificationNeeded({ paymentMethodType: 'bank_qr_code', qrCodeMethod: 'sepa_qr' }),
    ).toBe(false);
    expect(
      verifyQrisPaymentStatus(
        { paymentMethodType: 'bank_qr_code', qrCodeMethod: 'sepa_qr' },
        lookupOf(PAID).lookup,
      ),
    ).toEqual({ kind: 'skipped' });
  });

  test('an unset QR method is not verified', () => {
    expect(
      isQrisVerificationNeeded({ paymentMethodType: 'bank_qr_code', qrCodeMethod: null }),
    ).toBe(false);
  });

  test('the QRIS method is verified', () => {
    expect(isQrisVerificationNeeded(QRIS_METHOD)).toBe(true);
  });
});

describe('l10n_id_verify_qris_status outcome (pos_payment_method.py:16-21)', () => {
  test('without a transaction Odoo raises the missing-record UserError', () => {
    expect(verifyQrisPaymentStatus(QRIS_METHOD, () => NONE)).toEqual({
      kind: 'missing-transaction',
      message: QRIS_MISSING_TRANSACTION_MESSAGE,
    });
    expect(QRIS_MISSING_TRANSACTION_MESSAGE).toBe(
      'No QRIS transaction record is found based on this order',
    );
  });

  test('a paid aggregate answers True', () => {
    expect(verifyQrisPaymentStatus(QRIS_METHOD, () => PAID)).toEqual({
      kind: 'verified',
      paid: true,
    });
  });

  test('an unpaid aggregate answers False', () => {
    expect(verifyQrisPaymentStatus(QRIS_METHOD, () => UNPAID)).toEqual({
      kind: 'verified',
      paid: false,
    });
  });

  test('the transaction is looked up only after the guard', () => {
    const { calls, lookup } = lookupOf(PAID);
    verifyQrisPaymentStatus(QRIS_METHOD, lookup);
    expect(calls).toHaveLength(1);
  });
});
