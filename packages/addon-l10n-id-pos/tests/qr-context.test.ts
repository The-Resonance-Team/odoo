import { describe, expect, test } from 'bun:test';

import { posQrisContext } from '@odoo/addon-l10n-id-pos';

// Ported from odoo-old/addons/l10n_id_pos/static/src/app/services/pos_store.js:4-12
// and tests/test_qris_pos.py::test_qris_qr_code_value (Odoo 20 @ 67611077d3ee).

describe('PosStore.getQRCodeValueContext (pos_store.js:5-11)', () => {
  test('the context names the pos.order and its uuid (test_qris_qr_code_value)', () => {
    expect(posQrisContext({}, '1234512345')).toEqual({
      qris_model: 'pos.order',
      qris_model_id: '1234512345',
    });
  });

  test('the base context is kept', () => {
    expect(posQrisContext({ qris_max_reuse_seconds: 1500 }, 'uuid-1')).toEqual({
      qris_max_reuse_seconds: 1500,
      qris_model: 'pos.order',
      qris_model_id: 'uuid-1',
    });
  });

  test('the QRIS keys are added last and win over base keys', () => {
    expect(posQrisContext({ qris_model: 'account.move', qris_model_id: '1' }, 'uuid-1')).toEqual({
      qris_model: 'pos.order',
      qris_model_id: 'uuid-1',
    });
  });

  test('the base context is not mutated', () => {
    const base = { other: true };
    posQrisContext(base, 'uuid-1');
    expect(base).toEqual({ other: true });
  });
});
