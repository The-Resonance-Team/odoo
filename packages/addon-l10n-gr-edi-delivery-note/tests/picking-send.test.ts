import { describe, expect, test } from 'bun:test';

import {
  DELIVERY_NOTE_SENT_MESSAGE,
  deliveryNoteAttachmentName,
  deliveryNoteSendError,
  deliveryNoteSendGuard,
  latestDocumentMessage,
} from '@odoo/addon-l10n-gr-edi-delivery-note';

// Ported from odoo-old/addons/l10n_gr_edi_delivery_note/models/stock_picking.py
// :393-431 (Odoo 20). The addon's send tests mock the myDATA request; the
// failing one (test_l10n_gr_edi_send_delivery_note_raises_user_error) returns
// the error '[223] Unsupported invoice type' and expects a UserError.

describe('deliveryNoteAttachmentName (stock_picking.py:399)', () => {
  test('replaces every / of the picking name', () => {
    expect(deliveryNoteAttachmentName('GWH/OUT/00001')).toBe('mydata_GWH_OUT_00001.pdf');
  });
});

describe('DELIVERY_NOTE_SENT_MESSAGE (stock_picking.py:408)', () => {
  test("is Odoo's message, typo included", () => {
    expect(DELIVERY_NOTE_SENT_MESSAGE).toBe('Delivery note successfuly sent to myDATA');
  });
});

describe('deliveryNoteSendError (stock_picking.py:420-423)', () => {
  test('prefixes the picking name and keeps the document message', () => {
    expect(deliveryNoteSendError('GWH/OUT/00001', '[223] Unsupported invoice type')).toBe(
      'Error when sending delivery note GWH/OUT/00001 to myDATA:\n\n[223] Unsupported invoice type',
    );
  });
});

describe('deliveryNoteSendGuard (stock_picking.py:426-431)', () => {
  test('no pre-error lets the send continue', () => {
    expect(deliveryNoteSendGuard({})).toBeNull();
  });

  test('any pre-error blocks the send', () => {
    expect(deliveryNoteSendGuard({ l10n_gr_edi_picking_not_done: { message: 'x' } })).toBe(
      'Please resolve all warnings before sending the Delivery Note to myDATA.',
    );
  });
});

describe('latestDocumentMessage (stock_picking.py:422)', () => {
  test('picks the document with the latest create date', () => {
    expect(
      latestDocumentMessage([
        { createDate: '2024-01-01T10:00:00', message: 'old' },
        { createDate: '2024-01-02T10:00:00', message: 'new' },
        { createDate: '2024-01-01T12:00:00', message: 'middle' },
      ]),
    ).toBe('new');
  });

  test('a date tie keeps the original order (stable sort)', () => {
    expect(
      latestDocumentMessage([
        { createDate: '2024-01-02T10:00:00', message: 'first' },
        { createDate: '2024-01-02T10:00:00', message: 'second' },
      ]),
    ).toBe('first');
  });

  test('no document gives null (Odoo would raise IndexError)', () => {
    expect(latestDocumentMessage([])).toBeNull();
  });
});
