import { describe, expect, test } from 'bun:test';

import {
  latePaymentPenaltyNote,
  latePaymentPenaltyWarning,
  withLatePaymentPenaltyNote,
} from '@odoo/addon-l10n-fr-pdp-penalty-rate';

describe('latePaymentPenaltyNote', () => {
  // Transcribed from tests/test_late_payment_penalties.py:113-117.
  test('formats the annual rate', () => {
    expect(latePaymentPenaltyNote(12.4)).toBe(
      'Late payment penalties at an annual rate of 12.40% are applied if the payment is made after the due date.',
    );
    expect(latePaymentPenaltyNote(10)).toContain('annual rate of 10%');
  });
});

describe('latePaymentPenaltyWarning', () => {
  test('formats the fallback rate', () => {
    expect(latePaymentPenaltyWarning(12.15)).toBe(
      'The late payment penalty rate could not be updated. The current rate of 12.15% was used. If necessary, reset the invoice to draft and adjust the rate manually in the Accounting settings, or contact Odoo Support.',
    );
  });
});

describe('withLatePaymentPenaltyNote', () => {
  test('adds PMD to a non-empty notes mapping', () => {
    expect(withLatePaymentPenaltyNote({ AAB: 'terms' }, 12.4)).toEqual({
      AAB: 'terms',
      PMD: 'Late payment penalties at an annual rate of 12.40% are applied if the payment is made after the due date.',
    });
  });

  test('leaves null and empty mappings unchanged, like the Python truthiness check', () => {
    expect(withLatePaymentPenaltyNote(null, 12.4)).toBeNull();
    expect(withLatePaymentPenaltyNote(undefined, 12.4)).toBeUndefined();
    expect(withLatePaymentPenaltyNote({}, 12.4)).toEqual({});
  });
});
