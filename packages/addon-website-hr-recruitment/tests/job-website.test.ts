import { describe, expect, test } from 'bun:test';

import type { WebsiteRef } from '../index';
import {
  computeApplicantBaseUrl,
  computeFullUrl,
  computeIsPublishedFromWebsitePublished,
  computeWebsiteUrl,
  getBreadcrumbItems,
  NO_WEBSITE_FOR_COMPANY_MESSAGE,
  planJobArchiveWrite,
  planOpenWebsiteUrl,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_hr_recruitment/models/.
// hr_job.py: _compute_full_url :73-76, _onchange_website_published :78-83,
// _compute_website_url :85-91, action_archive :96-98,
// _get_breadcrumb_items :166-171.
// hr_applicant.py get_base_url :10-14;
// website_published_multi_mixin.py open_website_url :11-20.

describe('computeFullUrl (_compute_full_url, hr_job.py:73-76)', () => {
  test('joins the base URL with the job website URL', () => {
    expect(computeFullUrl('https://example.com', '/jobs/developer')).toBe(
      'https://example.com/jobs/developer',
    );
  });

  test('falls back to the jobs listing', () => {
    // url_join(job.get_base_url(), (job.website_url or '/jobs'))
    expect(computeFullUrl('https://example.com', null)).toBe('https://example.com/jobs');
    expect(computeFullUrl('https://example.com', '')).toBe('https://example.com/jobs');
  });

  test('keeps a base sub-path', () => {
    expect(computeFullUrl('https://example.com/website', '/jobs')).toBe(
      'https://example.com/website/jobs',
    );
  });
});

describe('computeWebsiteUrl (_compute_website_url, hr_job.py:85-91)', () => {
  test('a saved job gets its jobs path', () => {
    expect(computeWebsiteUrl(5n, 'developer')).toBe('/jobs/developer');
  });

  test('a newId record keeps the super value', () => {
    // if not job.id: continue
    expect(computeWebsiteUrl(null, 'developer')).toBeNull();
    expect(computeWebsiteUrl(0n, 'developer')).toBeNull();
  });
});

describe('computeIsPublishedFromWebsitePublished (_onchange_website_published, hr_job.py:78-83)', () => {
  test('mirrors the published flag', () => {
    expect(computeIsPublishedFromWebsitePublished(true)).toBe(true);
    expect(computeIsPublishedFromWebsitePublished(false)).toBe(false);
  });
});

describe('planJobArchiveWrite (action_archive, hr_job.py:96-98)', () => {
  test('only active jobs are written', () => {
    expect(
      planJobArchiveWrite([
        { id: 1n, active: true },
        { id: 2n, active: false },
        { id: 3n, active: true },
      ]),
    ).toEqual({
      ids: [1n, 3n],
      values: { website_published: false, publish_on: false },
    });
  });

  test('the values are still written for an empty recordset', () => {
    expect(planJobArchiveWrite([])).toEqual({
      ids: [],
      values: { website_published: false, publish_on: false },
    });
  });
});

describe('planOpenWebsiteUrl (open_website_url, website_published_multi_mixin.py:11-20)', () => {
  const websites: WebsiteRef[] = [
    { id: 10n, companyId: 1n },
    { id: 20n, companyId: 2n },
    { id: 21n, companyId: 2n },
  ];

  test('opens the first website of the job company', () => {
    // website.search([('company_id', '=', company_id)], limit=1)
    expect(
      planOpenWebsiteUrl({
        modelName: 'hr.job',
        websiteId: null,
        companyId: 2n,
        websites,
        websiteUrl: '/jobs/developer',
      }),
    ).toEqual({ kind: 'client-action', websiteId: 20n, url: '/jobs/developer' });
  });

  test('raises when the company has no website', () => {
    expect(
      planOpenWebsiteUrl({
        modelName: 'hr.job',
        websiteId: null,
        companyId: 3n,
        websites,
        websiteUrl: '/jobs/developer',
      }),
    ).toEqual({ kind: 'error', message: NO_WEBSITE_FOR_COMPANY_MESSAGE });
  });

  test('a job already linked to a website uses the mixin', () => {
    expect(
      planOpenWebsiteUrl({
        modelName: 'hr.job',
        websiteId: 10n,
        companyId: 2n,
        websites,
        websiteUrl: '/jobs/developer',
      }),
    ).toEqual({ kind: 'default' });
  });

  test('another model uses the mixin', () => {
    expect(
      planOpenWebsiteUrl({
        modelName: 'hr.applicant',
        websiteId: null,
        companyId: 2n,
        websites,
        websiteUrl: '/jobs/developer',
      }),
    ).toEqual({ kind: 'default' });
  });
});

describe('getBreadcrumbItems (_get_breadcrumb_items, hr_job.py:166-171)', () => {
  test('always appends the jobs listing', () => {
    expect(
      getBreadcrumbItems({
        base: [['Home', '/']],
        isDetailPage: false,
        name: 'Developer',
        websiteUrl: '/jobs/developer',
      }),
    ).toEqual([
      ['Home', '/'],
      ['Jobs', '/jobs'],
    ]);
  });

  test('a detail page appends the job', () => {
    expect(
      getBreadcrumbItems({
        base: [['Home', '/']],
        isDetailPage: true,
        name: 'Developer',
        websiteUrl: '/jobs/developer',
      }),
    ).toEqual([
      ['Home', '/'],
      ['Jobs', '/jobs'],
      ['Developer', '/jobs/developer'],
    ]);
  });
});

describe('computeApplicantBaseUrl (get_base_url, hr_applicant.py:10-14)', () => {
  test('the job website URL wins', () => {
    expect(
      computeApplicantBaseUrl({
        jobBaseUrl: 'https://jobs.example.com',
        fallbackBaseUrl: 'https://example.com',
      }),
    ).toBe('https://jobs.example.com');
  });

  test('without a job the super value is kept', () => {
    expect(
      computeApplicantBaseUrl({ jobBaseUrl: null, fallbackBaseUrl: 'https://example.com' }),
    ).toBe('https://example.com');
  });
});
