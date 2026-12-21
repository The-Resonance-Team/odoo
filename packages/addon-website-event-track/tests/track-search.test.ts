import { describe, expect, test } from 'bun:test';
import {
  buildTagSearchDomain,
  getEventTracksAgendaDomain,
  getEventTracksDomain,
  groupSearchTags,
  parseSearchTags,
  searchGetDetail,
} from '../index';

describe('event track domains', () => {
  test('agenda domain keeps published tracks or visible stages', () => {
    // controllers/event_track.py:23-35
    expect(getEventTracksAgendaDomain(5)).toEqual([
      '&',
      ['event_id', '=', 5],
      '|',
      ['is_published', '=', true],
      ['stage_id.is_visible_in_agenda', '=', true],
    ]);
  });

  test('the registration desk group also sees unpublished tracks', () => {
    const base = getEventTracksAgendaDomain(5);
    expect(getEventTracksDomain({ eventId: 5, hasRegistrationDeskGroup: true })).toEqual(base);
    expect(getEventTracksDomain({ eventId: 5, hasRegistrationDeskGroup: false })).toEqual([
      '&',
      ...base,
      ['is_published', '=', true],
    ]);
  });
});

describe('search detail', () => {
  test('describes the event track search', () => {
    const detail = searchGetDetail({ eventId: 5, order: 'date asc' });
    expect(detail.model).toBe('event.track');
    expect(detail.baseDomain).toEqual([getEventTracksAgendaDomain(5)]);
    expect(detail.searchFields).toEqual(['name', 'partner_name']);
    expect(detail.fetchFields).toEqual(['name', 'website_url', 'partner_name', 'description']);
    expect(detail.icon).toBe('mic');
    expect(detail.order).toBe('date asc');
    expect(detail.groupName).toBe('Talks');
    expect(detail.mapping.name).toEqual({ name: 'name', type: 'text', match: true });
    expect(detail.mapping.website_url).toEqual({
      name: 'website_url',
      type: 'text',
      truncate: false,
    });
    expect(detail.mapping.search_item_metadata).toEqual({
      name: 'partner_name',
      type: 'text',
      html: true,
      match: true,
    });
    expect(detail.mapping.description).toEqual({
      name: 'description',
      type: 'text',
      truncate: true,
      html: true,
      match: true,
    });
  });
});

describe('tag search parsing', () => {
  test('parses a literal list of ids', () => {
    expect(parseSearchTags('[1, 2]')).toEqual([1, 2]);
    expect(parseSearchTags('3')).toEqual([3]);
    expect(parseSearchTags('[1, "x", 2.5]')).toEqual([1]);
    expect(parseSearchTags('')).toEqual([]);
    expect(parseSearchTags(null)).toEqual([]);
    expect(parseSearchTags('not a list')).toEqual([]);
  });

  test('groups tags by category in first-seen order', () => {
    const groups = groupSearchTags([
      { id: 1, categoryId: 10 },
      { id: 2, categoryId: 20 },
      { id: 3, categoryId: 10 },
    ]);
    expect(groups).toEqual([
      { categoryId: 10, tagIds: [1, 3] },
      { categoryId: 20, tagIds: [2] },
    ]);
    expect(buildTagSearchDomain(groups)).toEqual([
      [['tag_ids', 'in', [1, 3]]],
      [['tag_ids', 'in', [2]]],
    ]);
  });
});
