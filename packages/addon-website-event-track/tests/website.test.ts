import { describe, expect, test } from 'bun:test';
import {
  appendTrackSearchDetail,
  buildWebmanifest,
  checkEventsAppName,
  computeEventsAppName,
  EventsAppNameError,
} from '../index';

describe('website events app name', () => {
  test('keeps a set name, defaults to "<name> Events"', () => {
    // tests/test_website_event.py TestWebsiteEvent.test_event_app_name
    expect(computeEventsAppName({ name: 'Foo', eventsAppName: null })).toBe('Foo Events');
    expect(computeEventsAppName({ name: 'Foo', eventsAppName: 'Bar Events' })).toBe('Bar Events');
    // A later rename does not overwrite the stored value.
    expect(computeEventsAppName({ name: 'Bar', eventsAppName: 'Foo Events' })).toBe('Foo Events');
  });

  test('the name is required', () => {
    expect(() => checkEventsAppName('')).toThrow(EventsAppNameError);
    expect(() => checkEventsAppName(null)).toThrow('"Events App Name" field is required.');
    expect(() => checkEventsAppName('Name')).not.toThrow();
  });
});

describe('website search details', () => {
  test('the track detail is appended only for the track search', () => {
    const existing = ['a'];
    expect(
      appendTrackSearchDetail({ searchType: 'track', details: existing, trackDetail: 'b' }),
    ).toEqual(['a', 'b']);
    expect(
      appendTrackSearchDetail({ searchType: 'event', details: existing, trackDetail: 'b' }),
    ).toEqual(['a']);
    expect(existing).toEqual(['a']);
  });
});

describe('webmanifest', () => {
  test('builds the PWA metadata', () => {
    // controllers/webmanifest.py:15-41
    expect(
      buildWebmanifest({
        eventsAppName: 'Foo Events',
        companyName: 'Foo',
        eventUrl: '/event',
        appIconUrl: (size) => `/web/image/website/1/app_icon/${size}`,
      }),
    ).toEqual({
      name: 'Foo Events',
      short_name: 'Foo Events',
      description: 'Foo Online Events Application',
      scope: '/event',
      start_url: '/event',
      display: 'standalone',
      background_color: '#ffffff',
      theme_color: '#875A7B',
      icons: [
        { src: '/web/image/website/1/app_icon/192x192', sizes: '192x192', type: 'image/png' },
        { src: '/web/image/website/1/app_icon/512x512', sizes: '512x512', type: 'image/png' },
      ],
    });
  });
});
