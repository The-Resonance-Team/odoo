// Ports of Odoo 20 test_link_tracker.py test_no_external_tracking and
// test_url_encoding for _compute_redirected_url (link_tracker.py:114-146).
import { describe, expect, test } from 'bun:test';

import { computeRedirectedUrl, parseQuery, splitUrl } from '../index';
import type { TrackingFieldValue } from '../index';

const base = 'https://test.odoo.com';

const trackingValues: Record<string, TrackingFieldValue> = {
  campaign_id: { fieldType: 'many2one', value: { name: 'campaign' } },
  source_id: { fieldType: 'many2one', value: { name: 'source' } },
  medium_id: { fieldType: 'many2one', value: { name: 'medium' } },
  utm_reference: { fieldType: 'reference', value: { model: 'res.users', id: 7 } },
};

const expectedUtm = {
  utm_campaign: 'campaign',
  utm_source: 'source',
  utm_medium: 'medium',
  utm_reference: 'res.users,7',
};

function params(url: string): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const [key, value] of parseQuery(splitUrl(url).query)) {
    (result[key] ??= []).push(value);
  }
  return result;
}

function singleParams(url: string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(params(url)).map(([key, values]) => [key, values.join('&')]),
  );
}

describe('_compute_redirected_url (test_no_external_tracking)', () => {
  test('an external URL keeps its query and gets no UTM when the parameter is set', () => {
    const redirected = computeRedirectedUrl({
      url: 'http://external.com/test?a=example.com',
      baseUrl: base,
      noExternalTracking: true,
      trackingValues,
    });
    expect(singleParams(redirected)).toEqual({ a: 'example.com' });
  });

  test('a URL on the base host still gets the UTM parameters', () => {
    const redirected = computeRedirectedUrl({
      url: `${base}/test?a=example.com`,
      baseUrl: base,
      noExternalTracking: true,
      trackingValues,
    });
    expect(singleParams(redirected)).toEqual({ ...expectedUtm, a: 'example.com' });
  });

  test('a relative URL still gets the UTM parameters', () => {
    const redirected = computeRedirectedUrl({
      url: '/test?a=example.com',
      baseUrl: base,
      noExternalTracking: true,
      trackingValues,
    });
    expect(singleParams(redirected)).toEqual({ ...expectedUtm, a: 'example.com' });
  });

  test('with the parameter off, an external URL gets the UTM parameters', () => {
    const redirected = computeRedirectedUrl({
      url: 'http://external.com/test?a=example.com',
      baseUrl: base,
      noExternalTracking: false,
      trackingValues,
    });
    expect(singleParams(redirected)).toEqual({ ...expectedUtm, a: 'example.com' });
  });
});

describe('_compute_redirected_url (test_url_encoding)', () => {
  test('values are quote_plus encoded and ... is percent-encoded', () => {
    const redirected = computeRedirectedUrl({
      url: 'http://example.com',
      baseUrl: base,
      noExternalTracking: false,
      trackingValues: {
        campaign_id: { fieldType: 'many2one', value: { name: 'campai.gn...' } },
        source_id: { fieldType: 'many2one', value: { name: 'source...' } },
        medium_id: { fieldType: 'many2one', value: { name: 'medium' } },
        utm_reference: { fieldType: 'reference', value: { model: 'res.users', id: 7 } },
      },
    });
    expect(redirected).toContain('utm_campaign=campai.gn%2E%2E%2E');
    expect(redirected).toContain('utm_source=source%2E%2E%2E');
    expect(redirected).toContain('utm_medium=medium');
    expect(redirected).toContain('utm_reference=res.users%2C7');
  });

  test('an existing tracking key is replaced and other values are kept in order', () => {
    const redirected = computeRedirectedUrl({
      url: 'http://example.com/?a=1&a=2&utm_campaign=old&b=3',
      baseUrl: base,
      noExternalTracking: false,
      trackingValues: {
        campaign_id: { fieldType: 'many2one', value: { name: 'new' } },
      },
    });
    expect(splitUrl(redirected).query).toBe('a=1&a=2&utm_campaign=new&b=3');
  });

  test('a falsy tracker value is not added', () => {
    const redirected = computeRedirectedUrl({
      url: 'http://example.com',
      baseUrl: base,
      noExternalTracking: false,
      trackingValues: { campaign_id: { fieldType: 'many2one', value: false } },
    });
    expect(splitUrl(redirected).query).toBe('');
  });
});
