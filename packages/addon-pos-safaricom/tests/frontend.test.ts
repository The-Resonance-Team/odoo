import { describe, expect, it } from 'bun:test';

import {
  buildLipaNaMpesaQrRef,
  resolveMpesaAccountReference,
  resolveMpesaTransactionDesc,
  validateSafaricomPaymentLine,
} from '../index';

describe('validateSafaricomPaymentLine', () => {
  it('rejects missing line', () => {
    expect(validateSafaricomPaymentLine(undefined)).toEqual({ ok: false, reason: 'missing' });
    expect(validateSafaricomPaymentLine(null)).toEqual({ ok: false, reason: 'missing' });
  });

  it('rejects negative amounts', () => {
    expect(validateSafaricomPaymentLine({ amount: -1 })).toEqual({ ok: false, reason: 'negative' });
  });

  it('rejects non-integer amounts', () => {
    expect(validateSafaricomPaymentLine({ amount: 10.5 })).toEqual({
      ok: false,
      reason: 'not_integer',
    });
  });

  it('accepts zero and positive integers', () => {
    expect(validateSafaricomPaymentLine({ amount: 0 })).toEqual({ ok: true });
    expect(validateSafaricomPaymentLine({ amount: 150 })).toEqual({ ok: true });
  });
});

describe('MPESA reference/description helpers', () => {
  it('uses order name when present, else falls back', () => {
    expect(resolveMpesaAccountReference('Order 001', 'uuid-1')).toBe('Order 001');
    expect(resolveMpesaAccountReference('/', 'uuid-1')).toBe('uuid-1');
    expect(resolveMpesaAccountReference('', 'uuid-1')).toBe('uuid-1');
    expect(resolveMpesaAccountReference(undefined, 'uuid-1')).toBe('uuid-1');

    expect(resolveMpesaTransactionDesc('Order 001')).toBe('Payment for Order 001');
    expect(resolveMpesaTransactionDesc('/')).toBe('POS Payment');
    expect(resolveMpesaTransactionDesc(undefined)).toBe('POS Payment');
  });

  it('builds Lipa na M-PESA QR ref as session-sequence', () => {
    expect(buildLipaNaMpesaQrRef(7, 42)).toBe('7-42');
  });
});
