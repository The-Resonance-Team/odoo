import { describe, expect, test } from 'bun:test';

import { computeApplicationStatus } from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_applicant.py.
// _compute_application_status: :512-522.

describe('computeApplicationStatus (_compute_application_status, :512-522)', () => {
  const base = { refuseReasonId: null, active: true, dateClosed: null };

  test('a refuse reason wins', () => {
    // :518-519; also wins over an archived or hired record.
    expect(computeApplicationStatus({ ...base, refuseReasonId: 3n })).toBe('refused');
    expect(
      computeApplicationStatus({
        refuseReasonId: 3n,
        active: false,
        dateClosed: new Date('2024-01-01T00:00:00Z'),
      }),
    ).toBe('refused');
  });

  test('an archived application', () => {
    // :520-521.
    expect(computeApplicationStatus({ ...base, active: false })).toBe('archived');
  });

  test('a hired application', () => {
    // :522-523; Odoo test test_recruitment_interviewer.py:148-164 creates a
    // hired application with date_closed.
    expect(
      computeApplicationStatus({ ...base, dateClosed: new Date('2024-01-01T00:00:00Z') }),
    ).toBe('hired');
  });

  test('an ongoing application', () => {
    // :524-525; the same Odoo test creates an ongoing one.
    expect(computeApplicationStatus(base)).toBe('ongoing');
  });
});
