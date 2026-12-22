import { describe, expect, test } from 'bun:test';

import {
  pkAuthToken,
  pkDebitNoteValues,
  pkDefaultEnable,
  pkEdiApplicability,
  pkIsTestMode,
  pkLineProductDefaults,
  pkPartnerEdiEnabled,
  pkShowResetToDraft,
  pkStatusAfterDraft,
  pkStatusAfterSend,
} from '@odoo/addon-l10n-pk-edi';

// res_company.py:50-56, account_move.py:65-81 and :141-156,
// account_move_send.py:8-15, account_move_line.py:37-44,
// wizard/account_debit_note.py:7-12, res_partner.py:19-26 (Odoo 20 @ 67611077d3ee).

describe('test mode and auth token (res_company.py:50-56)', () => {
  test('only the exact mode value test enables test mode', () => {
    expect(pkIsTestMode('test')).toBe(true);
    expect(pkIsTestMode('production')).toBe(false);
    expect(pkIsTestMode(null)).toBe(false);
    expect(pkIsTestMode('')).toBe(false);
  });

  test('the token follows the mode', () => {
    const tokens = { testToken: 'test-token', productionToken: 'prod-token' };
    expect(pkAuthToken({ testMode: true, ...tokens })).toBe('test-token');
    expect(pkAuthToken({ testMode: false, ...tokens })).toBe('prod-token');
    expect(pkAuthToken({ testMode: false, testToken: '', productionToken: false })).toBe(false);
  });
});

describe('pkDefaultEnable (account_move.py:141-156)', () => {
  const eligible = {
    state: 'posted',
    countryCode: 'PK',
    companyEdiEnabled: true,
    invoiceType: 'Sale Invoice',
    status: 'to_send',
  } as const;

  test('a posted PK invoice of an enabled company is eligible', () => {
    expect(pkDefaultEnable(eligible)).toBe(true);
    expect(pkDefaultEnable({ ...eligible, status: 'failed' })).toBe(true);
  });

  test('each condition can veto it', () => {
    expect(pkDefaultEnable({ ...eligible, state: 'draft' })).toBe(false);
    expect(pkDefaultEnable({ ...eligible, countryCode: 'VN' })).toBe(false);
    expect(pkDefaultEnable({ ...eligible, companyEdiEnabled: false })).toBe(false);
    expect(pkDefaultEnable({ ...eligible, invoiceType: '' })).toBe(false);
    expect(pkDefaultEnable({ ...eligible, status: 'sent' })).toBe(false);
    expect(pkDefaultEnable({ ...eligible, status: 'sent_test' })).toBe(false);
    expect(pkDefaultEnable({ ...eligible, status: false })).toBe(false);
  });
});

describe('pkEdiApplicability (account_move_send.py:8-15)', () => {
  test('the mode selects one of the two options', () => {
    expect(pkEdiApplicability(true, false)).toEqual({ l10n_pk_edi: true, l10n_pk_edi_test: false });
    expect(pkEdiApplicability(true, true)).toEqual({ l10n_pk_edi: false, l10n_pk_edi_test: true });
    expect(pkEdiApplicability(false, false)).toEqual({
      l10n_pk_edi: false,
      l10n_pk_edi_test: false,
    });
  });
});

describe('pkShowResetToDraft (account_move.py:65-81)', () => {
  test('other statuses and countries keep the super value', () => {
    expect(pkShowResetToDraft(true, 'PK', 'sent', false, 'R')).toBe(true);
    expect(pkShowResetToDraft(true, 'VN', 'sent_test', false, 'R')).toBe(true);
    expect(pkShowResetToDraft(false, 'PK', 'sent_test', true, null)).toBe(false);
  });

  test('a sent_test move keeps the button in test mode or without a reference', () => {
    expect(pkShowResetToDraft(true, 'PK', 'sent_test', true, 'R')).toBe(true);
    expect(pkShowResetToDraft(true, 'PK', 'sent_test', false, null)).toBe(true);
    expect(pkShowResetToDraft(true, 'PK', 'sent_test', false, 'R')).toBe(false);
  });
});

describe('status transitions', () => {
  test('draft resets, a send records the mode (account_move.py:59-63 and :395-398)', () => {
    expect(pkStatusAfterDraft()).toBe('to_send');
    expect(pkStatusAfterSend(true)).toBe('sent');
    expect(pkStatusAfterSend(false)).toBe('sent_test');
  });
});

describe('pkDebitNoteValues (wizard/account_debit_note.py:7-12)', () => {
  const base = { moveType: 'out_invoice' };

  test('a PK reason becomes the refund reason', () => {
    expect(pkDebitNoteValues(base, 'PK', 'Goods returned')).toEqual({
      moveType: 'out_invoice',
      refundReason: 'Goods returned',
    });
  });

  test('another country or no reason keeps the values untouched', () => {
    expect(pkDebitNoteValues(base, 'VN', 'Goods returned')).toEqual(base);
    expect(pkDebitNoteValues(base, 'PK', '')).toEqual(base);
    expect(pkDebitNoteValues(base, 'PK', null)).toEqual(base);
  });
});

describe('pkLineProductDefaults (account_move_line.py:37-44)', () => {
  const product = { saleType: '23', sroId: 7, sroItemId: 8 };

  test('a draft PK line takes all three product values', () => {
    expect(pkLineProductDefaults('PK', 'draft', product)).toEqual(product);
  });

  test('otherwise the line is left unchanged', () => {
    expect(pkLineProductDefaults('VN', 'draft', product)).toBeNull();
    expect(pkLineProductDefaults('PK', 'posted', product)).toBeNull();
  });

  test('empty product values are copied too', () => {
    expect(
      pkLineProductDefaults('PK', 'draft', { saleType: '75', sroId: null, sroItemId: null }),
    ).toEqual({
      saleType: '75',
      sroId: null,
      sroItemId: null,
    });
  });
});

describe('pkPartnerEdiEnabled (res_partner.py:19-26)', () => {
  test('the partner company wins when it exists, the current company otherwise', () => {
    expect(pkPartnerEdiEnabled({ enabled: false }, true)).toBe(false);
    expect(pkPartnerEdiEnabled({ enabled: true }, false)).toBe(true);
    expect(pkPartnerEdiEnabled(null, true)).toBe(true);
    expect(pkPartnerEdiEnabled(null, false)).toBe(false);
  });
});
