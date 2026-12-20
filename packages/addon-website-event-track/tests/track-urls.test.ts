import { describe, expect, test } from 'bun:test';
import {
  computeLocationDisplayUrl,
  computeTrackWebsiteUrl,
  computeWebsiteImageUrl,
} from '../index';

describe('track urls', () => {
  test('the saved track url overrides the current value', () => {
    expect(
      computeTrackWebsiteUrl({
        trackId: 4,
        eventSlug: 'conf',
        trackSlug: 'talk',
        current: '/event/conf',
      }),
    ).toBe('/event/conf/track/talk');
    expect(
      computeTrackWebsiteUrl({
        trackId: null,
        eventSlug: 'conf',
        trackSlug: 'talk',
        current: '/event/conf',
      }),
    ).toBe('/event/conf');
  });

  test('the website image falls back to the id parity default', () => {
    expect(computeWebsiteImageUrl({ websiteImageUrl: '/web/image/x', trackId: 4 })).toBe(
      '/web/image/x',
    );
    expect(computeWebsiteImageUrl({ websiteImageUrl: null, trackId: 4 })).toBe(
      '/website_event_track/static/src/img/event_track_default_0.jpeg',
    );
    expect(computeWebsiteImageUrl({ websiteImageUrl: null, trackId: 5 })).toBe(
      '/website_event_track/static/src/img/event_track_default_1.jpeg',
    );
  });

  test('the location display url needs an event context and a saved location', () => {
    expect(
      computeLocationDisplayUrl({ activeModel: 'event.event', activeId: 3, locationId: 7 }),
    ).toBe('/event/3/location-display/7');
    expect(
      computeLocationDisplayUrl({ activeModel: 'event.track', activeId: 3, locationId: 7 }),
    ).toBeNull();
    expect(
      computeLocationDisplayUrl({ activeModel: 'event.event', activeId: null, locationId: 7 }),
    ).toBeNull();
    expect(
      computeLocationDisplayUrl({ activeModel: 'event.event', activeId: 3, locationId: null }),
    ).toBeNull();
  });
});
