import { describe, expect, test } from 'bun:test';

import {
  filterProvidersForWebsite,
  INCOMPATIBLE_WEBSITE_REASON,
  type AvailabilityReport,
} from '../index';

// Odoo 20 source:
// addons/website_payment/models/payment_provider.py:22-48 (_find_available_providers).

interface Provider {
  readonly id: number;
  readonly websiteId: number | null;
}

const shared: Provider = { id: 1, websiteId: null };
const onWebsite5: Provider = { id: 2, websiteId: 5 };
const onWebsite6: Provider = { id: 3, websiteId: 6 };
const providers: readonly Provider[] = [shared, onWebsite5, onWebsite6];

describe('filterProvidersForWebsite (payment_provider.py:22-48)', () => {
  test('a website keeps the shared providers and its own', () => {
    expect(filterProvidersForWebsite(providers, 5).map((provider) => provider.id)).toEqual([1, 2]);
  });

  test('no website keeps every provider', () => {
    for (const websiteId of [null, undefined, 0]) {
      expect(filterProvidersForWebsite(providers, websiteId)).toEqual(providers);
    }
  });

  test('the dropped providers are logged as incompatible with the website', () => {
    const report: AvailabilityReport<Provider> = {};
    const kept = filterProvidersForWebsite(providers, 5, report);
    expect(kept.map((provider) => provider.id)).toEqual([1, 2]);
    expect(report.providers?.get(onWebsite6)).toEqual({
      available: false,
      reason: INCOMPATIBLE_WEBSITE_REASON,
    });
    expect(report.providers?.get(shared)).toBeUndefined();
    expect(report.providers?.get(onWebsite5)).toBeUndefined();
  });

  test('an existing report entry is overwritten and keeps its position', () => {
    const report: AvailabilityReport<Provider> = {
      providers: new Map([[onWebsite6, { available: true, reason: '' }]]),
    };
    filterProvidersForWebsite(providers, 5, report);
    expect([...(report.providers?.keys() ?? [])]).toEqual([onWebsite6]);
    expect(report.providers?.get(onWebsite6)).toEqual({
      available: false,
      reason: 'Incompatible website',
    });
  });

  test('filtering without a report works', () => {
    expect(filterProvidersForWebsite(providers, 6).map((provider) => provider.id)).toEqual([1, 3]);
  });
});
