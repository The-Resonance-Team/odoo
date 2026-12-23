import { describe, expect, test } from 'bun:test';

import { prepareInvoiceValsForCo, waitForPushOrder } from '@odoo/addon-l10n-co-pos';

// Source: l10n_co_pos/static/src/app/models/pos_order.js:8-12 and
// models/pos_order.py:7-11 (Odoo 20 @ 67611077d3ee).
describe('waitForPushOrder', () => {
  test('a Colombian POS always waits, whatever the base answer', () => {
    expect(waitForPushOrder('CO', false)).toBe(true);
    expect(waitForPushOrder('CO', true)).toBe(true);
    expect(waitForPushOrder('CO')).toBe(true);
  });

  test('another country keeps the base answer, coerced to a boolean', () => {
    expect(waitForPushOrder('MX', false)).toBe(false);
    expect(waitForPushOrder('MX', true)).toBe(true);
    expect(waitForPushOrder('MX')).toBe(false);
    expect(waitForPushOrder('MX', 'yes')).toBe(true);
    expect(waitForPushOrder(null, 0)).toBe(false);
  });
});

describe('prepareInvoiceValsForCo', () => {
  test('a refund reversing an entry gets the default credit description code', () => {
    const vals = prepareInvoiceValsForCo({ move_type: 'out_refund', reversed_entry_id: 42 }, true);
    expect(vals.l10n_co_edi_description_code_credit).toBe('1');
  });

  test('an existing credit description code is kept', () => {
    const vals = prepareInvoiceValsForCo(
      {
        move_type: 'out_refund',
        reversed_entry_id: 42,
        l10n_co_edi_description_code_credit: '5',
      },
      true,
    );
    expect(vals.l10n_co_edi_description_code_credit).toBe('5');
  });

  test('an existing falsy code is kept: dict.get defaults only on a missing key', () => {
    const vals = prepareInvoiceValsForCo(
      {
        move_type: 'out_refund',
        reversed_entry_id: 42,
        l10n_co_edi_description_code_credit: null,
      },
      true,
    );
    expect(vals.l10n_co_edi_description_code_credit).toBeNull();
  });

  test('does nothing when account.move has no credit description field', () => {
    const vals = prepareInvoiceValsForCo({ move_type: 'out_refund', reversed_entry_id: 42 }, false);
    expect('l10n_co_edi_description_code_credit' in vals).toBe(false);
  });

  test('does nothing for an invoice or a refund without a reversed entry', () => {
    const invoice = prepareInvoiceValsForCo(
      { move_type: 'out_invoice', reversed_entry_id: 42 },
      true,
    );
    expect('l10n_co_edi_description_code_credit' in invoice).toBe(false);

    const refund = prepareInvoiceValsForCo({ move_type: 'out_refund' }, true);
    expect('l10n_co_edi_description_code_credit' in refund).toBe(false);
  });

  test('a falsy reversed entry id is empty, as in Python', () => {
    const vals = prepareInvoiceValsForCo({ move_type: 'out_refund', reversed_entry_id: 0 }, true);
    expect('l10n_co_edi_description_code_credit' in vals).toBe(false);
  });

  test('returns a shallow copy and never mutates the input', () => {
    const input = { move_type: 'out_refund', reversed_entry_id: 42 };
    const vals = prepareInvoiceValsForCo(input, true);
    expect(vals).not.toBe(input);
    expect(input).toEqual({ move_type: 'out_refund', reversed_entry_id: 42 });
  });
});
