import { describe, expect, test } from 'bun:test';

import { TaxDocumentDateError } from './tax-document-date.errors';
import { resolveDocumentDate } from './tax-document-date.policy';

import type { AccountMoveDocumentInput, OrderDocumentInput } from './tax-document-date.types';

const TODAY = '2026-06-15';

function day(year: number, month: number, dayOfMonth: number): Date {
  return new Date(Date.UTC(year, month - 1, dayOfMonth, 0, 0, 0, 0));
}

function move(
  input: Partial<AccountMoveDocumentInput> & { moveType: string },
): AccountMoveDocumentInput {
  return {
    kind: 'account_move',
    state: 'posted',
    date: day(2026, 1, 10),
    invoiceDate: null,
    taxableSupplyDate: null,
    ...input,
  };
}

function order(
  kind: 'sale_order' | 'purchase_order',
  input: Partial<OrderDocumentInput>,
): OrderDocumentInput {
  return {
    kind,
    dateOrder: new Date('2026-06-30T18:00:00.000Z'),
    partnerTimezone: null,
    ...input,
  };
}

function expectErrorCode(fn: () => unknown, code: TaxDocumentDateError['code']): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(TaxDocumentDateError);
    expect((error as TaxDocumentDateError).code).toBe(code);
    return;
  }
  throw new Error(`expected a ${code} error, but no error was thrown`);
}

describe('resolveDocumentDate — account.move invoice family', () => {
  const invoiceTypes = ['out_invoice', 'in_invoice', 'out_refund', 'in_refund'] as const;

  for (const moveType of invoiceTypes) {
    test(`${moveType}: taxable_supply_date wins over invoice_date and date`, () => {
      const result = resolveDocumentDate(
        move({
          moveType,
          state: 'posted',
          date: day(2026, 1, 10),
          invoiceDate: day(2026, 2, 20),
          taxableSupplyDate: day(2026, 3, 30),
        }),
        TODAY,
      );
      expect(result).toBe('2026-03-30');
    });

    test(`${moveType}: invoice_date when taxable_supply_date is null`, () => {
      const result = resolveDocumentDate(
        move({ moveType, state: 'posted', date: day(2026, 1, 10), invoiceDate: day(2026, 2, 20) }),
        TODAY,
      );
      expect(result).toBe('2026-02-20');
    });

    test(`${moveType}: a draft with no dates uses today`, () => {
      const result = resolveDocumentDate(move({ moveType, state: 'draft' }), TODAY);
      expect(result).toBe(TODAY);
    });

    test(`${moveType}: a posted move with no dates uses the accounting date`, () => {
      const result = resolveDocumentDate(
        move({ moveType, state: 'posted', date: day(2026, 1, 10) }),
        TODAY,
      );
      expect(result).toBe('2026-01-10');
    });

    test(`${moveType}: a cancelled move with no dates uses the accounting date`, () => {
      const result = resolveDocumentDate(
        move({ moveType, state: 'cancel', date: day(2026, 1, 10) }),
        TODAY,
      );
      expect(result).toBe('2026-01-10');
    });
  }
});

describe('resolveDocumentDate — account.move non-invoice types', () => {
  for (const moveType of ['entry', 'out_receipt', 'in_receipt'] as const) {
    test(`${moveType}: always the accounting date, even with an invoice_date`, () => {
      const result = resolveDocumentDate(
        move({ moveType, state: 'posted', date: day(2026, 1, 10), invoiceDate: day(2026, 2, 20) }),
        TODAY,
      );
      expect(result).toBe('2026-01-10');
    });
  }
});

