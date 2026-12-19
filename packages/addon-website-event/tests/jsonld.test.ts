import { describe, expect, test } from 'bun:test';

import {
  buildCollectionpageJsonldVals,
  buildPostalAddressJsonldVals,
  textFromHtml,
  toIsoDatetime,
} from '../index';

const dt = (iso: string): Date => new Date(iso);

describe('toIsoDatetime (mixins.py:449-462)', () => {
  test('a datetime is ISO with seconds and UTC, a date is unchanged', () => {
    expect(toIsoDatetime(dt('2022-12-31T10:00:00Z'))).toBe('2022-12-31T10:00:00+00:00');
    expect(toIsoDatetime('2022-12-31')).toBe('2022-12-31');
    expect(toIsoDatetime(null)).toBeNull();
  });
});

describe('buildPostalAddressJsonldVals (mixins.py:428-447)', () => {
  test('drops empty fields and keeps the filled ones', () => {
    expect(
      buildPostalAddressJsonldVals({
        street: 'Rue 1',
        street2: 'Apt 2',
        city: 'Brussels',
        zip: '1000',
        stateCode: 'BRU',
        countryCode: 'BE',
      }),
    ).toEqual({
      '@type': 'PostalAddress',
      streetAddress: 'Rue 1, Apt 2',
      addressLocality: 'Brussels',
      postalCode: '1000',
      addressRegion: 'BRU',
      addressCountry: 'BE',
    });
    expect(
      buildPostalAddressJsonldVals({
        street: null,
        street2: null,
        city: null,
        zip: null,
        stateCode: null,
        countryCode: null,
      }),
    ).toEqual({});
  });
});

describe('buildCollectionpageJsonldVals (mixins.py:379-407)', () => {
  test('wraps the items in a flat ItemList', () => {
    expect(
      buildCollectionpageJsonldVals({
        name: 'Events',
        baseUrl: 'https://x.example',
        localizedPath: '/event',
        items: [{ url: 'https://x.example/event/e-1', name: 'Event 1' }],
      }),
    ).toEqual({
      '@type': 'CollectionPage',
      name: 'Events',
      url: 'https://x.example/event',
      publisher: { '@id': 'https://x.example/#organization' },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: 1,
        itemListElement: [
          { '@type': 'ListItem', position: 1, url: 'https://x.example/event/e-1', name: 'Event 1' },
        ],
      },
    });
  });
});

describe('textFromHtml (website tools.py:70-95)', () => {
  test('joins the text nodes and optionally collapses whitespace', () => {
    expect(textFromHtml('<p>Hello <b>world</b></p>', true)).toBe('Hello world');
    expect(textFromHtml('<p>Hello&nbsp;<b>world</b></p>', true)).toBe('Hello world');
    expect(textFromHtml('<p>a</p><p>b</p>', true)).toBe('a b');
  });

  test('drops script, style and svg content', () => {
    expect(
      textFromHtml('<p>keep</p><script>drop()</script><svg><text>drop</text></svg>', true),
    ).toBe('keep');
  });
});
