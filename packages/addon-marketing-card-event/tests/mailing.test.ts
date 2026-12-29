import { describe, expect, test } from 'bun:test';

import { getMailingDomainEventId, transformMailingDomain, computeMailingDomain } from '../index';
import type { Domain } from '../index';

describe('getMailingDomainEventId', () => {
  test('extracts from equality', () => {
    expect(
      getMailingDomainEventId([
        ['event_id', '=', 5],
        ['state', 'not in', ['cancel']],
      ]),
    ).toBe(5);
  });

  test('extracts from single-element in', () => {
    expect(getMailingDomainEventId([['event_id', 'in', [7]]])).toBe(7);
  });

  test('rejects multi-element in', () => {
    expect(getMailingDomainEventId([['event_id', 'in', [1, 2]]])).toBeNull();
  });
});

describe('transformMailingDomain', () => {
  test('adds event condition when absent', () => {
    expect(transformMailingDomain([['state', 'not in', ['cancel', 'draft']]], 42)).toEqual([
      '&',
      ['event_id', '=', 42],
      ['state', 'not in', ['cancel', 'draft']],
    ]);
  });

  test('rewrites existing event condition', () => {
    expect(
      transformMailingDomain(
        [
          ['event_id', '=', 5],
          ['state', 'not in', ['cancel', 'draft']],
        ],
        5,
      ),
    ).toEqual(['&', ['event_id', 'in', [5]], ['state', 'not in', ['cancel', 'draft']]]);
  });
});

describe('computeMailingDomain', () => {
  test('uses previous domain event id', () => {
    const result = computeMailingDomain({
      previousDomain: [
        ['event_id', '=', 5],
        ['state', 'not in', ['cancel', 'draft']],
      ],
      baseDomain: [
        ['event_id', '=', 5],
        ['state', 'not in', ['cancel', 'draft']],
      ],
      isCardEventMailing: true,
    });
    expect(result).toEqual([
      '&',
      ['event_id', 'in', [5]],
      ['state', 'not in', ['cancel', 'draft']],
    ]);
  });

  test('falls back to preview record event id', () => {
    const result = computeMailingDomain({
      previousDomain: [],
      baseDomain: [['state', 'not in', ['cancel', 'draft']]],
      isCardEventMailing: true,
      previewRecordEventId: 9,
    });
    expect(result).toEqual(['&', ['event_id', '=', 9], ['state', 'not in', ['cancel', 'draft']]]);
  });

  test('returns base domain when not card-event mailing', () => {
    const base: Domain = [['state', 'not in', ['cancel', 'draft']]];
    const result = computeMailingDomain({
      previousDomain: [],
      baseDomain: base,
      isCardEventMailing: false,
    });
    expect(result).toEqual(base);
  });

  test('supports positional arguments', () => {
    const result = computeMailingDomain(
      [
        ['event_id', '=', 5],
        ['state', 'not in', ['cancel', 'draft']],
      ],
      [
        ['event_id', '=', 5],
        ['state', 'not in', ['cancel', 'draft']],
      ],
    );
    expect(result).toEqual([
      '&',
      ['event_id', 'in', [5]],
      ['state', 'not in', ['cancel', 'draft']],
    ]);
  });
});
