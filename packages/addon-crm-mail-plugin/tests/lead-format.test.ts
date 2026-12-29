import { describe, expect, test } from 'bun:test';

import {
  computeRevenuesDescription,
  computeUsesRecurringRevenue,
  formatLead,
  type LeadFormatInput,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm_mail_plugin/controllers/mail_plugin.py
//   _format_lead :120-156

const base = {
  id: 7n,
  name: 'Acme opportunity',
  expectedRevenue: '$ 1,000.00',
  probability: 50,
  useRecurringRevenues: false,
  recurringRevenue: null,
  recurringPlanName: null,
} satisfies LeadFormatInput;

describe('computeUsesRecurringRevenue (:132-136)', () => {
  test('needs the group, a revenue and a plan', () => {
    expect(
      computeUsesRecurringRevenue({
        ...base,
        useRecurringRevenues: true,
        recurringRevenue: 100,
        recurringPlanName: 'Monthly',
      }),
    ).toBe(true);
  });

  test('without the group the branch is skipped', () => {
    expect(
      computeUsesRecurringRevenue({
        ...base,
        recurringRevenue: 100,
        recurringPlanName: 'Monthly',
      }),
    ).toBe(false);
  });

  test('a zero revenue is falsy in Odoo', () => {
    expect(
      computeUsesRecurringRevenue({
        ...base,
        useRecurringRevenues: true,
        recurringRevenue: 0,
        recurringPlanName: 'Monthly',
      }),
    ).toBe(false);
  });

  test('without a plan the branch is skipped', () => {
    expect(
      computeUsesRecurringRevenue({
        ...base,
        useRecurringRevenues: true,
        recurringRevenue: 100,
      }),
    ).toBe(false);
  });
});

describe('computeRevenuesDescription (:142-154)', () => {
  test('the simple msgid renders the expected revenue and probability', () => {
    expect(computeRevenuesDescription(base)).toBe('$ 1,000.00 at 50.0%');
  });

  test('the probability is Python float text', () => {
    expect(computeRevenuesDescription({ ...base, probability: 12.5 })).toBe('$ 1,000.00 at 12.5%');
  });

  test('a caller-formatted probability is kept', () => {
    expect(computeRevenuesDescription({ ...base, probabilityText: '50' })).toBe(
      '$ 1,000.00 at 50%',
    );
  });

  test('the recurring msgid adds the recurring revenue and the plan', () => {
    expect(
      computeRevenuesDescription({
        ...base,
        useRecurringRevenues: true,
        recurringRevenue: 100,
        recurringPlanName: 'Monthly',
        recurringRevenueFormatted: '$ 100.00',
      }),
    ).toBe('$ 1,000.00 + $ 100.00 Monthly at 50.0%');
  });

  test('the recurring revenue falls back to the plain number', () => {
    expect(
      computeRevenuesDescription({
        ...base,
        useRecurringRevenues: true,
        recurringRevenue: 100,
        recurringPlanName: 'Monthly',
      }),
    ).toBe('$ 1,000.00 + 100 Monthly at 50.0%');
  });
});

describe('formatLead (:120-156)', () => {
  test('returns the id, the name and the revenues description', () => {
    expect(formatLead(base)).toEqual({
      id: 7n,
      name: 'Acme opportunity',
      revenues_description: '$ 1,000.00 at 50.0%',
    });
  });
});
