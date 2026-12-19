import { describe, expect, test } from 'bun:test';

import {
  coverImageFromProperties,
  DEFAULT_EVENT_COVER_PROPERTIES,
  defaultCoverProperties,
  defaultWebsiteMeta,
  imageUrlFromCoverProperties,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event/models/event_event.py:36-44
// and :530-539 (pinned 67611077d3ee).
// Odoo tests: test_website_event.py test_website_event_social_image.

describe('coverImageFromProperties (:530-539)', () => {
  test('extracts the background image without url() and quotes', () => {
    // test_website_event_social_image asserts og:image for the three forms.
    expect(coverImageFromProperties('{"background-image": "url(\'/1.jpg\')"}')).toBe('/1.jpg');
    expect(coverImageFromProperties('{"background-image": "url(\\"/2.jpg\\")"}')).toBe('/2.jpg');
    expect(coverImageFromProperties('{"background-image": "url(/3.jpg)"}')).toBe('/3.jpg');
  });

  test('a missing background is empty', () => {
    expect(coverImageFromProperties('{}')).toBe('');
  });
});

describe('imageUrlFromCoverProperties (website/mixins.py:199-205)', () => {
  test('extracts the url inside url()', () => {
    expect(imageUrlFromCoverProperties('{"background-image": "url(\'/1.jpg\')"}')).toBe('/1.jpg');
    expect(imageUrlFromCoverProperties('{"background-image": "url(/2.jpg)"}')).toBe('/2.jpg');
    expect(imageUrlFromCoverProperties('{}')).toBeNull();
  });
});

describe('defaultWebsiteMeta (:530-539)', () => {
  test('fills the OpenGraph, Twitter and description values', () => {
    expect(
      defaultWebsiteMeta({
        coverProperties: '{"background-image": "url(\'/1.jpg\')"}',
        name: 'Event With Menu',
        subtitle: 'A subtitle',
        base: {
          defaultOpengraph: { 'og:type': 'event' },
          defaultTwitter: { 'twitter:site': '@odoo' },
          defaultMetaDescription: 'parent',
        },
      }),
    ).toEqual({
      defaultOpengraph: {
        'og:type': 'event',
        'og:image': '/1.jpg',
        'og:title': 'Event With Menu',
        'og:description': 'A subtitle',
      },
      defaultTwitter: { 'twitter:site': '@odoo', 'twitter:card': 'summary' },
      defaultMetaDescription: 'A subtitle',
    });
  });
});

describe('defaultCoverProperties (:36-44)', () => {
  test('the event cover overrides the parent values', () => {
    expect(
      defaultCoverProperties({ 'background-image': 'url(/base.jpg)', resize_class: 'x' }),
    ).toEqual({
      'background-image': "url('/website_event/static/src/img/event_cover_4.jpg')",
      resize_class: 'cover_auto',
      opacity: '0.4',
    });
    expect(DEFAULT_EVENT_COVER_PROPERTIES.opacity).toBe('0.4');
  });
});
