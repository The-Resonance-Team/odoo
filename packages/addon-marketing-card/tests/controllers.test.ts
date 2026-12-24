// Ports of the marketing card controller decisions.
// Odoo case: tests/test_campaign.py::test_campaign_stats_update (:325-393)
// for the share status transitions; the redirect plan derives from the source.
import { describe, expect, test } from 'bun:test';

import {
  SOCIAL_NETWORK_USER_AGENTS,
  buildLinkedinShareOffsiteUrl,
  isSocialCrawler,
  planCardRedirect,
  shareStatusOnCrawler,
  shareStatusOnPreview,
  type CardRedirectInput,
} from '../index';

describe('_is_crawler (controllers/marketing_card.py:7-29)', () => {
  test('the user agent list is the source tuple in order', () => {
    expect(SOCIAL_NETWORK_USER_AGENTS).toEqual([
      'Facebot',
      'facebookexternalhit',
      'Twitterbot',
      'LinkedInBot',
      'WhatsApp',
      'Pinterest',
      'Pinterestbot',
    ]);
  });

  test('matches any known crawler as a substring, case-sensitively', () => {
    expect(isSocialCrawler('v1 Facebot v1.2/')).toBe(true);
    expect(isSocialCrawler('Mozilla/5.0 WhatsApp/2.23')).toBe(true);
    expect(isSocialCrawler('someuseragent')).toBe(false);
    expect(isSocialCrawler('facebot')).toBe(false);
  });
});

describe('share status routes (marketing_card.py:34-54)', () => {
  test('a crawler fetching the image marks the card shared', () => {
    expect(shareStatusOnCrawler(false, true)).toBe('shared');
    expect(shareStatusOnCrawler('visited', true)).toBe('shared');
    expect(shareStatusOnCrawler('shared', true)).toBe('shared');
    expect(shareStatusOnCrawler(false, false)).toBe(false);
    expect(shareStatusOnCrawler('visited', false)).toBe('visited');
  });

  test('a preview marks an unset status visited and keeps a better one', () => {
    expect(shareStatusOnPreview(false)).toBe('visited');
    expect(shareStatusOnPreview('visited')).toBe('visited');
    expect(shareStatusOnPreview('shared')).toBe('shared');
  });
});

describe('card_campaign_redirect target (marketing_card.py:66-115)', () => {
  const base: CardRedirectInput = {
    cardActive: true,
    targetUrl: false,
    recordExists: false,
    recordUrl: false,
    baseUrl: 'https://cards.example',
    linkTrackerShortUrl: false,
    linkTrackerCode: false,
  };

  test('target URL first, then record URL, then base URL', () => {
    expect(planCardRedirect({ ...base, targetUrl: 'https://target.example' })).toEqual({
      untrackedUrl: 'https://target.example',
      redirectUrl: 'https://target.example',
      trackClick: false,
      recordUrl: false,
    });
    expect(planCardRedirect(base).untrackedUrl).toBe('https://cards.example');
  });

  test('an active card with a record URL redirects untracked and records the click', () => {
    const plan = planCardRedirect({
      ...base,
      recordExists: true,
      recordUrl: 'https://www.example.com/page',
      linkTrackerCode: 'abc',
    });
    expect(plan).toEqual({
      untrackedUrl: 'https://www.example.com/page',
      redirectUrl: 'https://www.example.com/page',
      trackClick: true,
      recordUrl: 'https://www.example.com/page',
    });
    expect(
      planCardRedirect({ ...base, recordExists: true, recordUrl: 'https://www.example.com/page' })
        .trackClick,
    ).toBe(false);
  });

  test('an unpublished record falls back to the short tracker URL', () => {
    expect(
      planCardRedirect({
        ...base,
        recordExists: true,
        recordUrl: '',
        linkTrackerShortUrl: 'https://short.example/abc',
      }),
    ).toEqual({
      untrackedUrl: 'https://cards.example',
      redirectUrl: 'https://short.example/abc',
      trackClick: false,
      recordUrl: '',
    });
  });

  test('an inactive preview card is never tracked', () => {
    expect(
      planCardRedirect({
        ...base,
        cardActive: false,
        targetUrl: 'https://target.example',
        linkTrackerShortUrl: 'https://short.example/abc',
        linkTrackerCode: 'abc',
      }),
    ).toEqual({
      untrackedUrl: 'https://target.example',
      redirectUrl: 'https://target.example',
      trackClick: false,
      recordUrl: false,
    });
  });
});

describe('LinkedIn share fallback (controllers/marketing_card_linkedin.py:37-41)', () => {
  test('encodes shareActive, url and the optional text in order', () => {
    expect(
      buildLinkedinShareOffsiteUrl('https://cards.example/cards/a/redirect', 'Come see my show!'),
    ).toBe(
      'https://www.linkedin.com/sharing/share-offsite/?shareActive=true&url=https%3A%2F%2Fcards.example%2Fcards%2Fa%2Fredirect&text=Come+see+my+show%21',
    );
    expect(buildLinkedinShareOffsiteUrl('https://cards.example/cards/a/redirect', false)).toBe(
      'https://www.linkedin.com/sharing/share-offsite/?shareActive=true&url=https%3A%2F%2Fcards.example%2Fcards%2Fa%2Fredirect',
    );
  });
});