describe('resolveDocumentDate — sale.order / purchase.order', () => {
  for (const kind of ['sale_order', 'purchase_order'] as const) {
    test(`${kind}: UTC when the partner has no timezone`, () => {
      const result = resolveDocumentDate(
        order(kind, { dateOrder: new Date('2026-06-30T18:00:00.000Z'), partnerTimezone: null }),
        TODAY,
      );
      expect(result).toBe('2026-06-30');
    });

    test(`${kind}: an empty or whitespace timezone means UTC`, () => {
      expect(
        resolveDocumentDate(
          order(kind, { dateOrder: new Date('2026-06-30T18:00:00.000Z'), partnerTimezone: '' }),
          TODAY,
        ),
      ).toBe('2026-06-30');
      expect(
        resolveDocumentDate(
          order(kind, { dateOrder: new Date('2026-06-30T18:00:00.000Z'), partnerTimezone: '  ' }),
          TODAY,
        ),
      ).toBe('2026-06-30');
    });

    test(`${kind}: the day follows the partner timezone (Asia/Ho_Chi_Minh, UTC+7)`, () => {
      // 2026-06-30T18:00Z is 2026-07-01 01:00 in ICT.
      const result = resolveDocumentDate(
        order(kind, {
          dateOrder: new Date('2026-06-30T18:00:00.000Z'),
          partnerTimezone: 'Asia/Ho_Chi_Minh',
        }),
        TODAY,
      );
      expect(result).toBe('2026-07-01');
    });

    test(`${kind}: a negative-offset timezone can keep the earlier day (America/New_York)`, () => {
      // 2026-06-30T23:30Z is 2026-06-30 19:30 EDT in New York.
      const result = resolveDocumentDate(
        order(kind, {
          dateOrder: new Date('2026-06-30T23:30:00.000Z'),
          partnerTimezone: 'America/New_York',
        }),
        TODAY,
      );
      expect(result).toBe('2026-06-30');
    });

    test(`${kind}: an invalid IANA timezone name fails closed`, () => {
      expectErrorCode(
        () =>
          resolveDocumentDate(
            order(kind, {
              dateOrder: new Date('2026-06-30T18:00:00.000Z'),
              partnerTimezone: 'Not/AZone',
            }),
            TODAY,
          ),
        'invalid_timezone',
      );
    });

    test(`${kind}: a non-date date_order fails closed`, () => {
      expectErrorCode(
        () =>
          resolveDocumentDate(
            order(kind, { dateOrder: new Date('nope'), partnerTimezone: null }),
            TODAY,
          ),
        'invalid_date',
      );
    });
  }
});

describe('resolveDocumentDate — pos_order', () => {
  test('uses the date_order day in the partner timezone', () => {
    expect(
      resolveDocumentDate(
        {
          kind: 'pos_order',
          dateOrder: new Date('2026-06-30T18:00:00.000Z'),
          partnerTimezone: 'Asia/Ho_Chi_Minh',
        },
        TODAY,
      ),
    ).toBe('2026-07-01');
  });

  test('a null date_order fails closed instead of inventing a day', () => {
    expectErrorCode(
      () =>
        resolveDocumentDate({ kind: 'pos_order', dateOrder: null, partnerTimezone: null }, TODAY),
      'invalid_date',
    );
  });
});

describe('resolveDocumentDate — input validation', () => {
  test('an unknown document kind is rejected', () => {
    expectErrorCode(
      () => resolveDocumentDate({ kind: 'ledger' } as never, TODAY),
      'unsupported_document_type',
    );
  });

  test('a malformed today is rejected', () => {
    expectErrorCode(
      () => resolveDocumentDate(move({ moveType: 'entry' }), '2026-6-5'),
      'invalid_date',
    );
    expectErrorCode(
      () => resolveDocumentDate(move({ moveType: 'entry' }), 'not-a-date'),
      'invalid_date',
    );
  });

  test('a non-existent calendar day for today is rejected', () => {
    expectErrorCode(
      () => resolveDocumentDate(move({ moveType: 'entry' }), '2026-02-30'),
      'invalid_date',
    );
    expectErrorCode(
      () => resolveDocumentDate(move({ moveType: 'entry' }), '2026-13-01'),
      'invalid_date',
    );
  });

  test('a leap day is accepted in a leap year and rejected otherwise', () => {
    // A draft invoice with no dates returns today, so today's validity is observed.
    const draft = move({ moveType: 'out_invoice', state: 'draft' });
    expect(resolveDocumentDate(draft, '2024-02-29')).toBe('2024-02-29');
    expectErrorCode(() => resolveDocumentDate(draft, '2023-02-29'), 'invalid_date');
  });

  test('an out-of-domain year is rejected', () => {
    expectErrorCode(
      () => resolveDocumentDate(move({ moveType: 'entry' }), '0000-01-01'),
      'invalid_date',
    );
  });

  test('a non-date accounting date column fails closed', () => {
    expectErrorCode(
      () =>
        resolveDocumentDate(
          move({ moveType: 'entry', date: new Date('nope') as unknown as Date }),
          TODAY,
        ),
      'invalid_date',
    );
  });

  test('a non-date invoice_date or taxable_supply_date fails closed', () => {
    expectErrorCode(
      () =>
        resolveDocumentDate(
          move({ moveType: 'out_invoice', taxableSupplyDate: new Date('bad') as unknown as Date }),
          TODAY,
        ),
      'invalid_date',
    );
  });
});
