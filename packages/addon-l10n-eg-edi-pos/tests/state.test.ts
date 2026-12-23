import { describe, expect, test } from 'bun:test';

import {
  POS_ETA_STATES,
  etaStatusLabel,
  planPosOrderPaid,
  stateForPreprod,
  type PosOrderPaidInput,
} from '@odoo/addon-l10n-eg-edi-pos';

// Ported from odoo-old/addons/l10n_eg_edi_pos/models/pos_order.py:16-61 and
// static/src/overrides/screens/ticket_screen.js:6-28 (Odoo 20 @ 67611077d3ee).

describe('pos.order ETA state (pos_order.py:16-61)', () => {
  test('the selection is the seven Odoo states and labels', () => {
    expect(POS_ETA_STATES).toEqual([
      { value: 'to_send', label: 'To Send' },
      { value: 'sent', label: 'Sent' },
      { value: 'sent_test', label: 'Sent (Test)' },
      { value: 'error', label: 'Error' },
      { value: 'error_test', label: 'Error (Test)' },
      { value: 'rejected', label: 'Rejected' },
      { value: 'rejected_test', label: 'Rejected (Test)' },
    ]);
  });

  test('pre-production suffixes only the terminal states', () => {
    expect(stateForPreprod('sent', true)).toBe('sent_test');
    expect(stateForPreprod('error', true)).toBe('error_test');
    expect(stateForPreprod('rejected', true)).toBe('rejected_test');
    expect(stateForPreprod('to_send', true)).toBe('to_send');
    expect(stateForPreprod('sent_test', true)).toBe('sent_test');
    expect(stateForPreprod('sent', false)).toBe('sent');
  });

  test('the ticket screen label is empty for an unknown or unset state', () => {
    expect(etaStatusLabel('rejected_test')).toBe('Rejected (Test)');
    expect(etaStatusLabel('unknown')).toBe('');
    expect(etaStatusLabel(undefined)).toBe('');
  });
});

describe('action_pos_order_paid (pos_order.py:40-56)', () => {
  const base: PosOrderPaidInput = {
    countryCode: 'EG',
    etaEnabled: true,
    isRefund: false,
    partnerIsCompany: false,
    state: 'to_send',
  };

  test('an EG sale to a company buyer is blocked before super()', () => {
    expect(planPosOrderPaid({ ...base, partnerIsCompany: true })).toEqual({
      blockBusinessBuyer: true,
      send: false,
    });
  });

  test('a refund to a company buyer is not blocked', () => {
    expect(planPosOrderPaid({ ...base, isRefund: true, partnerIsCompany: true })).toEqual({
      blockBusinessBuyer: false,
      send: true,
    });
  });

  test('an already sent order is not sent again', () => {
    expect(planPosOrderPaid({ ...base, state: 'sent' })).toEqual({
      blockBusinessBuyer: false,
      send: false,
    });
    expect(planPosOrderPaid({ ...base, state: 'sent_test' })).toEqual({
      blockBusinessBuyer: false,
      send: false,
    });
  });

  test('a rejected order is sent again', () => {
    expect(planPosOrderPaid({ ...base, state: 'rejected_test' }).send).toBe(true);
  });

  test('outside Egypt or without ETA enabled nothing happens', () => {
    expect(planPosOrderPaid({ ...base, countryCode: 'US' })).toEqual({
      blockBusinessBuyer: false,
      send: false,
    });
    expect(planPosOrderPaid({ ...base, etaEnabled: false })).toEqual({
      blockBusinessBuyer: false,
      send: false,
    });
  });
});
