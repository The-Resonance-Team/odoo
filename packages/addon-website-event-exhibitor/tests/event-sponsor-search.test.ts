import { describe, expect, test } from 'bun:test';

import {
  appendSponsorSearchDetail,
  buildProfilePageJsonldVals,
  buildSponsorReadValues,
  getBreadcrumbItems,
  getSponsorSearchDetail,
  planSponsorJsonld,
  prepareJsonldVals,
  SPONSOR_READ_FIELDS,
} from '../index';

// Source: odoo-old/addons/website_event_exhibitor/models/event_sponsor.py,
// website.py and controllers/exhibitor.py (pinned 67611077d3ee).

describe('getSponsorSearchDetail (:177-194)', () => {
  test('the website search descriptor', () => {
    expect(
      getSponsorSearchDetail({ eventId: 7, order: 'name', sponsorsLabel: 'Sponsors' }),
    ).toEqual({
      model: 'event.sponsor',
      baseDomain: [
        ['event_id', '=', 7],
        ['exhibitor_type', '!=', 'sponsor'],
      ],
      searchFields: ['name', 'website_description'],
      fetchFields: ['name', 'website_url', 'website_description'],
      mapping: {
        name: { name: 'name', type: 'text', match: true },
        website_url: { name: 'website_url', type: 'text', truncate: false },
        description: {
          name: 'website_description',
          type: 'text',
          truncate: true,
          html: true,
          match: true,
        },
      },
      icon: 'oi_black-tie',
      order: 'name',
      groupName: 'Sponsors',
    });
  });
});

describe('prepareJsonldVals (:211-232)', () => {
  const base = {
    isCompany: false,
    name: 'Jane',
    sponsorUrl: 'https://example.com/event/e/exhibitor/jane',
    subtitle: null,
    phone: null,
    email: null,
    url: null,
    websiteImageUrl: null,
    baseUrl: 'https://example.com',
  };

  test('a person with only the required values', () => {
    expect(prepareJsonldVals(base)).toEqual({
      '@type': 'Person',
      '@id': 'https://example.com/event/e/exhibitor/jane/#person',
      name: 'Jane',
      mainEntityOfPage: 'https://example.com/event/e/exhibitor/jane',
    });
  });

  test('a company with every optional value', () => {
    expect(
      prepareJsonldVals({
        ...base,
        isCompany: true,
        subtitle: 'Slogan',
        phone: '0123',
        email: 'jane@example.com',
        url: 'https://jane.example',
        websiteImageUrl: '/web/image/event.sponsor/1/image_256',
      }),
    ).toEqual({
      '@type': 'Organization',
      '@id': 'https://example.com/event/e/exhibitor/jane/#organization',
      name: 'Jane',
      mainEntityOfPage: 'https://example.com/event/e/exhibitor/jane',
      description: 'Slogan',
      telephone: '0123',
      email: 'jane@example.com',
      url: 'https://jane.example',
      image: 'https://example.com/web/image/event.sponsor/1/image_256',
    });
  });
});

describe('profile page JSON-LD (:249-268)', () => {
  test('_build_profilepage_jsonld_vals wraps the sponsor values', () => {
    expect(buildProfilePageJsonldVals('https://example.com/x', { '@type': 'Person' })).toEqual({
      '@type': 'ProfilePage',
      url: 'https://example.com/x',
      mainEntity: { '@type': 'Person' },
    });
  });

  test('a saved sponsor plans a profile on detail and a collection on list', () => {
    const input = {
      hasRecord: true,
      isDetailPage: true,
      localizedAbsoluteUrl: 'https://example.com/x',
      mainEntity: { '@type': 'Person' },
      eventSlug: 'my-event',
      exhibitorsLabel: 'Exhibitors',
    };
    expect(planSponsorJsonld(input)).toEqual({
      kind: 'profile',
      values: {
        '@type': 'ProfilePage',
        url: 'https://example.com/x',
        mainEntity: { '@type': 'Person' },
      },
    });
    expect(planSponsorJsonld({ ...input, isDetailPage: false })).toEqual({
      kind: 'collection',
      title: 'Exhibitors',
      url: '/event/my-event/exhibitors',
    });
  });

  test('no record plans nothing', () => {
    expect(
      planSponsorJsonld({
        hasRecord: false,
        isDetailPage: false,
        localizedAbsoluteUrl: '',
        mainEntity: {},
        eventSlug: 'e',
        exhibitorsLabel: 'Exhibitors',
      }),
    ).toBeNull();
  });
});

