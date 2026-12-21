import { describe, expect, test } from 'bun:test';

import { computeTrackerUrl } from '../index';

// Odoo 20 source: odoo-old/addons/website_hr_recruitment/models/hr_recruitment_source.py
// _compute_url :15-24; url_encode skips None values
// (odoo/_monkeypatches/werkzeug.py:476-478) and quote_plus encodes
// (:586-591).

const base = {
  baseUrl: 'https://example.com',
  websiteUrl: '/jobs/developer',
  campaignName: 'Job',
  mediumName: 'LinkedIn',
  websiteMediumName: 'Website',
  sourceName: 'Referral',
};

describe('computeTrackerUrl (_compute_url, hr_recruitment_source.py:15-24)', () => {
  test('joins the website URL with the UTM values', () => {
    expect(computeTrackerUrl(base)).toBe(
      'https://example.com/jobs/developer?utm_campaign=Job&utm_medium=LinkedIn&utm_source=Referral',
    );
  });

  test('the source medium falls back to the website medium', () => {
    expect(computeTrackerUrl({ ...base, mediumName: null })).toBe(
      'https://example.com/jobs/developer?utm_campaign=Job&utm_medium=Website&utm_source=Referral',
    );
  });

  test('a missing source is omitted from the query', () => {
    expect(computeTrackerUrl({ ...base, sourceName: null })).toBe(
      'https://example.com/jobs/developer?utm_campaign=Job&utm_medium=LinkedIn',
    );
  });

  test('the values are quote_plus encoded', () => {
    expect(
      computeTrackerUrl({
        ...base,
        campaignName: 'Job Offer',
        mediumName: 'Social/Media',
        sourceName: 'a+b',
      }),
    ).toBe(
      'https://example.com/jobs/developer?utm_campaign=Job+Offer&utm_medium=Social%2FMedia&utm_source=a%2Bb',
    );
  });

  test('keeps a base sub-path', () => {
    expect(computeTrackerUrl({ ...base, baseUrl: 'https://example.com/site' })).toBe(
      'https://example.com/site/jobs/developer?utm_campaign=Job&utm_medium=LinkedIn&utm_source=Referral',
    );
  });
});
