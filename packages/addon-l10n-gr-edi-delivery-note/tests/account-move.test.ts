import { describe, expect, test } from 'bun:test';

import {
  correlatedPickings,
  invoicesWithConnectedMarks,
} from '@odoo/addon-l10n-gr-edi-delivery-note';

// Ported from odoo-old/addons/l10n_gr_edi_delivery_note/models/account_move.py
// (Odoo 20). The addon has no unit test for these; expected values are
// transcribed from the source and the TYPES_WITH_CORRELATE_INVOICE data of
// l10n_gr_edi (1.6, 2.4, 5.1).

describe('correlatedPickings (account_move.py:14-21)', () => {
  const marked = { mydataMark: '400001', pickingTypeCode: 'outgoing' };

  test('keeps marked outgoing pickings in order', () => {
    expect(
      correlatedPickings({
        moveType: 'out_invoice',
        pickings: [marked, { mydataMark: '400002', pickingTypeCode: 'outgoing' }],
      }),
    ).toEqual([marked, { mydataMark: '400002', pickingTypeCode: 'outgoing' }]);
  });

  test('drops unmarked or non-outgoing pickings', () => {
    expect(
      correlatedPickings({
        moveType: 'out_invoice',
        pickings: [
          { mydataMark: null, pickingTypeCode: 'outgoing' },
          { mydataMark: '400001', pickingTypeCode: 'incoming' },
          marked,
        ],
      }),
    ).toEqual([marked]);
  });

  test('only customer invoices are considered', () => {
    expect(correlatedPickings({ moveType: 'out_refund', pickings: [marked] })).toEqual([]);
    expect(correlatedPickings({ moveType: 'in_invoice', pickings: [marked] })).toEqual([]);
  });
});

describe('invoicesWithConnectedMarks (account_move.py:23-34)', () => {
  test('writes the marks for a non-correlated invoice type', () => {
    expect(
      invoicesWithConnectedMarks([
        {
          values: { header_aa: '00001' },
          invoiceType: '1.1',
          correlatedMarks: ['400001', '400002'],
        },
      ]),
    ).toEqual([{ header_aa: '00001', connected_marks: ['400001', '400002'] }]);
  });

  test('an invoice without correlated notes gets an empty list', () => {
    expect(
      invoicesWithConnectedMarks([
        { values: { header_aa: '00002' }, invoiceType: '1.1', correlatedMarks: [] },
      ]),
    ).toEqual([{ header_aa: '00002', connected_marks: [] }]);
  });

  test('a correlated invoice type is skipped, leaving the key absent', () => {
    for (const invoiceType of ['1.6', '2.4', '5.1']) {
      const [values] = invoicesWithConnectedMarks([
        { values: { header_aa: '00003' }, invoiceType, correlatedMarks: ['400001'] },
      ]);
      expect(values).toEqual({ header_aa: '00003' });
      expect('connected_marks' in values).toBe(false);
    }
  });

  test('a missing type is treated as non-correlated', () => {
    expect(
      invoicesWithConnectedMarks([{ values: {}, invoiceType: null, correlatedMarks: ['400001'] }]),
    ).toEqual([{ connected_marks: ['400001'] }]);
  });
});
