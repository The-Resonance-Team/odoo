import { describe, expect, test } from 'bun:test';

import {
  buildOfferJsonldVals,
  getBreadcrumbItems,
  getJsonldDict,
  getTicketOfferJsonlds,
  prepareJsonldVals,
} from '../index';

const dt = (iso: string): Date => new Date(iso);

describe('prepareJsonldVals (:675-732)', () => {
  const base = {
    isDone: false,
    websiteVisibility: 'public',
    baseUrl: 'https://x.example',
    addressId: null,
    addressName: null,
    addressCity: null,
    postalAddress: {},
    companyCountryCode: 'BE',
    eventShareUrl: 'https://x.example/event/e-1',
    subtitle: 'Sub',
    description: null,
    kanbanState: 'normal',
    eventUrl: 'https://x.example/event/e-1',
    name: 'Event',
    dateBegin: dt('2022-12-31T10:00:00Z'),
    dateEnd: dt('2022-12-31T12:00:00Z'),
    imageUrl: null,
    organizer: null,
    offers: [],
  } as const;

  test('an online event is a VirtualLocation', () => {
    expect(prepareJsonldVals(base)).toEqual({
      '@type': 'Event',
      '@id': 'https://x.example/event/e-1/#event',
      name: 'Event',
      url: 'https://x.example/event/e-1',
      startDate: '2022-12-31T10:00:00+00:00',
      endDate: '2022-12-31T12:00:00+00:00',
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
      location: { '@type': 'VirtualLocation', url: 'https://x.example/event/e-1' },
      description: 'Sub',
    });
  });

  test('a physical event is a Place with its postal address', () => {
    const vals = prepareJsonldVals({
      ...base,
      addressId: 9n,
      addressName: 'Grand Place',
      postalAddress: { '@type': 'PostalAddress', streetAddress: 'Grand Place' },
    });
    expect(vals.location).toEqual({
      '@type': 'Place',
      name: 'Grand Place',
      address: { '@type': 'PostalAddress', streetAddress: 'Grand Place', addressCountry: 'BE' },
    });
    expect(vals.eventAttendanceMode).toBe('https://schema.org/OfflineEventAttendanceMode');
  });

  test('the city names the place and an existing country is kept', () => {
    const vals = prepareJsonldVals({
      ...base,
      addressId: 9n,
      addressCity: 'Brussels',
      postalAddress: { '@type': 'PostalAddress', addressCountry: 'FR' },
    });
    expect(vals.location).toEqual({
      '@type': 'Place',
      name: 'Brussels',
      address: { '@type': 'PostalAddress', addressCountry: 'FR' },
    });
  });

  test('a cancelled event is EventCancelled', () => {
    expect(prepareJsonldVals({ ...base, kanbanState: 'cancel' }).eventStatus).toBe(
      'https://schema.org/EventCancelled',
    );
  });

  test('the description falls back on the plain text of the HTML', () => {
    expect(
      prepareJsonldVals({ ...base, subtitle: null, description: '<p>Hello <b>world</b></p>' })
        .description,
    ).toBe('Hello world');
    expect(prepareJsonldVals({ ...base, subtitle: null, description: null }).description).toBe(
      undefined,
    );
  });

  test('the image is the base URL plus the image path', () => {
    expect(prepareJsonldVals({ ...base, imageUrl: '/web/image/1' }).image).toBe(
      'https://x.example/web/image/1',
    );
  });

  test('the organizer is the company reference or an Organization', () => {
    expect(
      prepareJsonldVals({ ...base, organizer: { isCompany: true, name: 'X', website: null } })
        .organizer,
    ).toEqual({ '@id': 'https://x.example/#organization' });
    expect(
      prepareJsonldVals({
        ...base,
        organizer: { isCompany: false, name: 'Org', website: 'https://org.example' },
      }).organizer,
    ).toEqual({ '@type': 'Organization', name: 'Org', url: 'https://org.example' });
  });

  test('offers are only added when there are some', () => {
    expect(prepareJsonldVals({ ...base, offers: [{ '@type': 'Offer' }] }).offers).toEqual([
      { '@type': 'Offer' },
    ]);
    expect(prepareJsonldVals(base).offers).toBeUndefined();
  });

  test('a done or non-public event has no schema', () => {
    expect(prepareJsonldVals({ ...base, isDone: true })).toEqual({});
    expect(prepareJsonldVals({ ...base, websiteVisibility: 'link' })).toEqual({});
  });
});

