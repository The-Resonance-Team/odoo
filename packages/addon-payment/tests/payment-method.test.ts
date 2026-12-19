import { describe, expect, test } from 'bun:test';

import {
  canReturnPaymentMethodImage,
  canUnlinkPaymentMethod,
  computeIsPrimary,
  deduplicateByCode,
  findIncompatibleManualCapturePaymentMethods,
  groupPrimaryPaymentMethodIds,
  searchIsPrimaryDomain,
  sortByDisplayOrder,
  warnBeforeDisablingTokens,
  type AvailabilityReport,
} from '../index';

// Source: addons/payment/models/payment_method.py and payment_provider.py.

const method = (
  id: number,
  code: string,
  sequence: number,
  providerSequence = 1,
  providerName = 'Provider',
) => ({
  id,
  code,
  sequence,
  name: code,
  providerSequence,
  providerName,
  active: true,
  primaryPaymentMethodId: null as number | null,
});

describe('payment.method display and dedup (payment_method.py)', () => {
  test('display order is provider sequence, provider name, sequence, name', () => {
    const methods = [
      method(1, 'c', 1, 2, 'B'),
      method(2, 'b', 5, 1, 'A'),
      method(3, 'a', 1, 2, 'A'),
      method(4, 'd', 1, 1, 'A'),
    ];
    expect(sortByDisplayOrder(methods).map((pm) => pm.id)).toEqual([4, 2, 3, 1]);
  });

  test('is primary when the method has no primary parent', () => {
    expect(computeIsPrimary({ primaryPaymentMethodId: null })).toBe(true);
    expect(computeIsPrimary({ primaryPaymentMethodId: 5 })).toBe(false);
  });

  test('the is-primary search only supports in and not in', () => {
    expect(searchIsPrimaryDomain('in')).toEqual(['primary_payment_method_id', 'in', [false]]);
    expect(searchIsPrimaryDomain('not in')).toEqual([
      'primary_payment_method_id',
      'not in',
      [false],
    ]);
    expect(searchIsPrimaryDomain('=')).toBeNull();
  });

  test('deduplication keeps the best-ranked method per code', () => {
    const methods = [method(1, 'card', 2), method(2, 'card', 1), method(3, 'visa', 3)];
    expect(deduplicateByCode(methods).map((pm) => pm.id)).toEqual([2, 3]);
  });

  test('deduplication reports the dropped methods and re-sorts the report', () => {
    const methods = [method(1, 'card', 2), method(2, 'card', 1), method(3, 'visa', 3)];
    const report: AvailabilityReport<(typeof methods)[number]> = {
      paymentMethods: new Map([
        [
          { ...method(9, 'zzz', 0), sequence: 0 },
          { available: true, reason: '' },
        ],
      ]),
    };
    deduplicateByCode(methods, report);
    const entries = [...report.paymentMethods!.entries()];
    expect(entries.map(([pm]) => pm.id)).toEqual([9, 1]);
    expect(entries[1]![1]).toEqual({
      available: false,
      reason: 'Payment method with duplicate code',
    });
  });
});

describe('payment.method checks and onchanges', () => {
  test('token warning only when archiving or losing tokenization with tokens', () => {
    expect(
      warnBeforeDisablingTokens({ active: true, supportTokenization: true, relatedTokenCount: 3 }),
    ).toBeNull();
    expect(
      warnBeforeDisablingTokens({ active: true, supportTokenization: true, relatedTokenCount: 0 }),
    ).toBeNull();
    const archived = warnBeforeDisablingTokens({
      active: false,
      supportTokenization: true,
      relatedTokenCount: 2,
    });
    expect(archived?.message).toContain('2 tokens');
    const untokenized = warnBeforeDisablingTokens({
      active: true,
      supportTokenization: false,
      relatedTokenCount: 1,
    });
    expect(untokenized?.message).toContain('1 tokens');
  });

  test('manual capture incompatibilities follow effective support', () => {
    const base = {
      active: true,
      isPrimary: true,
      effectiveSupportManualCapture: 'none' as const,
      providerCaptureManually: true,
    };
    expect(
      findIncompatibleManualCapturePaymentMethods([
        { ...base, name: 'Card' },
        { ...base, name: 'Full', effectiveSupportManualCapture: 'full_only' },
        { ...base, name: 'Inactive', active: false },
        { ...base, name: 'NoCapture', providerCaptureManually: false },
      ]),
    ).toEqual(['Card']);
    expect(
      findIncompatibleManualCapturePaymentMethods([{ ...base, name: 'Brand', isPrimary: false }], {
        onlyPrimaryMethods: true,
      }),
    ).toEqual([]);
  });

  test('the unknown method cannot be deleted', () => {
    expect(canUnlinkPaymentMethod('unknown')).toBe(false);
    expect(canUnlinkPaymentMethod('card')).toBe(true);
  });

  test('only images are returned to public users', () => {
    expect(canReturnPaymentMethodImage('image')).toBe(true);
    expect(canReturnPaymentMethodImage('image_payment_form')).toBe(true);
    expect(canReturnPaymentMethodImage('name')).toBe(false);
    expect(canReturnPaymentMethodImage(null)).toBe(false);
  });

  test('primary methods group by provider, skipping brands and unknown', () => {
    const grouped = groupPrimaryPaymentMethodIds([
      { id: 1, providerId: 10, primaryPaymentMethodId: null, code: 'card' },
      { id: 2, providerId: 10, primaryPaymentMethodId: 1, code: 'visa' },
      { id: 3, providerId: 10, primaryPaymentMethodId: null, code: 'unknown' },
      { id: 4, providerId: 20, primaryPaymentMethodId: null, code: 'paypal' },
    ]);
    expect([...grouped.entries()]).toEqual([
      [10, [1]],
      [20, [4]],
    ]);
  });
});
