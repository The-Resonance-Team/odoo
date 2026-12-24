import { describe, expect, test } from 'bun:test';

import {
  getPaymentMethodInformation,
  WIRE_TRANSFER_PAYMENT_METHOD,
} from '@odoo/addon-account-payment-custom';

// Source: odoo-old/addons/account_payment_custom/models/account_payment_method.py
// (Odoo 20 @ 67611077d3ee), _get_payment_method_information (:9-13).

describe('_get_payment_method_information (:9-13)', () => {
  test('the wire transfer method is unique and for bank journals', () => {
    // Odoo test_wire_transfer_accounting_configuration
    // (tests/test_payment_provider.py:20-24) asserts the journal method line
    // with code wire_transfer, which is created from this entry.
    const information = getPaymentMethodInformation({});
    expect(information.wire_transfer).toEqual({ mode: 'unique', type: ['bank'] });
    expect(WIRE_TRANSFER_PAYMENT_METHOD).toEqual({ mode: 'unique', type: ['bank'] });
  });

  test('the base entries are kept and the input is not mutated', () => {
    const base = { manual: { mode: 'multi', type: ['bank', 'cash'] } };
    const information = getPaymentMethodInformation(base);
    expect(information.manual).toEqual({ mode: 'multi', type: ['bank', 'cash'] });
    expect(base).toEqual({ manual: { mode: 'multi', type: ['bank', 'cash'] } });
  });

  test('an existing wire transfer entry is replaced', () => {
    const information = getPaymentMethodInformation({
      wire_transfer: { mode: 'multi', type: ['cash'] },
    });
    expect(information.wire_transfer).toEqual({ mode: 'unique', type: ['bank'] });
  });
});
