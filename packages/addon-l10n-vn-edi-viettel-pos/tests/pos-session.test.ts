import { describe, expect, test } from 'bun:test';

import { applyPosSessionDefaultCustomer } from '@odoo/addon-l10n-vn-edi-viettel-pos';

// Ported from odoo-old/addons/l10n_vn_edi_viettel_pos/models/pos_session.py
// (Odoo 20 @ 67611077d3ee).

describe('applyPosSessionDefaultCustomer (pos_session.py:9-15)', () => {
  test('sets the walk-in customer as default in Vietnam', () => {
    const data = applyPosSessionDefaultCustomer({
      data: [{ id: 7, name: 'Session' }, { id: 8 }],
      countryCode: 'VN',
      walkInCustomerId: 42,
    });
    expect(data[0]?._default_customer_id).toBe(42);
    expect(data[1]).toEqual({ id: 8 });
  });

  test('leaves the data alone outside Vietnam', () => {
    const data = applyPosSessionDefaultCustomer({
      data: [{ id: 7 }],
      countryCode: 'FR',
      walkInCustomerId: 42,
    });
    expect(data[0]).toEqual({ id: 7 });
  });

  test('returns the empty list unchanged', () => {
    expect(
      applyPosSessionDefaultCustomer({ data: [], countryCode: 'VN', walkInCustomerId: 42 }),
    ).toEqual([]);
  });
});
