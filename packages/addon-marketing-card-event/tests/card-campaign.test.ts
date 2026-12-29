import { describe, expect, test } from 'bun:test';

import { getAllowedEventModelNames, computeTargetUrlPlaceholder, getRecordUrl } from '../index';

describe('getAllowedEventModelNames', () => {
  test('filters event.* models from selection tuples', () => {
    expect(
      getAllowedEventModelNames([
        ['event.registration', 'Registration'],
        ['res.partner', 'Contact'],
        ['event.booth', 'Booth'],
      ]),
    ).toEqual(['event.registration', 'event.booth']);
  });

  test('accepts plain model names', () => {
    expect(getAllowedEventModelNames(['event.track', 'res.partner'])).toEqual(['event.track']);
  });
});

describe('computeTargetUrlPlaceholder', () => {
  test('event model with event_id gets Event page', () => {
    expect(
      computeTargetUrlPlaceholder({
        resModel: 'event.registration',
        hasEventIdField: true,
        allowedEventModelNames: ['event.registration'],
        isPublishedMixin: false,
      }),
    ).toBe('Event page');
  });

  test('published event model gets Target record wording', () => {
    expect(
      computeTargetUrlPlaceholder({
        resModel: 'event.registration',
        hasEventIdField: true,
        allowedEventModelNames: ['event.registration'],
        isPublishedMixin: true,
      }),
    ).toBe('Target record (if published) or Event page');
  });

  test('non-event published model gets Home page wording', () => {
    expect(
      computeTargetUrlPlaceholder({
        resModel: 'res.partner',
        hasEventIdField: false,
        allowedEventModelNames: [],
        isPublishedMixin: true,
      }),
    ).toBe('Target record (if published) or Home page');
  });
});

describe('getRecordUrl', () => {
  test('falls back to event share url', () => {
    expect(
      getRecordUrl({
        recordUrl: '',
        hasEventId: true,
        recordModel: 'event.registration',
        allowedEventModelNames: ['event.registration'],
        eventShareUrl: 'https://event/share',
      }),
    ).toBe('https://event/share');
  });

  test('keeps existing record url', () => {
    expect(
      getRecordUrl({
        recordUrl: 'https://record',
        hasEventId: true,
        recordModel: 'event.registration',
        allowedEventModelNames: ['event.registration'],
        eventShareUrl: 'https://event/share',
      }),
    ).toBe('https://record');
  });

  test('supports positional arguments', () => {
    expect(
      getRecordUrl('', true, 'event.registration', ['event.registration'], 'https://event/share'),
    ).toBe('https://event/share');
  });
});
