import { describe, expect, test } from 'bun:test';

import {
  computeResumeLineEventColor,
  computeResumeLineEventId,
  computeResumeLineNameFromEvent,
  ONSITE_COURSE_TYPE,
  ONSITE_COURSE_TYPE_SELECTION,
  ONSITE_RESUME_LINE_COLOR,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills_event/models/hr_resume_line.py
//   event_id :9-14, course_type :15-18, _onchange_event_id :20-23,
//   _compute_event_id :25-29, _compute_color :31-35.
// No Odoo unit test asserts these computes; the cases derive from the source.

describe('ONSITE_COURSE_TYPE_SELECTION (course_type field, :15-18)', () => {
  test('the addon adds onsite / Onsite to the selection', () => {
    expect(ONSITE_COURSE_TYPE_SELECTION).toEqual({ onsite: 'Onsite' });
    expect(ONSITE_COURSE_TYPE).toBe('onsite');
    expect(ONSITE_RESUME_LINE_COLOR).toBe('#714a66');
  });
});

describe('computeResumeLineEventId (_compute_event_id, :25-29)', () => {
  test('an onsite line keeps its event, since the compute assigns nothing', () => {
    expect(computeResumeLineEventId('onsite', 3n)).toBe(3n);
    expect(computeResumeLineEventId('onsite', null)).toBeNull();
  });

  test('every other course type clears the event', () => {
    expect(computeResumeLineEventId('external', 3n)).toBeNull();
    expect(computeResumeLineEventId('elearning', 3n)).toBeNull();
    expect(computeResumeLineEventId('', 3n)).toBeNull();
  });
});

describe('computeResumeLineNameFromEvent (_onchange_event_id, :20-23)', () => {
  test('an unnamed line takes the event name', () => {
    expect(computeResumeLineNameFromEvent(null, 'Event1')).toBe('Event1');
    expect(computeResumeLineNameFromEvent('', 'Event1')).toBe('Event1');
  });

  test('a named line is kept', () => {
    expect(computeResumeLineNameFromEvent('Keep me', 'Event1')).toBe('Keep me');
  });

  test('no event keeps the name', () => {
    expect(computeResumeLineNameFromEvent(null, null)).toBeNull();
    expect(computeResumeLineNameFromEvent('Keep me', null)).toBe('Keep me');
  });
});

describe('computeResumeLineEventColor (_compute_color, :31-35)', () => {
  test('an onsite course line is #714a66', () => {
    expect(computeResumeLineEventColor('onsite', '#000000')).toBe('#714a66');
    expect(computeResumeLineEventColor('onsite', '#123456')).toBe('#714a66');
  });

  test('the hr_skills compute still applies to the other course types', () => {
    expect(computeResumeLineEventColor('external', '#000000')).toBe('#a2a2a2');
    expect(computeResumeLineEventColor('elearning', '#123456')).toBe('#123456');
  });
});
