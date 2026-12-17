import { describe, expect, test } from 'bun:test';

import {
  computeNextPreNumberedCheckNumber,
  planPrintChecks,
  resolveCheckLayout,
  selectPaymentsToPrint,
  type PrintablePayment,
} from '@odoo/addon-account-check-printing';

// Source: odoo-old/addons/account_check_printing/models/account_payment.py
// (Odoo 20 @ 67611077d3ee).
function payment(overrides: Partial<PrintablePayment> = {}): PrintablePayment {
  return {
    id: 1,
    paymentMethodCode: 'check_printing',
    isSent: false,
    journalId: 10,
    state: 'paid',
    ...overrides,
  };
}

describe('print_checks validation (:151-160)', () => {
  test('no printable payment is an error', () => {
    expect(selectPaymentsToPrint([])).toEqual({
      kind: 'error',
      message:
        "Payments to print as a checks must have 'Check' selected as payment method and " +
        'not have already been reconciled',
    });
    expect(
      selectPaymentsToPrint([payment({ paymentMethodCode: 'manual' }), payment({ isSent: true })]),
    ).toEqual({
      kind: 'error',
      message:
        "Payments to print as a checks must have 'Check' selected as payment method and " +
        'not have already been reconciled',
    });
  });

  test('one batch must share a bank journal', () => {
    expect(selectPaymentsToPrint([payment(), payment({ id: 2, journalId: 11 })])).toEqual({
      kind: 'error',
      message:
        'In order to print multiple checks at once, they must belong to the same bank journal.',
    });
  });

  test('only check payments not sent are valid', () => {
    const valid = payment();
    expect(
      selectPaymentsToPrint([
        valid,
        payment({ id: 2, paymentMethodCode: 'manual' }),
        payment({ id: 3, isSent: true }),
      ]),
    ).toEqual({ kind: 'valid', payments: [valid] });
  });
});

describe('next pre-numbered check (:171-178)', () => {
  test('last number plus one keeps its width', () => {
    expect(computeNextPreNumberedCheckNumber('00042')).toBe('00043');
    expect(computeNextPreNumberedCheckNumber(null)).toBe('1');
  });

  test('past the int32 limit the number still increments (test file:212-232)', () => {
    expect(computeNextPreNumberedCheckNumber('2147483647')).toBe('2147483648');
  });
});

describe('do_print_checks layout (:198-203)', () => {
  test('the journal layout wins over the company one', () => {
    expect(resolveCheckLayout('journal.layout', 'company.layout')).toEqual({
      kind: 'ok',
      layout: 'journal.layout',
    });
    expect(resolveCheckLayout(null, 'company.layout')).toEqual({
      kind: 'ok',
      layout: 'company.layout',
    });
  });

  test('a missing or disabled layout redirects to the settings', () => {
    expect(resolveCheckLayout(null, null)).toEqual({
      kind: 'redirect',
      message:
        "You have to choose a check layout. For this, go in Invoicing/Accounting Settings, search for 'Checks layout' and set one.",
      buttonLabel: 'Go to the configuration panel',
    });
    expect(resolveCheckLayout('disabled', 'company.layout').kind).toBe('redirect');
  });
});

describe('planPrintChecks', () => {
  test('without manual sequencing the wizard gets the ids and next number', () => {
    expect(
      planPrintChecks({
        payments: [payment()],
        manualSequencing: false,
        lastCheckNumber: '00042',
        journalLayout: null,
        companyLayout: null,
      }),
    ).toEqual({ kind: 'wizard', paymentIds: [1], nextCheckNumber: '00043' });
  });

  test('with manual sequencing drafts are posted and checks printed', () => {
    expect(
      planPrintChecks({
        payments: [payment({ state: 'draft' }), payment({ id: 2, state: 'paid' })],
        manualSequencing: true,
        lastCheckNumber: null,
        journalLayout: null,
        companyLayout: 'company.layout',
      }),
    ).toEqual({
      kind: 'print',
      layout: 'company.layout',
      paymentIds: [1, 2],
      postDraftIds: [1],
    });
  });

  test('a missing layout redirects after the draft post plan', () => {
    expect(
      planPrintChecks({
        payments: [payment({ state: 'draft' })],
        manualSequencing: true,
        lastCheckNumber: null,
        journalLayout: null,
        companyLayout: null,
      }),
    ).toEqual({
      kind: 'redirect',
      message:
        "You have to choose a check layout. For this, go in Invoicing/Accounting Settings, search for 'Checks layout' and set one.",
      buttonLabel: 'Go to the configuration panel',
      postDraftIds: [1],
    });
  });

  test('an invalid selection never reaches the layout', () => {
    expect(
      planPrintChecks({
        payments: [],
        manualSequencing: true,
        lastCheckNumber: null,
        journalLayout: 'journal.layout',
        companyLayout: null,
      }),
    ).toEqual({
      kind: 'error',
      message:
        "Payments to print as a checks must have 'Check' selected as payment method and " +
        'not have already been reconciled',
    });
  });
});