describe('buildOfferJsonldVals and getTicketOfferJsonlds (:734-770)', () => {
  const ticket = {
    name: 'Standard',
    isExpired: false,
    isSoldOut: false,
    seatsLimited: true,
    seatsAvailable: 3,
    startSaleDatetime: dt('2022-12-01T00:00:00Z'),
    endSaleDatetime: dt('2022-12-31T00:00:00Z'),
  } as const;
  const common = {
    currencyName: 'EUR',
    eventWebsiteUrl: '/event/e-1',
    eventBaseUrl: 'http://localhost:8069',
  } as const;

  test('an available ticket carries its inventory, sale window and URL', () => {
    expect(buildOfferJsonldVals({ ...common, ticket })).toEqual({
      '@type': 'Offer',
      name: 'Standard',
      price: 0,
      priceCurrency: 'EUR',
      availability: 'https://schema.org/InStock',
      inventoryLevel: { '@type': 'QuantitativeValue', value: 3 },
      validFrom: '2022-12-01T00:00:00+00:00',
      validThrough: '2022-12-31T00:00:00+00:00',
      url: 'http://localhost:8069/event/e-1/register',
    });
  });

  test('the visited website localizes the url and provides its domain', () => {
    // test_jsonld_offer_url_on_other_website: fr prefix on website 2.
    expect(
      buildOfferJsonldVals({
        ...common,
        ticket,
        websiteBaseUrl: 'https://site2.example',
        localizeUrl: (path) => '/fr' + path,
      }).url,
    ).toBe('https://site2.example/fr/event/e-1/register');
  });

  test('a sold-out or expired ticket is SoldOut without URL', () => {
    for (const closed of [
      { ...ticket, isSoldOut: true },
      { ...ticket, isExpired: true },
    ]) {
      const offer = buildOfferJsonldVals({ ...common, ticket: closed });
      expect(offer.availability).toBe('https://schema.org/SoldOut');
      expect(offer.url).toBeUndefined();
    }
  });

  test('expired tickets are filtered out of the offer list', () => {
    const offers = getTicketOfferJsonlds([{ ...ticket, isExpired: true }, ticket], common);
    expect(offers).toHaveLength(1);
    expect(offers[0]?.name).toBe('Standard');
  });
});

describe('breadcrumbs and jsonld dict (:772-787)', () => {
  test('a detail page adds the event to Home and Events', () => {
    expect(
      getBreadcrumbItems({ isDetailPage: true, name: 'Event', websiteUrl: '/event/e-1' }),
    ).toEqual([
      ['Home', '/'],
      ['Events', '/event'],
      ['Event', '/event/e-1'],
    ]);
    expect(
      getBreadcrumbItems({ isDetailPage: false, name: 'Event', websiteUrl: '/event/e-1' }),
    ).toEqual([
      ['Home', '/'],
      ['Events', '/event'],
    ]);
  });

  test('the dict holds the website schema then the page schema', () => {
    const websiteSchema = { '@type': 'Organization' };
    expect(
      getJsonldDict({
        isDetailPage: true,
        websiteSchema,
        eventVals: {},
        collectionVals: null,
      }),
    ).toEqual([websiteSchema]);
    expect(
      getJsonldDict({
        isDetailPage: true,
        websiteSchema,
        eventVals: { '@type': 'Event' },
        collectionVals: null,
      }),
    ).toEqual([websiteSchema, { '@type': 'Event' }]);
    expect(
      getJsonldDict({
        isDetailPage: false,
        websiteSchema,
        eventVals: {},
        collectionVals: { '@type': 'CollectionPage' },
      }),
    ).toEqual([websiteSchema, { '@type': 'CollectionPage' }]);
  });
});
