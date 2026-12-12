import { describe, expect, test } from 'bun:test';

import {
  computeAvailableFields,
  computeIsSubscribed,
  computeNextRunDate,
  DIGEST_DEFAULTS,
  DIGEST_PERIODICITIES,
  DIGEST_STATES,
  DIGEST_USER_DOMAIN,
  ensureNextRunDate,
  resolveKpiCompanies,
  shouldSubscribe,
  shouldUnsubscribe,
} from '../index';

// Odoo 20 source: odoo-old/addons/digest/models/digest.py (pinned
// 67611077d3ee). Odoo test cases: odoo-old/addons/digest/tests/test_digest.py
// and tests/common.py.

describe('digest.digest fields (:30-41)', () => {
  test('the periodicity defaults to daily and the state to activated', () => {
    expect(DIGEST_DEFAULTS).toEqual({ periodicity: 'daily', state: 'activated' });
  });

  test('the selections list the Odoo values', () => {
    expect(DIGEST_PERIODICITIES).toEqual(['daily', 'weekly', 'monthly', 'quarterly']);
    expect(DIGEST_STATES).toEqual(['activated', 'deactivated']);
  });

  test('recipients exclude shared users', () => {
    // user_ids domain (:30): [('share', '=', False)].
    expect(DIGEST_USER_DOMAIN).toEqual([['share', '=', false]]);
  });
});

describe('computeIsSubscribed (_compute_is_subscribed, :48-51)', () => {
  // Odoo test: test_digest_subscribe asserts is_subscribed around
  // action_subscribe/action_unsubscribe for the employee user.
  test('the current user is a recipient', () => {
    expect(computeIsSubscribed(7n, [7n, 8n])).toBe(true);
    expect(computeIsSubscribed(9n, [7n, 8n])).toBe(false);
    expect(computeIsSubscribed(7n, [])).toBe(false);
  });
});

describe('computeAvailableFields (_compute_available_fields, :53-59)', () => {
  test('keeps the set boolean KPI fields and appends _value', () => {
    expect(
      computeAvailableFields([
        { name: 'kpi_mail_message_total', type: 'boolean', value: true },
        { name: 'kpi_res_users_connected', type: 'boolean', value: false },
        { name: 'x_kpi_foo', type: 'boolean', value: true },
        // Odoo test test_digest_custom_kpi_studio creates this Studio field.
        { name: 'x_studio_kpi_custom_partner', type: 'boolean', value: true },
        { name: 'kpi_mail_message_total_value', type: 'integer', value: 3 },
        { name: 'name', type: 'char', value: 'Digest' },
      ]),
    ).toBe('kpi_mail_message_total_value, x_kpi_foo_value, x_studio_kpi_custom_partner_value');
  });

  test('nothing set is an empty string', () => {
    expect(computeAvailableFields([])).toBe('');
  });
});

describe('resolveKpiCompanies (_get_kpi_compute_parameters, :61-72)', () => {
  // Odoo test: test_digest_kpi_res_users_connected_value expects a digest
  // without company to use the current company.
  test('the digest companies are used when every digest has one', () => {
    expect(resolveKpiCompanies([1n, 2n], 1n)).toEqual([1n, 2n]);
  });

  test('a digest without company adds the current company', () => {
    expect(resolveKpiCompanies([1n, null], 3n)).toEqual([1n, 3n]);
    expect(resolveKpiCompanies([null], 3n)).toEqual([3n]);
  });

  test('the union keeps one copy of a company', () => {
    expect(resolveKpiCompanies([3n, null], 3n)).toEqual([3n]);
  });
});

describe('shouldSubscribe and shouldUnsubscribe (:116-132)', () => {
  // Odoo test: test_digest_subscribe subscribes then unsubscribes the employee
  // (internal) user; a portal user is never subscribed (_is_internal false).
  test('an internal user is subscribed only once', () => {
    expect(shouldSubscribe(true, false)).toBe(true);
    expect(shouldSubscribe(true, true)).toBe(false);
  });

  test('a portal user is never subscribed', () => {
    expect(shouldSubscribe(false, false)).toBe(false);
    expect(shouldUnsubscribe(false, true)).toBe(false);
  });

  test('unsubscribing needs an internal subscribed user', () => {
    expect(shouldUnsubscribe(true, true)).toBe(true);
    expect(shouldUnsubscribe(true, false)).toBe(false);
  });
});

describe('computeNextRunDate (_get_next_run_date, :415-425)', () => {
  // Odoo tests: test_assert_initial_values expects the daily digest next run
  // date to be the reference date + 1 day and the weekly one + 1 week;
  // test_digest_tone_down checks the monthly (+1 month) and quarterly
  // (+3 months) steps.
  test('adds one day, week, month or three months', () => {
    expect(computeNextRunDate('daily', '2024-02-13')).toBe('2024-02-14');
    expect(computeNextRunDate('weekly', '2024-02-13')).toBe('2024-02-20');
    expect(computeNextRunDate('monthly', '2024-02-13')).toBe('2024-03-13');
    expect(computeNextRunDate('quarterly', '2024-02-13')).toBe('2024-05-13');
  });

  test('month arithmetic clamps the day like relativedelta', () => {
    expect(computeNextRunDate('monthly', '2024-01-31')).toBe('2024-02-29');
    expect(computeNextRunDate('quarterly', '2024-11-30')).toBe('2025-02-28');
  });
});

describe('ensureNextRunDate (create, :104-110; onchange, :100-102)', () => {
  test('an empty next run date is computed from the periodicity', () => {
    expect(ensureNextRunDate(null, 'weekly', '2024-02-13')).toBe('2024-02-20');
  });

  test('an existing next run date is kept', () => {
    expect(ensureNextRunDate('2024-03-01', 'weekly', '2024-02-13')).toBe('2024-03-01');
  });
});
