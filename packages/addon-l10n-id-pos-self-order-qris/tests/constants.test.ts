import { describe, expect, test } from 'bun:test';

import {
  KIOSK_QRIS_REUSE_WINDOW_SECONDS,
  KIOSK_QRIS_TIMEOUT_SECONDS,
  KIOSK_QR_ACTIONS,
  KIOSK_QR_TRANSACTION_ORDER,
  QRIS_FALLBACK_TIMEOUT_MS,
  QRIS_POLL_INTERVAL_MS,
  QRIS_QR_SIZE,
} from '@odoo/addon-l10n-id-pos-self-order-qris';

// Transcribed from odoo-old/addons/l10n_id_pos_self_order_qris
// (Odoo 20 @ 67611077d3ee).
describe('l10n_id_pos_self_order_qris constants', () => {
  test('the kiosk timeout is 180 s and the reuse window is 30 s shorter', () => {
    expect(KIOSK_QRIS_TIMEOUT_SECONDS).toBe(180);
    expect(KIOSK_QRIS_REUSE_WINDOW_SECONDS).toBe(150);
  });

  test('the client fallback and poll interval are the JS values', () => {
    expect(QRIS_FALLBACK_TIMEOUT_MS).toBe(180_000);
    expect(QRIS_POLL_INTERVAL_MS).toBe(3000);
    expect(QRIS_QR_SIZE).toEqual({ width: 400, height: 400 });
  });

  test('the two kiosk actions are declared in Odoo order', () => {
    expect(KIOSK_QR_ACTIONS).toEqual(['kiosk_qr_create_payment', 'kiosk_qr_poll_payment']);
  });

  test('transactions are searched newest first', () => {
    expect(KIOSK_QR_TRANSACTION_ORDER).toBe('qris_creation_datetime desc');
  });
});
