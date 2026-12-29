import { describe, expect, test } from 'bun:test';

import {
  PORTAL_RATING_FORMAT_PROPERTIES,
  applyPortalRatingToMessageValues,
  computePortalRatingFormatPropertiesNames,
  formatPublisherRating,
} from '../index';

// Odoo 20 source: odoo-old/addons/portal_rating/models/mail_message.py:12-79.
// portal_rating ships no Python tests for these hooks; expected values are
// transcribed from the source.

describe('computePortalRatingFormatPropertiesNames (mail_message.py:12-24)', () => {
  test('adds rating and rating_value when ratingInclude is true', () => {
    const base = new Set(['id', 'body']);
    expect(
      [...computePortalRatingFormatPropertiesNames(base, { ratingInclude: true })].sort(),
    ).toEqual(['body', 'id', 'rating', 'rating_value']);
    // does not mutate the base
    expect([...base].sort()).toEqual(['body', 'id']);
  });

  test('returns a copy of the base when rating is not requested', () => {
    const base = new Set(['id']);
    const out = computePortalRatingFormatPropertiesNames(base);
    expect([...out]).toEqual(['id']);
    expect(out).not.toBe(base);
  });

  test('exposes the rating properties constant', () => {
    expect([...PORTAL_RATING_FORMAT_PROPERTIES].sort()).toEqual(['rating', 'rating_value']);
  });
});

describe('formatPublisherRating (mail_message.py:62-79)', () => {
  test('formats a publisher rating with avatar and comment', () => {
    expect(
      formatPublisherRating({
        id: 5,
        publisherComment: 'Great!',
        publisherId: 7,
        publisherName: 'Alice',
        publisherDatetimeFormatted: 'Jan 1, 2026',
      }),
    ).toEqual({
      id: 5,
      publisher_avatar: '/web/image/res.partner/7/avatar_128/50x50',
      publisher_comment: 'Great!',
      publisher_datetime: 'Jan 1, 2026',
      publisher_id: 7,
      publisher_name: 'Alice',
    });
  });

  test('defaults missing comment/name and clears avatar/id when no publisher', () => {
    expect(
      formatPublisherRating({
        id: 6,
        publisherComment: null,
        publisherId: null,
        publisherName: '',
        publisherDatetimeFormatted: '',
      }),
    ).toEqual({
      id: 6,
      publisher_avatar: '',
      publisher_comment: '',
      publisher_datetime: '',
      publisher_id: false,
      publisher_name: '',
    });
  });
});

describe('applyPortalRatingToMessageValues (mail_message.py:26-60)', () => {
  const messages = [
    { id: 10, model: 'product.template', resId: 1 },
    { id: 11, model: 'product.template', resId: 1 },
  ];
  const valuesList = [{ body: 'a' }, { body: 'b' }];
  const rating = {
    id: 99,
    publisher_avatar: '/web/image/res.partner/7/avatar_128/50x50',
    publisher_comment: 'Nice',
    publisher_datetime: 'Jan 1, 2026',
    publisher_id: 7 as number | false,
    publisher_name: 'Alice',
  };
  const ratingsByMessageId = new Map([[10, rating]]);
  const stats = { avg: 4, total: 2, percent: { 1: 0, 2: 0, 3: 0, 4: 50, 5: 50 } };
  const ratingStatsByRecord = new Map([['product.template:1', stats]]);

  test('attaches rating_id and rating_stats when rating is requested', () => {
    const out = applyPortalRatingToMessageValues(
      messages,
      valuesList,
      new Set(['rating']),
      ratingsByMessageId,
      ratingStatsByRecord,
    );
    expect(out[0]).toEqual({ body: 'a', rating_id: rating, rating_stats: stats });
    expect(out[1]).toEqual({ body: 'b', rating_id: {}, rating_stats: stats });
    // does not mutate inputs
    expect(valuesList[0]).toEqual({ body: 'a' });
  });

  test('omits rating_stats when the record has no rating stats', () => {
    const out = applyPortalRatingToMessageValues(
      messages,
      valuesList,
      new Set(['rating']),
      ratingsByMessageId,
      new Map(),
    );
    expect(out[0]).toEqual({ body: 'a', rating_id: rating });
    expect('rating_stats' in out[0]).toBe(false);
  });

  test('returns a copy unchanged when rating is not in properties', () => {
    const out = applyPortalRatingToMessageValues(
      messages,
      valuesList,
      new Set(['body']),
      ratingsByMessageId,
      ratingStatsByRecord,
    );
    expect(out).toEqual(valuesList);
    expect(out).not.toBe(valuesList);
  });
});
