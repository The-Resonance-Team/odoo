import { describe, expect, test } from 'bun:test';

import { computeMeetingDisplay } from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_applicant.py.
// _compute_meeting_display: :489-510. No hr_recruitment test asserts the
// meeting display; cases derive from the source.

const today = '2024-06-10';

describe('computeMeetingDisplay (_compute_meeting_display, :489-510)', () => {
  test('no meeting gives the empty display', () => {
    // :491-496: 'No Meeting' and '' (stored as False on the Date field).
    expect(computeMeetingDisplay({ meetingStarts: [], today })).toEqual({
      text: 'No Meeting',
      date: null,
    });
  });

  test('a single meeting is labelled 1 Meeting', () => {
    // :508-509: count == 1 wins over the next/last branch.
    expect(
      computeMeetingDisplay({ meetingStarts: [new Date('2024-06-01T10:00:00Z')], today }),
    ).toEqual({ text: '1 Meeting', date: '2024-06-01' });
  });

  test('the next meeting day when the earliest is today or later', () => {
    // :500-503 and :510-512: min_date >= today selects the next meeting.
    expect(
      computeMeetingDisplay({
        meetingStarts: [new Date('2024-06-15T09:00:00Z'), new Date('2024-07-01T09:00:00Z')],
        today,
      }),
    ).toEqual({ text: 'Next Meeting', date: '2024-06-15' });
  });

  test('the last meeting day when the earliest is past', () => {
    // :500-505: min_date < today takes max_date.
    expect(
      computeMeetingDisplay({
        meetingStarts: [new Date('2024-05-01T09:00:00Z'), new Date('2024-05-20T09:00:00Z')],
        today,
      }),
    ).toEqual({ text: 'Last Meeting', date: '2024-05-20' });
  });

  test('a past earliest with a future latest is labelled next', () => {
    // :502-505 then :512-513: the date is the latest and it is not past.
    expect(
      computeMeetingDisplay({
        meetingStarts: [new Date('2024-06-01T09:00:00Z'), new Date('2024-06-20T09:00:00Z')],
        today,
      }),
    ).toEqual({ text: 'Next Meeting', date: '2024-06-20' });
  });

  test('the date is the UTC day of the start instant', () => {
    // datetime.date() of a naive UTC value.
    expect(
      computeMeetingDisplay({ meetingStarts: [new Date('2024-06-10T23:30:00Z')], today }),
    ).toEqual({ text: '1 Meeting', date: '2024-06-10' });
  });
});
