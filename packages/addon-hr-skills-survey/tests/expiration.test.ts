import { describe, expect, test } from 'bun:test';

import {
  computeExpirationStatus,
  EXPIRATION_STATUS_SELECTION,
  EXPIRATION_WARNING_MONTHS,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills_survey/models/hr_resume_line.py
//   expiration_status :13-16, _compute_expiration_status :18-27.
// No Odoo test asserts this compute; data/hr_resume_demo.xml labels one line
// valid, one expiring and one expired, and the cases below derive from the
// source.

describe('EXPIRATION_STATUS_SELECTION (:13-16)', () => {
  test('maps the three states in declaration order', () => {
    expect(EXPIRATION_STATUS_SELECTION).toEqual({
      expired: 'Expired',
      expiring: 'Expiring',
      valid: 'Valid',
    });
    expect(Object.keys(EXPIRATION_STATUS_SELECTION)).toEqual(['expired', 'expiring', 'valid']);
  });
});

describe('computeExpirationStatus (_compute_expiration_status, :18-27)', () => {
  const TODAY = '2024-03-20';

  test('an empty end date is valid', () => {
    expect(computeExpirationStatus(null, TODAY)).toBe('valid');
  });

  test('an end date today or in the past is expired', () => {
    expect(computeExpirationStatus(TODAY, TODAY)).toBe('expired');
    expect(computeExpirationStatus('2024-03-19', TODAY)).toBe('expired');
  });

  test('an end date within three months is expiring', () => {
    expect(computeExpirationStatus('2024-03-21', TODAY)).toBe('expiring');
    expect(computeExpirationStatus('2024-05-01', TODAY)).toBe('expiring');
  });

  test('exactly three months before the end date is the expiring boundary', () => {
    expect(EXPIRATION_WARNING_MONTHS).toBe(3);
    expect(computeExpirationStatus('2024-06-20', TODAY)).toBe('expiring');
    expect(computeExpirationStatus('2024-06-21', TODAY)).toBe('valid');
  });

  test('the month shift clamps like relativedelta', () => {
    // 2024-08-31 + relativedelta(months=-3) is 2024-05-31, after 2024-05-30.
    expect(computeExpirationStatus('2024-08-31', '2024-05-30')).toBe('valid');
    expect(computeExpirationStatus('2024-08-31', '2024-05-31')).toBe('expiring');
    // 2024-05-31 + relativedelta(months=-3) is 2024-02-29 (leap year).
    expect(computeExpirationStatus('2024-05-31', '2024-02-28')).toBe('valid');
    expect(computeExpirationStatus('2024-05-31', '2024-02-29')).toBe('expiring');
  });
});
