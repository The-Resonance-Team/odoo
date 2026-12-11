import { describe, expect, test } from 'bun:test';

import {
  checkResumeLineDates,
  computeExternalUrl,
  computeResumeLineColor,
  computeResumeLineName,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills/models/hr_resume_line.py
//   _date_check :38-41, _onchange_external_url :43-48,
//   _compute_external_url :50-54, _compute_color :56-60.
// No Odoo unit test asserts these computes; the cases derive from the source.
// hr_skills/tests/test_employee_skill.py:140-145 is the only Odoo test that
// creates a course resume line (is_course type, default external course type).

describe('checkResumeLineDates (_date_check, :38-41)', () => {
  test('a start before or equal to the end passes', () => {
    expect(checkResumeLineDates('2024-01-01', '2024-02-01')).toBeNull();
    expect(checkResumeLineDates('2024-02-01', '2024-02-01')).toBeNull();
  });

  test('an open end passes', () => {
    expect(checkResumeLineDates('2024-01-01', null)).toBeNull();
  });

  test('a start after the end returns the constraint message', () => {
    expect(checkResumeLineDates('2024-03-01', '2024-02-01')).toBe(
      'The start date must be anterior to the end date.',
    );
  });
});

describe('computeResumeLineName (_onchange_external_url, :43-48)', () => {
  test('an unnamed line takes the website name of the URL, capitalized', () => {
    expect(computeResumeLineName(null, 'https://duolingo.com/course/xyz')).toBe('Duolingo');
    expect(computeResumeLineName(null, 'http://www.example.com/page')).toBe('Example');
    expect(computeResumeLineName(null, 'duolingo.com')).toBe('Duolingo');
  });

  test('the fourth group is greedy up to the last dot', () => {
    expect(computeResumeLineName(null, 'https://sub.domain.example.org')).toBe(
      'Sub.domain.example',
    );
  });

  test('capitalize lowers the rest, like Python str.capitalize', () => {
    expect(computeResumeLineName(null, 'duoLINGO.com')).toBe('Duolingo');
  });

  test('a named line is kept', () => {
    expect(computeResumeLineName('Keep me', 'https://duolingo.com')).toBe('Keep me');
  });

  test('no URL or no dot keeps the name', () => {
    expect(computeResumeLineName(null, null)).toBeNull();
    expect(computeResumeLineName(null, 'https://localhost')).toBeNull();
  });

  test('an empty match sets an empty name, as Odoo does', () => {
    expect(computeResumeLineName(null, '.')).toBe('');
  });
});

describe('computeExternalUrl (_compute_external_url, :50-54)', () => {
  test('an external course keeps its URL', () => {
    expect(computeExternalUrl('external', 'https://x.test/a')).toBe('https://x.test/a');
  });

  test('other course types are cleared', () => {
    expect(computeExternalUrl('onsite', 'https://x.test/a')).toBe('');
    expect(computeExternalUrl('', 'https://x.test/a')).toBe('');
  });
});

describe('computeResumeLineColor (_compute_color, :56-60)', () => {
  test('an external course line is grey', () => {
    expect(computeResumeLineColor('external', '#000000')).toBe('#a2a2a2');
  });

  test('other course types keep their color', () => {
    expect(computeResumeLineColor('onsite', '#714a66')).toBe('#714a66');
    expect(computeResumeLineColor('', '#000000')).toBe('#000000');
  });
});
