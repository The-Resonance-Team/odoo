import { describe, expect, it } from 'bun:test';

import { addSafaricomTransactionIds } from '../index';

describe('addSafaricomTransactionIds', () => {
  it('maps safaricom_transaction_id onto receipt payment lines (Odoo receipt)', () => {
    const payments = [
      { id: 1, name: 'Cash' },
      { id: 2, name: 'M-Pesa' },
      { id: 3, name: 'Card' },
    ];
    const records = [
      { id: 1, safaricom_transaction_id: null },
      { id: 2, safaricom_transaction_id: 'ABC123' },
      { id: 3 },
    ];

    expect(addSafaricomTransactionIds(payments, records)).toEqual([
      { id: 1, name: 'Cash', safaricom_transaction_id: '' },
      { id: 2, name: 'M-Pesa', safaricom_transaction_id: 'ABC123' },
      { id: 3, name: 'Card', safaricom_transaction_id: '' },
    ]);
  });

  it('preserves original fields and returns empty string for unknown ids', () => {
    const out = addSafaricomTransactionIds([{ id: 99, amount: 5 }], []);
    expect(out[0]).toEqual({ id: 99, amount: 5, safaricom_transaction_id: '' });
  });
});
