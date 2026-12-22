import { describe, expect, test } from 'bun:test';

import {
  idPosQrisRecordDomain,
  idPosQrisSupportedModels,
  POS_ORDER_MODEL,
  POS_ORDER_QRIS_LINK_FIELD,
} from '@odoo/addon-l10n-id-pos';

// Ported from odoo-old/addons/l10n_id_pos/models/qris_transaction.py and
// models/pos_order.py (Odoo 20 @ 67611077d3ee), together with the two related
// cases of tests/test_qris_pos.py.

describe('_get_supported_models (qris_transaction.py:7-8)', () => {
  test('pos.order is appended to the base list (test_qris_transaction_allow_pos_order)', () => {
    expect(idPosQrisSupportedModels(['account.move'])).toEqual(['account.move', 'pos.order']);
    expect(POS_ORDER_MODEL).toBe('pos.order');
  });

  test('the base order is kept and the input is not mutated', () => {
    const base = ['account.move', 'sale.order'] as const;
    expect(idPosQrisSupportedModels(base)).toEqual(['account.move', 'sale.order', 'pos.order']);
    expect(base).toEqual(['account.move', 'sale.order']);
  });

  test('an empty base list supports only pos.order', () => {
    expect(idPosQrisSupportedModels([])).toEqual(['pos.order']);
  });
});

describe('_get_record (qris_transaction.py:10-15)', () => {
  test('a pos.order is searched by uuid, not id (test_qris_link_with_pos_order)', () => {
    expect(idPosQrisRecordDomain('pos.order', '1234512345')).toEqual([
      { field: 'uuid', operator: '=', value: '1234512345' },
    ]);
  });

  test('another model delegates to the base implementation', () => {
    expect(idPosQrisRecordDomain('account.move', '1')).toBeNull();
    expect(idPosQrisRecordDomain('new.model', '1')).toBeNull();
  });

  test('the domain value is the raw model_id string', () => {
    expect(idPosQrisRecordDomain('pos.order', '00042')?.[0]?.value).toBe('00042');
  });
});

describe('pos.order field mapping (pos_order.py:8-10)', () => {
  test('the QRIS transaction link field is a grouped many2many', () => {
    expect(POS_ORDER_QRIS_LINK_FIELD).toEqual({
      name: 'l10n_id_qris_transaction_ids',
      type: 'many2many',
      comodel: 'l10n_id.qris.transaction',
      groups: 'account.group_account_invoice',
    });
  });
});
