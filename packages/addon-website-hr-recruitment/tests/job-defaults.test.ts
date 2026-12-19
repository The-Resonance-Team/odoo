import { describe, expect, test } from 'bun:test';

import { DEFAULT_JOB_DESCRIPTION, DEFAULT_JOB_DETAILS } from '../index';

// Odoo 20 source: odoo-old/addons/website_hr_recruitment/models/hr_job.py
// _get_default_job_details :28-37 and the description default :39-53.

describe('DEFAULT_JOB_DETAILS (_get_default_job_details, hr_job.py:28-37)', () => {
  test('keeps the source leading newline and indentation', () => {
    expect(
      DEFAULT_JOB_DETAILS.startsWith(
        '\n            <span class="text-muted small">Time to Answer</span>',
      ),
    ).toBe(true);
    expect(DEFAULT_JOB_DETAILS.endsWith('\n        ')).toBe(true);
  });

  test('contains every process line in order', () => {
    const lines = [
      '<span class="text-muted small">Time to Answer</span>',
      '<h6>2 open days</h6>',
      '<span class="text-muted small">Process</span>',
      '<h6>1 Phone Call</h6>',
      '<h6>1 Onsite Interview</h6>',
      '<span class="text-muted small">Days to get an Offer</span>',
      '<h6>4 Days after Interview</h6>',
    ];
    let offset = -1;
    for (const line of lines) {
      const next = DEFAULT_JOB_DETAILS.indexOf(line, offset + 1);
      expect(next).toBeGreaterThan(offset);
      offset = next;
    }
  });
});

describe('DEFAULT_JOB_DESCRIPTION (hr_job.py:39-53)', () => {
  test('starts with a newline and the first sentence', () => {
    expect(DEFAULT_JOB_DESCRIPTION.startsWith('\nAs an employee of our company, you will')).toBe(
      true,
    );
  });

  test('keeps the HTML and ends without a trailing newline', () => {
    expect(DEFAULT_JOB_DESCRIPTION).toContain('<br/><br/>');
    expect(DEFAULT_JOB_DESCRIPTION).toContain('<b>creative and rigorous</b>');
    expect(DEFAULT_JOB_DESCRIPTION.endsWith('problem skills.')).toBe(true);
  });
});
