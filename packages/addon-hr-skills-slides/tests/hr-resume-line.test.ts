import { describe, expect, test } from 'bun:test';

import {
  computeResumeLineChannelId,
  computeResumeLineCourseColor,
  computeResumeLineDuration,
  computeResumeLineNameFromChannel,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills_slides/models/hr_resume_line.py
//   _compute_duration :21-24, _onchange_channel_id :26-29,
//   _compute_channel_id :31-35, _compute_color :37-41.
// No Odoo unit test asserts these computes; the cases derive from the source.

describe('computeResumeLineDuration (_compute_duration, :21-24)', () => {
  test('the channel total_time is truncated into the Integer field', () => {
    // Integer.convert_to_cache is int(value or 0): truncation toward zero.
    expect(computeResumeLineDuration(2.5)).toBe(2);
    expect(computeResumeLineDuration(2)).toBe(2);
    expect(computeResumeLineDuration(0.99)).toBe(0);
  });

  test('a negative total time truncates toward zero, like Python int()', () => {
    expect(computeResumeLineDuration(-2.5)).toBe(-2);
    // int(-0.5) is 0; JS Math.trunc gives -0, normalized here.
    expect(computeResumeLineDuration(-0.5)).toBe(0);
  });
});

describe('computeResumeLineNameFromChannel (_onchange_channel_id, :26-29)', () => {
  test('an unnamed line takes the channel name', () => {
    expect(computeResumeLineNameFromChannel(null, 'Test Channel')).toBe('Test Channel');
    expect(computeResumeLineNameFromChannel('', 'Test Channel')).toBe('Test Channel');
  });

  test('a named line is kept', () => {
    expect(computeResumeLineNameFromChannel('Keep me', 'Test Channel')).toBe('Keep me');
  });

  test('no channel keeps the name', () => {
    expect(computeResumeLineNameFromChannel(null, null)).toBeNull();
    expect(computeResumeLineNameFromChannel('Keep me', null)).toBe('Keep me');
  });
});

describe('computeResumeLineChannelId (_compute_channel_id, :31-35)', () => {
  test('an elearning line keeps its channel, since the compute assigns nothing', () => {
    expect(computeResumeLineChannelId('elearning', 5n)).toBe(5n);
    expect(computeResumeLineChannelId('elearning', null)).toBeNull();
  });

  test('every other course type clears the channel', () => {
    expect(computeResumeLineChannelId('external', 5n)).toBeNull();
    expect(computeResumeLineChannelId('onsite', 5n)).toBeNull();
    expect(computeResumeLineChannelId('', 5n)).toBeNull();
  });
});

describe('computeResumeLineCourseColor (_compute_color, :37-41)', () => {
  test('an elearning course line is #00a5b7', () => {
    expect(computeResumeLineCourseColor('elearning', '#000000')).toBe('#00a5b7');
  });

  test('the hr_skills compute still applies to the other course types', () => {
    expect(computeResumeLineCourseColor('external', '#000000')).toBe('#a2a2a2');
    expect(computeResumeLineCourseColor('onsite', '#123456')).toBe('#123456');
  });
});
