import { describe, expect, test } from 'bun:test';

import {
  ADDON_AUTO_INSTALL,
  ADDON_DEPENDS,
  buildEventRegisterUrl,
  DEFAULT_EVENT_COVER_PLACEHOLDER,
  DEFAULT_SINGLE_EVENT_PLACEHOLDER,
  defaultColumnsPlaceholder,
  EVENT_ADDRESS_FIELDS,
  EVENT_COUNTRY_FIELDS,
  EVENT_SNAPSHOT_FIELDS,
  EVENT_SNAPSHOT_FRAGMENT_TEMPLATES,
  EVENT_SNAPSHOT_MODEL,
  EVENT_SNAPSHOT_MODEL_DISPLAY_NAME,
  EVENT_SNAPSHOT_SNIPPETS,
  EVENT_STATE_FIELDS,
  extractBackgroundImageUrl,
  formatEventAddress,
  formatEventAddressParts,
  getEventCoverUrl,
  getEventSnapshotSnippetTemplate,
  MASS_MAILING_BUILDER_ASSET_GLOBS,
  MASS_MAILING_BUILDER_ASSETS_BUNDLE,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_mass_mailing_event/ (pinned 67611077d3ee)
// __manifest__.py, static/src/builder/options/event_snapshot_snippet_info.js,
// static/src/snippets/s_event_snapshot.xml, static/src/snippets/snippet_categories.xml.

describe('addon metadata (__manifest__.py)', () => {
  test('depends on mass_mailing and website_event with auto_install', () => {
    expect(ADDON_DEPENDS).toEqual(['mass_mailing', 'website_event']);
    expect(ADDON_AUTO_INSTALL).toBe(true);
  });

  test('extends the mass_mailing builder asset bundle', () => {
    expect(MASS_MAILING_BUILDER_ASSETS_BUNDLE).toBe('mass_mailing.assets_builder');
    expect(MASS_MAILING_BUILDER_ASSET_GLOBS).toEqual([
      'website_mass_mailing_event/static/src/builder/**/*',
      'website_mass_mailing_event/static/src/snippets/**/*',
    ]);
  });
});

describe('event snapshot snippet info (event_snapshot_snippet_info.js)', () => {
  test('targets event.event with the builder field list and label', () => {
    expect(EVENT_SNAPSHOT_MODEL).toBe('event.event');
    expect(EVENT_SNAPSHOT_MODEL_DISPLAY_NAME).toBe('Event');
    // :12-19
    expect(EVENT_SNAPSHOT_FIELDS).toEqual([
      'display_name',
      'cover_properties',
      'date_begin',
      'date_tz',
      'address_id',
      'event_share_url',
    ]);
  });

  test('maps fragment keys to snippet templates (:25-34)', () => {
    expect(getEventSnapshotSnippetTemplate('columns')).toBe(
      'website_mass_mailing_event.s_event_snapshot_columns_fragment',
    );
    expect(getEventSnapshotSnippetTemplate('card')).toBe(
      'website_mass_mailing_event.s_event_snapshot_card_fragment',
    );
    expect(getEventSnapshotSnippetTemplate('aside')).toBe(
      'website_mass_mailing_event.s_event_snapshot_aside_fragment',
    );
    expect(EVENT_SNAPSHOT_FRAGMENT_TEMPLATES.aside).toBe(
      'website_mass_mailing_event.s_event_snapshot_aside_fragment',
    );
  });

  test('an unknown fragment key has no template (switch falls through)', () => {
    expect(getEventSnapshotSnippetTemplate('unknown')).toBeUndefined();
    expect(getEventSnapshotSnippetTemplate('')).toBeUndefined();
  });
});

describe('getEventCoverUrl (:8-15)', () => {
  test('extracts the background-image URL from cover_properties JSON', () => {
    // getBgImageURLFromURL handles url(...) quoting forms, as in website_event.
    expect(getEventCoverUrl(JSON.stringify({ 'background-image': "url('/1.jpg')" }))).toBe(
      '/1.jpg',
    );
    expect(getEventCoverUrl(JSON.stringify({ 'background-image': 'url("/2.jpg")' }))).toBe(
      '/2.jpg',
    );
    expect(getEventCoverUrl(JSON.stringify({ 'background-image': 'url(/3.jpg)' }))).toBe('/3.jpg');
  });

  test('falls back to the placeholder when no image is available', () => {
    expect(getEventCoverUrl('{"background-image": "none"}')).toBe(DEFAULT_EVENT_COVER_PLACEHOLDER);
    expect(getEventCoverUrl('{}')).toBe(DEFAULT_EVENT_COVER_PLACEHOLDER);
    expect(getEventCoverUrl(null)).toBe(DEFAULT_EVENT_COVER_PLACEHOLDER);
    expect(getEventCoverUrl(undefined)).toBe(DEFAULT_EVENT_COVER_PLACEHOLDER);
    expect(getEventCoverUrl('')).toBe(DEFAULT_EVENT_COVER_PLACEHOLDER);
  });

  test('falls back to the placeholder for invalid cover_properties JSON', () => {
    // Defensive: Odoo JSON.parse would throw; the port returns the placeholder.
    expect(getEventCoverUrl('not-json')).toBe(DEFAULT_EVENT_COVER_PLACEHOLDER);
  });
});

describe('extractBackgroundImageUrl', () => {
  test('returns null for empty values', () => {
    expect(extractBackgroundImageUrl(null)).toBeNull();
    expect(extractBackgroundImageUrl(undefined)).toBeNull();
    expect(extractBackgroundImageUrl('')).toBeNull();
  });

  test('returns a plain non-url value as-is', () => {
    expect(extractBackgroundImageUrl('/plain.jpg')).toBe('/plain.jpg');
  });
});

describe('event address formatting (event_address_template)', () => {
  test('shows city and country, with a comma after the city when a country is linked', () => {
    // has_city true, has_state false (no state), country present => "City, Country"
    expect(
      formatEventAddress({
        city: 'Brussels',
        country: { name: 'Belgium', stateRequired: false },
        state: null,
      }),
    ).toBe('Brussels, Belgium');
  });

  test('shows city, state code and country when the country requires a state', () => {
    expect(
      formatEventAddress({
        city: 'Springfield',
        country: { name: 'United States', stateRequired: true },
        state: { code: 'IL' },
      }),
    ).toBe('Springfield, IL, United States');
  });

  test('omits the state when the country does not require it', () => {
    expect(
      formatEventAddress({
        city: 'Paris',
        country: { name: 'France', stateRequired: false },
        state: { code: 'IDF' },
      }),
    ).toBe('Paris, France');
  });

  test('omits the state when no state is loaded', () => {
    expect(
      formatEventAddress({
        city: 'Paris',
        country: { name: 'France', stateRequired: true },
        state: null,
      }),
    ).toBe('Paris, France');
  });

  test('omits the state when there is no country', () => {
    // has_state requires country too.
    expect(formatEventAddress({ city: 'Nowhere', country: null, state: { code: 'XX' } })).toBe(
      'Nowhere',
    );
  });

  test('shows only the country when there is no city', () => {
    expect(
      formatEventAddress({
        city: null,
        country: { name: 'Belgium', stateRequired: false },
        state: null,
      }),
    ).toBe('Belgium');
  });

  test('shows only the city when there is no country', () => {
    expect(formatEventAddress({ city: 'Lone City', country: null, state: null })).toBe('Lone City');
  });

  test('returns empty when no address parts are present', () => {
    expect(formatEventAddress({ city: null, country: null, state: null })).toBe('');
    expect(formatEventAddressParts({ city: '', country: null, state: null })).toEqual([]);
  });

  test('exposes the address read fields from getAddressData (:17-45)', () => {
    expect(EVENT_ADDRESS_FIELDS).toEqual(['city', 'country_id', 'state_id']);
    expect(EVENT_COUNTRY_FIELDS).toEqual(['name', 'state_required']);
    expect(EVENT_STATE_FIELDS).toEqual(['code']);
  });
});

describe('snippet templates and defaults (s_event_snapshot.xml)', () => {
  test('registers three snippets after mass_mailing.s_coupon_code', () => {
    expect(EVENT_SNAPSHOT_SNIPPETS.map((s) => s.snippetKey)).toEqual([
      's_event_card',
      's_event_aside',
      's_event_columns',
    ]);
    for (const snippet of EVENT_SNAPSHOT_SNIPPETS) {
      expect(snippet.group).toBe('website');
      expect(snippet.label).toBe('Auto-filled from Event');
    }
    expect(EVENT_SNAPSHOT_SNIPPETS.find((s) => s.snippetKey === 's_event_card')?.name).toBe(
      'Event Card',
    );
    expect(EVENT_SNAPSHOT_SNIPPETS.find((s) => s.snippetKey === 's_event_aside')?.name).toBe(
      'Event Aside',
    );
    expect(EVENT_SNAPSHOT_SNIPPETS.find((s) => s.snippetKey === 's_event_columns')?.name).toBe(
      'Events List',
    );
  });

  test('builds the register link as event_share_url + /register', () => {
    expect(buildEventRegisterUrl('https://example.com/event/my-event-1')).toBe(
      'https://example.com/event/my-event-1/register',
    );
    expect(buildEventRegisterUrl('#')).toBe('#/register');
  });

  test('single-event placeholder defaults', () => {
    expect(DEFAULT_SINGLE_EVENT_PLACEHOLDER).toEqual({
      name: 'Example Event',
      displayName: 'Pick an event to promote it.',
      subtitle: 'Click on this block and select your events in the right-hand menu.',
      subtitle2: 'Details will appear here.',
      eventShareUrl: '#',
    });
  });

  test('columns placeholder builds Example 1 and Example 2', () => {
    expect(defaultColumnsPlaceholder(1).name).toBe('Example 1');
    expect(defaultColumnsPlaceholder(2).name).toBe('Example 2');
    expect(defaultColumnsPlaceholder(1).displayName).toBe('Pick an event to promote it.');
    expect(defaultColumnsPlaceholder(2).eventShareUrl).toBe('#');
  });
});
