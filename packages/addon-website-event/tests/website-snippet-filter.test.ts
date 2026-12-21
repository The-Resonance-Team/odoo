import { describe, expect, test } from 'bun:test';

import { defaultSnippetFilterFieldNames, getHardcodedEventSamples } from '../index';

// Odoo 20 source: odoo-old/addons/website_event/models/website_snippet_filter.py
// :12-57 (pinned 67611077d3ee).

const dt = (iso: string): Date => new Date(iso);
const today = dt('2020-07-06T00:00:00Z');

describe('getHardcodedEventSamples (:12-51)', () => {
  test('six event samples dated around today', () => {
    const samples = getHardcodedEventSamples({ today, samples: [] });
    expect(samples).toHaveLength(6);
    expect(samples[0]).toEqual({
      cover_properties:
        '{"background-image": "url(\'/website_event/static/src/img/event_cover_1.jpg\')", "resize_class": "o_record_has_cover cover_auto", "opacity": "0.4"}',
      name: 'Great Reno Ballon Race',
      date_begin: '2020-07-16',
      date_end: '2020-07-17',
    });
    expect(samples[1]).toMatchObject({ date_begin: '2020-07-06', date_end: '2020-07-08' });
    expect(samples[2]).toMatchObject({ date_begin: '2020-08-31', date_end: '2020-09-05' });
    expect(samples[3]).toMatchObject({ date_begin: '2020-07-13', date_end: '2020-07-13' });
    expect(samples[4]).toMatchObject({ date_begin: '2020-07-07', date_end: '2020-07-09' });
    expect(samples[5]).toMatchObject({ date_begin: '2020-07-08', date_end: '2020-07-10' });
  });

  test('parent samples are merged index by index and overridden', () => {
    const merged = getHardcodedEventSamples({
      today,
      samples: [{ name: 'Parent', custom: 'kept' }],
    });
    expect(merged).toHaveLength(6);
    expect(merged[0]).toMatchObject({ name: 'Great Reno Ballon Race', custom: 'kept' });
  });
});

describe('defaultSnippetFilterFieldNames (:53-57)', () => {
  test('event.event defaults to name and subtitle', () => {
    expect(
      defaultSnippetFilterFieldNames({ contextModel: 'event.event', hasFieldNames: true }),
    ).toBe('name,subtitle');
    expect(
      defaultSnippetFilterFieldNames({ contextModel: 'blog.post', hasFieldNames: true }),
    ).toBeNull();
    expect(
      defaultSnippetFilterFieldNames({ contextModel: 'event.event', hasFieldNames: false }),
    ).toBeNull();
  });
});
