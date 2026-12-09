import { describe, expect, test } from 'bun:test';

import {
  computeDelayLabel,
  computeInitialResModel,
  computeResModelChange,
  getDateDeadline,
} from '../index';

// Odoo 20 source: odoo-old/addons/mail/models/mail_activity_type.py.
//   _onchange_res_model        :90-92
//   _compute_initial_res_model :94-96
//   _compute_delay_label       :99-104
//   _get_date_deadline         :153-161

describe('computeDelayLabel', () => {
  test('joins the count and the English unit', () => {
    expect(computeDelayLabel({ delayCount: 5, delayUnit: 'days' })).toBe('5 days');
    expect(computeDelayLabel({ delayCount: 2, delayUnit: 'weeks' })).toBe('2 weeks');
    expect(computeDelayLabel({ delayCount: 0, delayUnit: 'months' })).toBe('0 months');
  });

  test('uses the translated unit label when supplied', () => {
    expect(computeDelayLabel({ delayCount: 3, delayUnit: 'days', delayUnitLabel: 'jours' })).toBe(
      '3 jours',
    );
  });
});

describe('getDateDeadline', () => {
  const base = {
    delayFrom: 'current_date' as const,
    delayUnit: 'days' as const,
    delayCount: 5,
    today: '2026-12-10',
  };

  test('adds days to today', () => {
    expect(getDateDeadline(base)).toBe('2026-12-15');
  });

  test('adds weeks as seven days each', () => {
    expect(getDateDeadline({ ...base, delayUnit: 'weeks', delayCount: 2 })).toBe('2026-12-24');
  });

  test('adds months with calendar arithmetic', () => {
    expect(getDateDeadline({ ...base, delayUnit: 'months', delayCount: 1 })).toBe('2027-01-10');
  });

  test('a zero count keeps the base date', () => {
    expect(getDateDeadline({ ...base, delayCount: 0 })).toBe('2026-12-10');
  });

  test('previous activity completion uses the previous deadline', () => {
    expect(
      getDateDeadline({
        ...base,
        delayFrom: 'previous_activity',
        previousDeadline: '2026-11-30',
      }),
    ).toBe('2026-12-05');
  });

  test('current date ignores the previous deadline', () => {
    expect(
      getDateDeadline({ ...base, delayFrom: 'current_date', previousDeadline: '2026-11-30' }),
    ).toBe('2026-12-15');
  });

  test('previous activity without a previous deadline falls back to today', () => {
    expect(
      getDateDeadline({ ...base, delayFrom: 'previous_activity', previousDeadline: null }),
    ).toBe('2026-12-15');
  });

  test('month arithmetic clamps to the end of the target month', () => {
    expect(
      getDateDeadline({
        delayFrom: 'current_date',
        delayUnit: 'months',
        delayCount: 1,
        today: '2026-01-31',
      }),
    ).toBe('2026-02-28');
    expect(
      getDateDeadline({
        delayFrom: 'current_date',
        delayUnit: 'months',
        delayCount: 1,
        today: '2028-01-31',
      }),
    ).toBe('2028-02-29');
  });

  test('negative months clamp backwards', () => {
    expect(
      getDateDeadline({
        delayFrom: 'current_date',
        delayUnit: 'months',
        delayCount: -1,
        today: '2026-03-31',
      }),
    ).toBe('2026-02-28');
  });
});

describe('computeInitialResModel', () => {
  test('keeps the starting model', () => {
    expect(computeInitialResModel('res.partner')).toBe('res.partner');
    expect(computeInitialResModel(null)).toBeNull();
  });
});

describe('computeResModelChange', () => {
  test('a changed model flags the change', () => {
    expect(computeResModelChange('res.partner', 'project.task')).toBe(true);
  });

  test('the same model does not', () => {
    expect(computeResModelChange('res.partner', 'res.partner')).toBe(false);
  });

  test('no initial model never flags', () => {
    expect(computeResModelChange(null, 'res.partner')).toBe(false);
    expect(computeResModelChange(null, null)).toBe(false);
  });

  test('clearing the model flags a change', () => {
    expect(computeResModelChange('res.partner', null)).toBe(true);
  });
});