describe('getBreadcrumbItems (:234-247)', () => {
  const base = {
    baseItems: [['Home', '/']] as const,
    hasRecord: true,
    eventName: 'TestEvent',
    eventWebsiteUrl: '/event/test-event',
    eventSlug: 'test-event',
    sponsorName: 'Acme',
    sponsorWebsiteUrl: '/event/test-event/exhibitor/acme',
    isDetailPage: false,
    eventsLabel: 'Events',
    exhibitorsLabel: 'Exhibitors',
  };

  test('the base items plus Events', () => {
    expect(getBreadcrumbItems({ ...base, hasRecord: false })).toEqual([
      ['Home', '/'],
      ['Events', '/event'],
    ]);
  });

  test('the event and exhibitors list on a list page', () => {
    expect(getBreadcrumbItems(base)).toEqual([
      ['Home', '/'],
      ['Events', '/event'],
      ['TestEvent', '/event/test-event'],
      ['Exhibitors', '/event/test-event/exhibitors'],
    ]);
  });

  test('the sponsor on a detail page', () => {
    expect(getBreadcrumbItems({ ...base, isDetailPage: true })).toEqual([
      ['Home', '/'],
      ['Events', '/event'],
      ['TestEvent', '/event/test-event'],
      ['Exhibitors', '/event/test-event/exhibitors'],
      ['Acme', '/event/test-event/exhibitor/acme'],
    ]);
  });
});

describe('event_sponsor_read marshalling (controllers/exhibitor.py:183-213)', () => {
  const event = {
    name: 'TestEvent',
    isOngoing: true,
    isDone: false,
    startToday: true,
    startRemaining: '2 hours',
    dateBegin: new Date('2020-07-06T07:00:00Z'),
  };
  const input = {
    name: 'Acme',
    subtitle: null,
    url: null,
    email: null,
    phone: null,
    websiteDescription: null,
    websiteImageUrl: null,
    hourFrom: 8,
    hourTo: 18,
    isInOpeningHours: true,
    eventDateTz: 'Europe/Brussels',
    countryFlagUrl: null,
    country: null,
    sponsorType: { id: 3, name: 'Gold' },
    event,
    hourFromStr: '08:00',
    hourToStr: '18:00',
  };

  test('the read field list', () => {
    expect(SPONSOR_READ_FIELDS).toEqual([
      'name',
      'subtitle',
      'url',
      'email',
      'phone',
      'website_description',
      'website_image_url',
      'hour_from',
      'hour_to',
      'is_in_opening_hours',
      'event_date_tz',
      'country_flag_url',
    ]);
  });

  test('no country is False, a country carries its name and id', () => {
    expect(buildSponsorReadValues(input).country_name).toBeNull();
    expect(buildSponsorReadValues(input).country_id).toBeNull();
    const withCountry = buildSponsorReadValues({
      ...input,
      country: { id: 20, name: 'Belgium' },
    });
    expect(withCountry.country_name).toBe('Belgium');
    expect(withCountry.country_id).toBe(20);
  });

  test('the sponsor type, event flags and hour strings', () => {
    const values = buildSponsorReadValues(input);
    expect(values.sponsor_type_name).toBe('Gold');
    expect(values.sponsor_type_id).toBe(3);
    expect(values.event_name).toBe('TestEvent');
    expect(values.event_is_ongoing).toBe(true);
    expect(values.event_is_done).toBe(false);
    expect(values.event_start_today).toBe(true);
    expect(values.event_start_remaining).toBe('2 hours');
    expect(values.event_date_begin).toBe(event.dateBegin);
    expect(values.hour_from_str).toBe('08:00');
    expect(values.hour_to_str).toBe('18:00');
  });
});

describe('appendSponsorSearchDetail (website.py:7-11)', () => {
  test('only the sponsor search type appends', () => {
    expect(appendSponsorSearchDetail('sponsor', ['base'], 'sponsor')).toEqual(['base', 'sponsor']);
    expect(appendSponsorSearchDetail('event', ['base'], 'sponsor')).toEqual(['base']);
  });
});
