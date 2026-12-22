import { describe, expect, test } from 'bun:test';

import {
  hasPaymentMethodWithoutJournal,
  isSwissPosOrder,
  partnerBankId,
  type PosOrderBankValues,
} from '@odoo/addon-l10n-ch-pos';

const order = (
  companyCountryCode: string | null,
  paymentMethodJournalIds: readonly (number | null)[],
): PosOrderBankValues => ({ companyCountryCode, paymentMethodJournalIds });

describe('isSwissPosOrder (l10n_ch_pos/models/pos_order.py:10)', () => {
  test('matches only the exact CH country code', () => {
    expect(isSwissPosOrder('CH')).toBe(true);
    expect(isSwissPosOrder('ch')).toBe(false);
    expect(isSwissPosOrder('FR')).toBe(false);
    expect(isSwissPosOrder('LI')).toBe(false);
    expect(isSwissPosOrder(null)).toBe(false);
  });
});

describe('hasPaymentMethodWithoutJournal (l10n_ch_pos/models/pos_order.py:12)', () => {
  test('is true when any payment method has no journal', () => {
    expect(hasPaymentMethodWithoutJournal([])).toBe(false);
    expect(hasPaymentMethodWithoutJournal([null])).toBe(true);
    expect(hasPaymentMethodWithoutJournal([3, null])).toBe(true);
    expect(hasPaymentMethodWithoutJournal([null, 3])).toBe(true);
    expect(hasPaymentMethodWithoutJournal([3, 4])).toBe(false);
  });
});

describe('partnerBankId (l10n_ch_pos/models/pos_order.py:8-14)', () => {
  const swissBank = 11;

  test('keeps the base bank for a non-Swiss order', () => {
    expect(partnerBankId(swissBank, [order('FR', [3])])).toBe(swissBank);
  });

  test('keeps the base bank when the company has no country', () => {
    expect(partnerBankId(swissBank, [order(null, [])])).toBe(swissBank);
  });

  test('keeps the company bank for a Swiss pay-later order (tests/test_frontend.py:19-67)', () => {
    // The customer-account method is pay_later and has no journal, so the
    // Swiss bank chosen by the base method stays on the invoice.
    expect(partnerBankId(swissBank, [order('CH', [null])])).toBe(swissBank);
  });

  test('clears the base bank for a Swiss order paid with a journal method', () => {
    expect(partnerBankId(swissBank, [order('CH', [3])])).toBeNull();
  });

  test('clears the base bank for a Swiss order without payments', () => {
    expect(partnerBankId(swissBank, [order('CH', [])])).toBeNull();
  });

  test('keeps the base bank when one of several payments has no journal', () => {
    expect(partnerBankId(swissBank, [order('CH', [3, null])])).toBe(swissBank);
  });

  test('returns the base answer unchanged when it is already unset', () => {
    expect(partnerBankId(null, [order('CH', [null])])).toBeNull();
    expect(partnerBankId(null, [order('CH', [3])])).toBeNull();
  });

  test('decides over every Swiss order in the recordset', () => {
    expect(partnerBankId(swissBank, [order('CH', [3]), order('CH', [null])])).toBe(swissBank);
    expect(partnerBankId(swissBank, [order('CH', [3]), order('CH', [4])])).toBeNull();
  });

  test('clears a mixed-company recordset when no Swiss order has a pay-later method', () => {
    // Odoo filters the recordset but clears the one returned value: the
    // non-Swiss order's pay-later method is not considered.
    expect(partnerBankId(swissBank, [order('CH', [3]), order('FR', [null])])).toBeNull();
    expect(partnerBankId(swissBank, [order('CH', [null]), order('FR', [3])])).toBe(swissBank);
  });

  test('leaves the base answer for an empty recordset', () => {
    expect(partnerBankId(swissBank, [])).toBe(swissBank);
  });
});
