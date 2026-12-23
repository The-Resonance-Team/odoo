import { describe, expect, test } from 'bun:test';

import {
  ADJUSTMENT_REASONS,
  DEFAULT_ZATCA_REFUND_REASON,
  defaultZatcaRefundReason,
  l10nSaReasonValue,
  MIXED_REASONS_ERROR,
  prepareInvoiceValsSa,
  saOrderTotals,
} from '@odoo/addon-l10n-sa-pos';

const DATE_ORDER = new Date('2025-03-07T10:15:17Z');
const NOW = new Date('2025-03-08T00:00:00Z');

describe('ADJUSTMENT_REASONS (l10n_sa/models/zatca_mixin.py:6-12)', () => {
  test('the five ZATCA reasons are transcribed', () => {
    expect(ADJUSTMENT_REASONS).toEqual([
      [
        'BR-KSA-17-reason-1',
        'Cancellation or suspension of the supplies after its occurrence either wholly or partially',
      ],
      [
        'BR-KSA-17-reason-2',
        'In case of essential change or amendment in the supply, which leads to the change of the VAT due',
      ],
      [
        'BR-KSA-17-reason-3',
        'Amendment of the supply value which is pre-agreed upon between the supplier and consumer',
      ],
      ['BR-KSA-17-reason-4', 'In case of goods or services refund'],
      ['BR-KSA-17-reason-5', "In case of change in Seller's or Buyer's information"],
    ]);
  });
});

describe('_compute_l10n_sa_reason_value (pos_order.py:37-40)', () => {
  test('a known reason maps to its label', () => {
    expect(l10nSaReasonValue('BR-KSA-17-reason-4')).toBe('In case of goods or services refund');
  });

  test('unset or unknown reasons have no value', () => {
    expect(l10nSaReasonValue(false)).toBeUndefined();
    expect(l10nSaReasonValue(undefined)).toBeUndefined();
    expect(l10nSaReasonValue('BR-KSA-17-reason-9')).toBeUndefined();
  });
});

describe('_get_l10n_sa_totals (pos_order.py:14-19)', () => {
  test('the Odoo contract keys carry the order totals', () => {
    expect(saOrderTotals(115.5, 15.5)).toEqual({ total_amount: 115.5, total_tax: 15.5 });
  });
});

describe('_prepare_invoice_vals (pos_order.py:21-35)', () => {
  test('outside SA no value is added, even with conflicting reasons', () => {
    expect(
      prepareInvoiceValsSa({
        companyCountryCode: 'AE',
        reasons: ['BR-KSA-17-reason-1', false],
        dateOrder: DATE_ORDER,
        now: NOW,
      }),
    ).toEqual({});
  });

  test('a single order keeps its date_order', () => {
    expect(
      prepareInvoiceValsSa({
        companyCountryCode: 'SA',
        reasons: ['BR-KSA-17-reason-4'],
        dateOrder: DATE_ORDER,
        now: NOW,
      }),
    ).toEqual({
      l10n_sa_confirmation_datetime: DATE_ORDER,
      l10n_sa_reason: 'BR-KSA-17-reason-4',
    });
  });

  test('a single order without a reason keeps false', () => {
    expect(
      prepareInvoiceValsSa({
        companyCountryCode: 'SA',
        reasons: [false],
        dateOrder: DATE_ORDER,
        now: NOW,
      }),
    ).toEqual({ l10n_sa_confirmation_datetime: DATE_ORDER, l10n_sa_reason: false });
  });

  test('a consolidated invoice uses now and the shared reason', () => {
    expect(
      prepareInvoiceValsSa({
        companyCountryCode: 'SA',
        reasons: ['BR-KSA-17-reason-4', 'BR-KSA-17-reason-4'],
        dateOrder: DATE_ORDER,
        now: NOW,
      }),
    ).toEqual({ l10n_sa_confirmation_datetime: NOW, l10n_sa_reason: 'BR-KSA-17-reason-4' });
  });

  test('all orders without a reason consolidate to false', () => {
    expect(
      prepareInvoiceValsSa({
        companyCountryCode: 'SA',
        reasons: [false, false],
        dateOrder: DATE_ORDER,
        now: NOW,
      }),
    ).toEqual({ l10n_sa_confirmation_datetime: NOW, l10n_sa_reason: false });
  });

  test('an empty order set behaves like a consolidation with no reason', () => {
    expect(
      prepareInvoiceValsSa({
        companyCountryCode: 'SA',
        reasons: [],
        dateOrder: DATE_ORDER,
        now: NOW,
      }),
    ).toEqual({ l10n_sa_confirmation_datetime: NOW, l10n_sa_reason: false });
  });

  test('different reasons are refused', () => {
    expect(() =>
      prepareInvoiceValsSa({
        companyCountryCode: 'SA',
        reasons: ['BR-KSA-17-reason-1', 'BR-KSA-17-reason-2'],
        dateOrder: DATE_ORDER,
        now: NOW,
      }),
    ).toThrow(MIXED_REASONS_ERROR);
  });

  test('a set reason mixed with an unset one is a difference too', () => {
    expect(() =>
      prepareInvoiceValsSa({
        companyCountryCode: 'SA',
        reasons: ['BR-KSA-17-reason-1', false],
        dateOrder: DATE_ORDER,
        now: NOW,
      }),
    ).toThrow(MIXED_REASONS_ERROR);
  });

  test("the message is Odoo's", () => {
    expect(MIXED_REASONS_ERROR).toBe(
      'You cannot create a consolidated invoice for POS orders with different ZATCA refund reasons.',
    );
  });
});

describe('AddZatcaRefundReasonPopup default (add_zatca_refund_reason_popup.js:19)', () => {
  test('an unset reason falls back to the refund reason', () => {
    expect(DEFAULT_ZATCA_REFUND_REASON).toBe('BR-KSA-17-reason-4');
    expect(defaultZatcaRefundReason(false)).toBe('BR-KSA-17-reason-4');
    expect(defaultZatcaRefundReason(undefined)).toBe('BR-KSA-17-reason-4');
  });

  test('a set reason is kept', () => {
    expect(defaultZatcaRefundReason('BR-KSA-17-reason-2')).toBe('BR-KSA-17-reason-2');
  });
});
