import { describe, expect, test } from 'bun:test';

import {
  appendEventSearchDetail,
  computeEventTypeCommunityMenu,
  defaultEventTagWebsiteId,
  defaultTagCategoryIsPublished,
  getCtaData,
  getSearchScopes,
  getSuggestedControllers,
  getWebsiteRegistrationAllowedFields,
  isEventPageTemplate,
  registrationBaseUrl,
  WEBSITE_REGISTRATION_ALLOWED_FIELDS,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event/models/website.py:14-96,
// event_tag.py:10-15, event_tag_category.py:11-12, event_type.py:15-18 and
// event_registration.py:11-17 (pinned 67611077d3ee).

describe('website model extensions (website.py:14-96)', () => {
  test('the Events controller is suggested', () => {
    expect(getSuggestedControllers([['Home', '/', 'website']])).toEqual([
      ['Home', '/', 'website'],
      ['Events', '/event', 'website_event'],
    ]);
  });

  test('a sell-more event website points at the next events', () => {
    const cta = { cta_btn_text: 'Shop', cta_btn_href: '/shop' };
    expect(getCtaData({ websitePurpose: 'sell_more', websiteType: 'event', ctaData: cta })).toEqual(
      {
        cta_btn_text: 'Next Events',
        cta_btn_href: '/event',
      },
    );
    expect(getCtaData({ websitePurpose: 'sell_more', websiteType: 'shop', ctaData: cta })).toBe(
      cta,
    );
    expect(getCtaData({ websitePurpose: 'explain', websiteType: 'event', ctaData: cta })).toBe(cta);
  });

  test('the events search scope is added', () => {
    expect(getSearchScopes({ home: { label: 'Home', url: '/' } })).toEqual({
      home: { label: 'Home', url: '/' },
      events: { label: 'Events', url: '/events' },
    });
  });

  test('the event search detail joins events, event_event and all', () => {
    for (const searchType of ['events', 'event_event', 'all']) {
      expect(
        appendEventSearchDetail({ searchType, details: ['blog'], eventDetail: 'event' }),
      ).toEqual(['blog', 'event']);
    }
    expect(
      appendEventSearchDetail({ searchType: 'blog', details: ['blog'], eventDetail: 'event' }),
    ).toEqual(['blog']);
  });

  test('an event path page uses the event layout', () => {
    expect(
      isEventPageTemplate({
        template: 'website.default_page',
        name: 'event/test-1',
        hasWebsiteEventMenu: true,
      }),
    ).toBe('website_event.layout');
    expect(
      isEventPageTemplate({
        template: 'website.default_page',
        name: 'event/test-1',
        hasWebsiteEventMenu: false,
      }),
    ).toBe('website.default_page');
    expect(
      isEventPageTemplate({
        template: 'website.default_page',
        name: 'other',
        hasWebsiteEventMenu: true,
      }),
    ).toBe('website.default_page');
    expect(
      isEventPageTemplate({
        template: 'website.homepage',
        name: 'event/test-1',
        hasWebsiteEventMenu: true,
      }),
    ).toBe('website.homepage');
  });
});

describe('small event extensions', () => {
  test('the tag website default comes from the context', () => {
    expect(defaultEventTagWebsiteId(5n)).toBe(5n);
    expect(defaultEventTagWebsiteId(null)).toBeNull();
  });

  test('tag categories are published by default', () => {
    expect(defaultTagCategoryIsPublished()).toBe(true);
  });

  test('the type community menu follows its website menu', () => {
    expect(computeEventTypeCommunityMenu(true)).toBe(true);
    expect(computeEventTypeCommunityMenu(false)).toBe(false);
  });

  test('the website registration fields are the whitelisted ones', () => {
    expect([...WEBSITE_REGISTRATION_ALLOWED_FIELDS].sort()).toEqual([
      'company_name',
      'email',
      'event_id',
      'event_slot_id',
      'event_ticket_id',
      'name',
      'phone',
    ]);
    expect(getWebsiteRegistrationAllowedFields()).toBe(WEBSITE_REGISTRATION_ALLOWED_FIELDS);
  });

  test('the registration base URL is the event one when set', () => {
    expect(
      registrationBaseUrl({
        eventBaseUrl: 'https://event.example',
        defaultBaseUrl: 'https://default',
      }),
    ).toBe('https://event.example');
    expect(registrationBaseUrl({ eventBaseUrl: null, defaultBaseUrl: 'https://default' })).toBe(
      'https://default',
    );
  });
});
