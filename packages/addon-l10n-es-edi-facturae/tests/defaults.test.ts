import { describe, expect, test } from 'bun:test';

import { defaultPaymentMeans, defaultReasonCode } from '@odoo/addon-l10n-es-edi-facturae';

// Source: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py:158-168
// (Odoo 20 @ 67611077d3ee).

describe('defaultReasonCode (account_move.py:158-161)', () => {
  test('a Spanish move defaults to 10 and keeps its own code', () => {
    expect(defaultReasonCode('ES', null)).toBe('10');
    expect(defaultReasonCode('ES', '01')).toBe('01');
  });

  test('another country keeps what it has', () => {
    expect(defaultReasonCode('BE', null)).toBeNull();
    expect(defaultReasonCode('BE', '01')).toBe('01');
  });
});

describe('defaultPaymentMeans (account_move.py:163-168)', () => {
  test('a Spanish move defaults to 04 and keeps its own means', () => {
    expect(defaultPaymentMeans('ES', null)).toBe('04');
    expect(defaultPaymentMeans('ES', '14')).toBe('14');
  });

  test('another country keeps what it has', () => {
    expect(defaultPaymentMeans('BE', null)).toBeNull();
  });
});
