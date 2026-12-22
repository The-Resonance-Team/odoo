import { describe, expect, test } from 'bun:test';
import {
  getPaymentMethodSelectionCodes,
  L10N_IT_PAYMENT_METHOD_MAPPING,
  L10N_IT_PAYMENT_METHOD_SELECTION,
  moveItalianPaymentMethod,
  paymentMethodLineCode,
} from '@odoo/addon-l10n-it-edi';

describe('Italian payment methods', () => {
  test('the selection lists every MPxx code in order', () => {
    // account_payment_method_line.py:4-28.
    expect(L10N_IT_PAYMENT_METHOD_SELECTION).toHaveLength(23);
    expect(L10N_IT_PAYMENT_METHOD_SELECTION[0]).toEqual(['MP01', 'MP01 - Cash']);
    expect(L10N_IT_PAYMENT_METHOD_SELECTION[22]).toEqual(['MP23', 'MP23 - PagoPA']);
    expect(getPaymentMethodSelectionCodes()).toEqual(
      L10N_IT_PAYMENT_METHOD_SELECTION.map(([code]) => code),
    );
  });

  test('payment method lines map Odoo codes and default to MP05', () => {
    // account_payment_method_line.py:30-50.
    expect(L10N_IT_PAYMENT_METHOD_MAPPING).toEqual({
      riba: 'MP12',
      sdd: 'MP19',
      check_printing: 'MP02',
    });
    expect(paymentMethodLineCode('riba', 'IT')).toBe('MP12');
    expect(paymentMethodLineCode('sdd', 'IT')).toBe('MP19');
    expect(paymentMethodLineCode('manual', 'IT')).toBe('MP05');
    expect(paymentMethodLineCode('riba', 'FR')).toBeUndefined();
  });

  test('moves compute their payment method from the partner', () => {
    // account_move.py:150-169 and tests/test_account_move_payment_method.py.
    expect(moveItalianPaymentMethod({ countryCode: 'IT', isSaleDocument: true })).toBe('MP05');
    expect(
      moveItalianPaymentMethod({
        countryCode: 'IT',
        isSaleDocument: true,
        partnerInboundPaymentMethodCode: 'MP07',
      }),
    ).toBe('MP07');
    expect(
      moveItalianPaymentMethod({
        countryCode: 'IT',
        isSaleDocument: true,
        preferredPaymentMethodCode: 'MP12',
        partnerInboundPaymentMethodCode: 'MP07',
      }),
    ).toBe('MP12');
    expect(moveItalianPaymentMethod({ countryCode: 'IT', isSaleDocument: false })).toBe('MP05');
    expect(moveItalianPaymentMethod({ countryCode: 'FR', isSaleDocument: true })).toBe(null);
  });
});
