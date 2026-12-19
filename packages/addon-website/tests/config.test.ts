import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_BLOCKED_THIRD_PARTY_DOMAINS,
  DEFAULT_CDN_FILTERS,
  allConsentsGranted,
  authSignupUninvited,
  computeBlockedThirdPartyDomains,
  getBlockedIframeContainersClasses,
  getBlockedThirdPartyDomainsList,
  getHostname,
  isTagClassesWatchlisted,
  isTagDomainsWatchlisted,
  isTrackingEnabled,
  removeThirdPartyTrackers,
  shouldRemoveThirdPartyTrackers,
} from '../index';

// Odoo 20 source: addons/website/models/website.py.

describe('configuration defaults (website.py:47-115, 1485-1495, 180-197)', () => {
  test('the CDN filters are the six Odoo patterns', () => {
    expect(DEFAULT_CDN_FILTERS).toEqual([
      '^/[^/]+/static/',
      '^/web/(css|js)/',
      '^/web/image',
      '^/web/content',
      '^/web/assets',
      '^/website/image/',
    ]);
  });

  test('the default blocked domains cover YouTube, Google and Facebook', () => {
    const domains = DEFAULT_BLOCKED_THIRD_PARTY_DOMAINS.split('\n');
    expect(domains).toContain('youtube.com');
    expect(domains).toContain('google.com');
    expect(domains).toContain('facebook.com');
    expect(domains).toContain('google.cat');
  });
});

describe('computeBlockedThirdPartyDomains (website.py:252-267)', () => {
  test('without a custom list the defaults are returned exactly', () => {
    expect(computeBlockedThirdPartyDomains(false)).toBe(DEFAULT_BLOCKED_THIRD_PARTY_DOMAINS);
    expect(computeBlockedThirdPartyDomains('')).toBe(DEFAULT_BLOCKED_THIRD_PARTY_DOMAINS);
  });

  test('the custom list is appended to the defaults, comments dropped', () => {
    expect(computeBlockedThirdPartyDomains('example.com\n# comment\nfoo.com')).toBe(
      `${DEFAULT_BLOCKED_THIRD_PARTY_DOMAINS}\nexample.com\nfoo.com`,
    );
  });

  test('#ignore_default replaces the defaults', () => {
    expect(computeBlockedThirdPartyDomains('#ignore_default\nexample.com')).toBe('example.com');
  });

  test('a custom list made only of comments keeps the trailing separator', () => {
    expect(computeBlockedThirdPartyDomains('# comment')).toBe(
      `${DEFAULT_BLOCKED_THIRD_PARTY_DOMAINS}\n`,
    );
  });

  test('the list is split back on newlines', () => {
    expect(getBlockedThirdPartyDomainsList('a\nb')).toEqual(['a', 'b']);
  });
});

describe('getBlockedIframeContainersClasses (website.py:272-281)', () => {
  test('the five known containers are blocked', () => {
    expect(getBlockedIframeContainersClasses()).toEqual(
      new Set([
        's_map',
        's_instagram_page',
        'o_facebook_page',
        'o_background_video',
        'media_iframe_video',
      ]),
    );
  });
});

describe('getHostname', () => {
  test('the host is lowercased without user info nor port', () => {
    expect(getHostname('https://Sub.Example.com:8069/x')).toBe('sub.example.com');
    expect(getHostname('https://user:pass@example.com/x')).toBe('example.com');
    expect(getHostname('')).toBeNull();
    expect(getHostname('/relative')).toBeNull();
  });
});

describe('isTagDomainsWatchlisted (website.py:2682-2696)', () => {
  test('an exact host or a subdomain of a blocked domain matches', () => {
    expect(
      isTagDomainsWatchlisted({
        tagName: 'iframe',
        src: 'https://www.youtube.com/embed/x',
        blockedDomains: ['youtube.com'],
      }),
    ).toBe(true);
    expect(
      isTagDomainsWatchlisted({
        tagName: 'script',
        src: 'https://sub.example.com/x.js',
        blockedDomains: ['example.com'],
      }),
    ).toBe(true);
  });

  test('a domain sharing the suffix is not a subdomain', () => {
    expect(
      isTagDomainsWatchlisted({
        tagName: 'iframe',
        src: 'https://notexample.com/x',
        blockedDomains: ['example.com'],
      }),
    ).toBe(false);
  });

  test('the www. of the blocked entry is ignored', () => {
    expect(
      isTagDomainsWatchlisted({
        tagName: 'iframe',
        src: 'https://youtube.com/x',
        blockedDomains: ['www.youtube.com'],
      }),
    ).toBe(true);
  });

  test('other tags and empty sources never match', () => {
    expect(
      isTagDomainsWatchlisted({
        tagName: 'div',
        src: 'https://youtube.com/x',
        blockedDomains: ['youtube.com'],
      }),
    ).toBe(false);
    expect(
      isTagDomainsWatchlisted({ tagName: 'iframe', src: null, blockedDomains: ['youtube.com'] }),
    ).toBe(false);
  });
});

