import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_LATE_PAYMENT_PENALTIES_RATE,
  planLatePaymentPenalties,
  type CompanyPenaltyRatesInput,
  type PenaltyMove,
} from '@odoo/addon-l10n-fr-pdp-penalty-rate';

const TODAY = '2026-07-15';

function move(overrides: Partial<PenaltyMove> & Pick<PenaltyMove, 'id'>): PenaltyMove {
  return {
    companyId: 'company-1',
    invoiceDate: '2026-07-15',
    state: 'posted',
    moveType: 'out_invoice',
    companyApplicable: true,
    ...overrides,
  };
}

function settings(
  overrides: Partial<Omit<CompanyPenaltyRatesInput, 'periodStarts'>> = {},
): Omit<CompanyPenaltyRatesInput, 'periodStarts'> {
  return {
    automatic: false,
    ediMode: 'test',
    manualRate: DEFAULT_LATE_PAYMENT_PENALTIES_RATE,
    ...overrides,
  };
}

describe('planLatePaymentPenalties', () => {
  // Transcribed from test_manual_rate_is_snapshotted_when_invoice_is_posted
  // (tests/test_late_payment_penalties.py:106-117).
  test('snapshots the manual rate at posting time', () => {
    const configuration = settings({ manualRate: 12.4 });
    const [assignment] = planLatePaymentPenalties(
      [move({ id: 1, invoiceDate: '2026-06-30' })],
      { 'company-1': configuration },
      { today: TODAY },
    );
    expect(assignment).toMatchObject({
      companyId: 'company-1',
      periodStart: '2026-01-01',
      moveIds: [1],
      rate: 12.4,
      warning: null,
    });
    configuration.manualRate = 15;
    expect(assignment.rate).toBe(12.4);
  });

  // Transcribed from test_iap_rate_is_requested_once_for_current_semester
  // (tests/test_late_payment_penalties.py:119-156).
  test('resolves one rate per company and semester', () => {
    const calls: string[][] = [];
    const assignments = planLatePaymentPenalties(
      [move({ id: 1 }), move({ id: 2 })],
      {
        'company-1': settings({
          automatic: true,
          getRates: (periodStarts) => {
            calls.push([...periodStarts]);
            return { '2026-07-01': 12.4 };
          },
        }),
      },
      { today: TODAY },
    );
    expect(calls).toEqual([['2026-07-01']]);
    expect(assignments).toHaveLength(1);
    expect(assignments[0]).toMatchObject({ moveIds: [1, 2], rate: 12.4 });
  });

  // Transcribed from test_iap_rates_are_requested_in_batch
  // (tests/test_late_payment_penalties.py:158-207).
  test('batches every semester of a company into one request', () => {
    const companyOneCalls: string[][] = [];
    const assignments = planLatePaymentPenalties(
      [
        move({ id: 1, invoiceDate: '2026-06-30' }),
        move({ id: 2, invoiceDate: '2026-07-15' }),
        move({ id: 3, companyId: 'company-2' }),
      ],
      {
        'company-1': settings({
          automatic: true,
          getRates: (periodStarts) => {
            companyOneCalls.push([...periodStarts]);
            return { '2026-01-01': 12.15, '2026-07-01': 12.4 };
          },
        }),
        'company-2': settings({ manualRate: 11 }),
      },
      { today: TODAY },
    );
    expect(companyOneCalls).toEqual([['2026-01-01', '2026-07-01']]);
    expect(assignments.map((assignment) => assignment.rate)).toEqual([12.15, 12.4, 11]);
  });

  // Transcribed from test_automatic_rate_does_not_replace_company_manual_rate
  // (tests/test_late_payment_penalties.py:241-267).
  test('an automatic rate does not replace the company manual rate', () => {
    const configuration = settings({
      automatic: true,
      manualRate: 12.4,
      getRates: () => ({ '2026-01-01': 12.15 }),
    });
    const [assignment] = planLatePaymentPenalties(
      [move({ id: 1, invoiceDate: '2026-06-30' })],
      { 'company-1': configuration },
      { today: TODAY },
    );
    expect(assignment.rate).toBe(12.15);
    expect(configuration.manualRate).toBe(12.4);
  });

  // Transcribed from test_iap_failure_keeps_rate_and_retries_on_next_invoice
  // (tests/test_late_payment_penalties.py:269-318).
  test('falls back to the manual rate with a warning when no rate resolves', () => {
    const [assignment] = planLatePaymentPenalties(
      [move({ id: 1 })],
      {
        'company-1': settings({
          automatic: true,
          manualRate: 12.15,
          getRates: () => ({}),
        }),
      },
      { today: TODAY },
    );
    expect(assignment.rate).toBe(12.15);
    expect(assignment.warning).toContain('could not be updated');
    expect(assignment.warning).toContain('12.15%');
  });

  test('a resolved rate of zero is not a missing rate', () => {
    const [assignment] = planLatePaymentPenalties(
      [move({ id: 1 })],
      {
        'company-1': settings({
          automatic: true,
          getRates: () => ({ '2026-07-01': 0 }),
        }),
      },
      { today: TODAY },
    );
    expect(assignment.rate).toBe(0);
    expect(assignment.warning).toBeNull();
  });

  // Transcribed from test_automatic_rate_is_fetched_for_backdated_invoice
  // (tests/test_late_payment_penalties.py:337-359).
  test('uses the invoice semester for a backdated invoice', () => {
    const calls: string[][] = [];
    const assignments = planLatePaymentPenalties(
      [move({ id: 1, invoiceDate: '2025-01-15' }), move({ id: 2, invoiceDate: '2025-03-15' })],
      {
        'company-1': settings({
          automatic: true,
          getRates: (periodStarts) => {
            calls.push([...periodStarts]);
            return { '2025-01-01': 13.15 };
          },
        }),
      },
      { today: TODAY },
    );
    expect(calls).toEqual([['2025-01-01']]);
    expect(assignments).toHaveLength(1);
    expect(assignments[0].moveIds).toEqual([1, 2]);
    expect(assignments[0].rate).toBe(13.15);
  });

  // Transcribed from test_manual_rate_is_used_for_backdated_invoice
  // (tests/test_late_payment_penalties.py:361-374).
  test('does not query rates for a manual backdated invoice', () => {
    const [assignment] = planLatePaymentPenalties(
      [move({ id: 1, invoiceDate: '2025-12-31' })],
      {
        'company-1': settings({
          manualRate: 12.4,
          getRates: () => {
            throw new Error('must not query the cache');
          },
        }),
      },
      { today: TODAY },
    );
    expect(assignment.periodStart).toBe('2025-07-01');
    expect(assignment.rate).toBe(12.4);
  });

  // Transcribed from test_multicompany_uses_the_journal_company_rate
  // (tests/test_late_payment_penalties.py:376-391).
  test('uses the move company rate in a multicompany batch', () => {
    const assignments = planLatePaymentPenalties(
      [move({ id: 1, companyId: 'company-2' })],
      {
        'company-1': settings({ manualRate: 11 }),
        'company-2': settings({ manualRate: 13 }),
      },
      { today: TODAY },
    );
    expect(assignments).toHaveLength(1);
    expect(assignments[0].companyId).toBe('company-2');
    expect(assignments[0].rate).toBe(13);
  });

  // Transcribed from test_rate_is_not_applied_outside_e_invoicing_scope
  // (tests/test_late_payment_penalties.py:393-405): the move keeps the field
  // default because no assignment is produced.
  test('does not assign outside the e-invoicing scope', () => {
    const assignments = planLatePaymentPenalties(
      [move({ id: 1, companyApplicable: false })],
      { 'company-1': settings({ manualRate: 12.4 }) },
      { today: TODAY },
    );
    expect(assignments).toEqual([]);
    expect(DEFAULT_LATE_PAYMENT_PENALTIES_RATE).toBe(10);
  });

  // Transcribed from test_iap_is_not_called_for_vendor_bills_or_receipts
  // (tests/test_late_payment_penalties.py:418-434).
  test('skips vendor bills and receipts', () => {
    const assignments = planLatePaymentPenalties(
      [move({ id: 1, moveType: 'in_invoice' }), move({ id: 2, moveType: 'out_receipt' })],
      { 'company-1': settings({ automatic: true }) },
      { today: TODAY },
    );
    expect(assignments).toEqual([]);
  });

  // Transcribed from test_customer_credit_note_uses_late_payment_penalties_rate
  // (tests/test_late_payment_penalties.py:461-472).
  test('applies to customer credit notes', () => {
    const assignments = planLatePaymentPenalties(
      [move({ id: 1, moveType: 'out_refund' })],
      { 'company-1': settings({ manualRate: 12.4 }) },
      { today: TODAY },
    );
    expect(assignments.map((assignment) => assignment.rate)).toEqual([12.4]);
  });

  test('skips moves that are not posted', () => {
    expect(
      planLatePaymentPenalties(
        [move({ id: 1, state: 'draft' })],
        { 'company-1': settings() },
        { today: TODAY },
      ),
    ).toEqual([]);
  });

  test('a missing invoice date uses today, like fields.Date.today()', () => {
    const [assignment] = planLatePaymentPenalties(
      [move({ id: 1, invoiceDate: null })],
      { 'company-1': settings() },
      { today: TODAY },
    );
    expect(assignment.periodStart).toBe('2026-07-01');
  });

  test('groups the same semester of different companies separately', () => {
    const assignments = planLatePaymentPenalties(
      [move({ id: 1, companyId: 'company-1' }), move({ id: 2, companyId: 'company-2' })],
      {
        'company-1': settings({ manualRate: 11 }),
        'company-2': settings({ manualRate: 13 }),
      },
      { today: TODAY },
    );
    expect(assignments).toHaveLength(2);
    expect(assignments[0].moveIds).toEqual([1]);
    expect(assignments[1].moveIds).toEqual([2]);
  });
});
