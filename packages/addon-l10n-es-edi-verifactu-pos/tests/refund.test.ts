import { describe, expect, test } from 'bun:test';

import {
  REFUND_REASONS,
  popupDefaultRefundReason,
  refundInfoDecision,
  refundReasonFromPopupPayload,
  refundReasonTypes,
} from '@odoo/addon-l10n-es-edi-verifactu-pos';

describe('refund reasons', () => {
  // l10n_es/models/account_move.py:168-177
  test('the l10n_es selection, English source strings', () => {
    expect(REFUND_REASONS).toEqual([
      { value: 'R1', name: 'R1: Art. 80.1, 80.2, 80.6 and rights founded error' },
      { value: 'R2', name: 'R2: Art. 80.3' },
      { value: 'R3', name: 'R3: Art. 80.4' },
      { value: 'R4', name: 'R4: Art. 80 - other' },
      { value: 'R5', name: 'R5: Corrective invoice for simplified invoices' },
    ]);
  });

  test('the POS config mapping returns value/name pairs', () => {
    // l10n_es_edi_verifactu_pos/models/pos_config.py:16-20
    expect(refundReasonTypes(REFUND_REASONS)[0]).toEqual({
      value: 'R1',
      name: 'R1: Art. 80.1, 80.2, 80.6 and rights founded error',
    });
    expect(refundReasonTypes([])).toEqual([]);
  });

  test('the popup defaults to R4', () => {
    // add_verifactu_refund_reason_popup.js:16-21
    expect(popupDefaultRefundReason(null)).toBe('R4');
    expect(popupDefaultRefundReason('R2')).toBe('R2');
  });
});

describe('ticket screen refund decision', () => {
  // l10n_es_edi_verifactu_pos/static/src/app/screens/ticket_screen/ticket_screen.js:7-23
  test('nothing happens without Veri*Factu', () => {
    expect(
      refundInfoDecision({ verifactuRequired: false, orderToInvoice: true, currentReason: null }),
    ).toEqual({ action: 'none' });
  });

  test('a non-invoiced order refunds as R5 without a popup (tour refund_not_invoiced)', () => {
    expect(
      refundInfoDecision({ verifactuRequired: true, orderToInvoice: false, currentReason: null }),
    ).toEqual({ action: 'set_reason', reason: 'R5' });
  });

  test('an invoiced order asks for the reason in a popup (tour refund_invoiced)', () => {
    expect(
      refundInfoDecision({ verifactuRequired: true, orderToInvoice: true, currentReason: null }),
    ).toEqual({ action: 'popup', defaultReason: 'R4' });
    expect(
      refundInfoDecision({ verifactuRequired: true, orderToInvoice: true, currentReason: 'R2' }),
    ).toEqual({ action: 'popup', defaultReason: 'R2' });
  });

  test('the popup payload is applied only when returned', () => {
    expect(refundReasonFromPopupPayload({ l10n_es_invoice_type: 'R2' })).toBe('R2');
    expect(refundReasonFromPopupPayload(null)).toBeNull();
  });
});