describe('isTagClassesWatchlisted (website.py:2697-2699)', () => {
  test('any watchlisted class matches', () => {
    expect(
      isTagClassesWatchlisted({
        className: 's_map o_cc1',
        blockedClasses: getBlockedIframeContainersClasses(),
      }),
    ).toBe(true);
    expect(
      isTagClassesWatchlisted({
        className: 'o_cc1',
        blockedClasses: getBlockedIframeContainersClasses(),
      }),
    ).toBe(false);
    expect(
      isTagClassesWatchlisted({
        className: null,
        blockedClasses: getBlockedIframeContainersClasses(),
      }),
    ).toBe(false);
  });
});

describe('third-party trackers (website.py:2639-2680)', () => {
  const base = {
    cookiesBar: true,
    blockThirdPartyDomains: true,
    cookiesAllowedContext: false,
    hasRestrictedEditorGroup: false,
  };

  test('removal needs the cookie bar, the setting, no consent and no editor', () => {
    expect(shouldRemoveThirdPartyTrackers(base)).toBe(true);
    expect(shouldRemoveThirdPartyTrackers({ ...base, cookiesBar: false })).toBe(false);
    expect(shouldRemoveThirdPartyTrackers({ ...base, blockThirdPartyDomains: false })).toBe(false);
    expect(shouldRemoveThirdPartyTrackers({ ...base, cookiesAllowedContext: true })).toBe(false);
    expect(shouldRemoveThirdPartyTrackers({ ...base, hasRestrictedEditorGroup: true })).toBe(false);
  });

  test('a blocked src is moved to data-nocookie-src', () => {
    expect(
      removeThirdPartyTrackers({
        tagName: 'iframe',
        attributes: { src: 'https://youtube.com/embed/x', class: 'video' },
        watchlist: ['domains'],
        blockedDomains: ['youtube.com'],
        blockedClasses: new Set(),
      }),
    ).toEqual({
      src: 'about:blank',
      class: 'video',
      'data-nocookie-src': 'https://youtube.com/embed/x',
      'data-need-cookies-approval': 'true',
    });
  });

  test('a blocked container class only flags the element', () => {
    expect(
      removeThirdPartyTrackers({
        tagName: 'div',
        attributes: { class: 's_map' },
        watchlist: ['domains', 'classes'],
        blockedDomains: [],
        blockedClasses: getBlockedIframeContainersClasses(),
      }),
    ).toEqual({ class: 's_map', 'data-need-cookies-approval': 'true' });
  });

  test('a non-blocked element is returned unchanged', () => {
    expect(
      removeThirdPartyTrackers({
        tagName: 'script',
        attributes: { src: 'https://example.com/x.js' },
        watchlist: ['domains'],
        blockedDomains: ['youtube.com'],
        blockedClasses: new Set(),
      }),
    ).toEqual({ src: 'https://example.com/x.js' });
  });
});

describe('allConsentsGranted (website.py:2617-2630)', () => {
  test('consent is complete without a cookie bar or with optional cookies', () => {
    expect(allConsentsGranted({ cookiesBar: false, isAllowedOptionalCookie: false })).toBe(true);
    expect(allConsentsGranted({ cookiesBar: true, isAllowedOptionalCookie: true })).toBe(true);
    expect(allConsentsGranted({ cookiesBar: true, isAllowedOptionalCookie: false })).toBe(false);
  });
});

describe('isTrackingEnabled (website.py:1478-1483)', () => {
  test('bots are never tracked', () => {
    expect(isTrackingEnabled({ isBot: true, mainObjectModel: 'website.page', track: true })).toBe(
      false,
    );
  });

  test('views and pages follow their track flag, other records are tracked', () => {
    expect(isTrackingEnabled({ isBot: false, mainObjectModel: 'website.page', track: false })).toBe(
      false,
    );
    expect(isTrackingEnabled({ isBot: false, mainObjectModel: 'ir.ui.view', track: true })).toBe(
      true,
    );
    expect(
      isTrackingEnabled({ isBot: false, mainObjectModel: 'product.template', track: false }),
    ).toBe(true);
  });
});

describe('authSignupUninvited (res_config_settings.py:140-147)', () => {
  test('b2b is the default customer account policy', () => {
    expect(authSignupUninvited('b2c')).toBe('b2c');
    expect(authSignupUninvited(false)).toBe('b2b');
    expect(authSignupUninvited(null)).toBe('b2b');
  });
});
