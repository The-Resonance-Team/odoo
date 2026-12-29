// Odoo 20 source: sale_loyalty/models/sale_order.py:800-870 (the program and
// trigger domains, the program timezone and the confirmed transaction date)
// and sale_loyalty/tests/test_program_rules.py:334-478 (validity dates and
// timezones).
import { describe, expect, test } from 'bun:test';

import {
  computeConfirmedTransactionDate,
  dateInTimezone,
  isProgramApplicable,
  isProgramUsageLimitReached,
  isTriggerApplicable,
  selectProgramTimezone,
} from '../index';

import type { ProgramDomainFields, TriggerDomainFields } from '../index';

function program(overrides: Partial<ProgramDomainFields> = {}): ProgramDomainFields {
  return {
    active: true,
    saleOk: true,
    companyMatches: true,
    pricelistIds: [],
    orderPricelistId: null,
    dateFrom: null,
    dateTo: null,
    ...overrides,
  };
}

function trigger(overrides: Partial<TriggerDomainFields> = {}): TriggerDomainFields {
  return {
    active: true,
    programSaleOk: true,
    companyMatches: true,
    programPricelistIds: [],
    orderPricelistId: null,
    programDateFrom: null,
    programDateTo: null,
    ...overrides,
  };
}

describe('isProgramApplicable (_get_program_domain, sale_order.py:800-820)', () => {
  test('active, sale_ok, company and no restriction', () => {
    expect(isProgramApplicable(program(), '2026-06-15')).toBe(true);
  });

  test('an inactive program or one not on sales is excluded', () => {
    expect(isProgramApplicable(program({ active: false }), '2026-06-15')).toBe(false);
    expect(isProgramApplicable(program({ saleOk: false }), '2026-06-15')).toBe(false);
    expect(isProgramApplicable(program({ companyMatches: false }), '2026-06-15')).toBe(false);
  });

  test('an empty pricelist restriction accepts any order pricelist', () => {
    expect(isProgramApplicable(program({ orderPricelistId: 7n }), '2026-06-15')).toBe(true);
  });

  test('a non-empty pricelist restriction needs the order pricelist', () => {
    expect(
      isProgramApplicable(program({ pricelistIds: [3n, 7n], orderPricelistId: 7n }), '2026-06-15'),
    ).toBe(true);
    expect(
      isProgramApplicable(program({ pricelistIds: [3n], orderPricelistId: 7n }), '2026-06-15'),
    ).toBe(false);
    expect(isProgramApplicable(program({ pricelistIds: [3n] }), '2026-06-15')).toBe(false);
  });

  test('date_from and date_to are inclusive', () => {
    // test_program_rules_validity_dates (test_program_rules.py:334-401).
    expect(isProgramApplicable(program({ dateTo: '2026-06-14' }), '2026-06-15')).toBe(false);
    expect(isProgramApplicable(program({ dateTo: '2026-06-15' }), '2026-06-15')).toBe(true);
    expect(isProgramApplicable(program({ dateFrom: '2026-06-16' }), '2026-06-15')).toBe(false);
    expect(isProgramApplicable(program({ dateFrom: '2026-06-15' }), '2026-06-15')).toBe(true);
    expect(
      isProgramApplicable(program({ dateFrom: '2026-06-15', dateTo: '2026-06-15' }), '2026-06-15'),
    ).toBe(true);
  });
});

describe('isTriggerApplicable (_get_trigger_domain, sale_order.py:822-842)', () => {
  test('checks the rule and its program fields', () => {
    expect(isTriggerApplicable(trigger(), '2026-06-15')).toBe(true);
    expect(isTriggerApplicable(trigger({ active: false }), '2026-06-15')).toBe(false);
    expect(isTriggerApplicable(trigger({ programSaleOk: false }), '2026-06-15')).toBe(false);
    expect(isTriggerApplicable(trigger({ companyMatches: false }), '2026-06-15')).toBe(false);
  });

  test('the program pricelist and date window apply', () => {
    expect(
      isTriggerApplicable(
        trigger({ programPricelistIds: [3n], orderPricelistId: 3n }),
        '2026-06-15',
      ),
    ).toBe(true);
    expect(
      isTriggerApplicable(
        trigger({ programPricelistIds: [3n], orderPricelistId: 4n }),
        '2026-06-15',
      ),
    ).toBe(false);
    expect(isTriggerApplicable(trigger({ programDateTo: '2026-06-14' }), '2026-06-15')).toBe(false);
  });
});

describe('selectProgramTimezone (_get_program_timezone, sale_order.py:844-851)', () => {
  test('the company partner timezone wins, then the parameter, then UTC', () => {
    expect(
      selectProgramTimezone({
        companyPartnerTimezone: 'Europe/Brussels',
        configParameter: 'Asia/Tokyo',
      }),
    ).toBe('Europe/Brussels');
    expect(
      selectProgramTimezone({ companyPartnerTimezone: null, configParameter: 'Asia/Tokyo' }),
    ).toBe('Asia/Tokyo');
    expect(selectProgramTimezone({ companyPartnerTimezone: null, configParameter: null })).toBe(
      'UTC',
    );
  });
});

describe('computeConfirmedTransactionDate (_get_confirmed_tx_create_date, sale_order.py:853-870)', () => {
  test('today in the program timezone when no transaction is confirmed', () => {
    // test_program_rules_validity_date_timezones (test_program_rules.py:436-478).
    const now = new Date('2026-06-15T00:30:00Z');
    expect(
      computeConfirmedTransactionDate({
        transactionDates: [],
        timezone: 'America/Los_Angeles',
        now,
      }),
    ).toBe('2026-06-14');
    expect(
      computeConfirmedTransactionDate({ transactionDates: [], timezone: 'Europe/London', now }),
    ).toBe('2026-06-15');
  });

  test('the earliest confirmed transaction date, in the program timezone', () => {
    const transactionDates = [
      new Date('2026-06-15T10:00:00Z'),
      new Date('2026-06-14T23:30:00Z'),
      new Date('2026-06-16T01:00:00Z'),
    ];
    expect(
      computeConfirmedTransactionDate({
        transactionDates,
        timezone: 'America/Los_Angeles',
        now: new Date('2026-06-20T00:00:00Z'),
      }),
    ).toBe('2026-06-14');
  });

  test('dateInTimezone formats the calendar date of an instant', () => {
    expect(dateInTimezone(new Date('2026-01-01T23:30:00Z'), 'Asia/Ho_Chi_Minh')).toBe('2026-01-02');
  });
});

describe('isProgramUsageLimitReached (_try_apply_code, sale_order.py:1798-1799)', () => {
  test('only a limited program at or above its maximum is reached', () => {
    expect(isProgramUsageLimitReached({ limitUsage: true, totalOrderCount: 1, maxUsage: 1 })).toBe(
      true,
    );
    expect(isProgramUsageLimitReached({ limitUsage: true, totalOrderCount: 2, maxUsage: 1 })).toBe(
      true,
    );
    expect(isProgramUsageLimitReached({ limitUsage: true, totalOrderCount: 0, maxUsage: 1 })).toBe(
      false,
    );
    expect(isProgramUsageLimitReached({ limitUsage: false, totalOrderCount: 5, maxUsage: 1 })).toBe(
      false,
    );
  });
});
