// Ports of Odoo 20 test_link_tracker.py test_search_or_create against an
// in-memory store, plus the key/domain helpers of search_or_create.
import { describe, expect, test } from 'bun:test';

import {
  LINK_TRACKER_UNIQUE_FIELDS,
  LinkTrackerError,
  planSearchOrCreate,
  planTrackerCreate,
  searchOrCreateTrackers,
  serializeTrackerKey,
  trackerKey,
  trackerKeyDomain,
} from '../index';
import type {
  TrackerDomainCondition,
  TrackerKey,
  TrackerRecord,
  TrackerStore,
  TrackerVals,
} from '../index';

function domainToKey(domain: readonly TrackerDomainCondition[]): string {
  const values = domain.map(([field, operator, value]) =>
    field === 'label' && operator === 'in' ? false : value,
  );
  return serializeTrackerKey(values as unknown as TrackerKey);
}

function makeStore(titleFromUrl: (url: string) => string = (url) => url) {
  const records: TrackerRecord[] = [];
  let nextId = 1;
  const store: TrackerStore = {
    search(domains) {
      const keys = new Set(domains.map(domainToKey));
      return records.filter((record) => keys.has(serializeTrackerKey(trackerKey(record.vals))));
    },
    create(valsList) {
      return valsList.map((vals) => {
        const planned = planTrackerCreate(vals, { titleFromUrl });
        for (const field of LINK_TRACKER_UNIQUE_FIELDS) {
          if (!(field in planned)) planned[field] = false;
        }
        const record = { id: nextId, vals: planned };
        nextId += 1;
        records.push(record);
        return record;
      });
    },
  };
  return { records, store };
}

describe('search_or_create (link_tracker.py:228-291; test_search_or_create)', () => {
  test('finds, creates, preserves order and supports duplicates', () => {
    const { records, store } = makeStore(() => 'Test_TITLE');

    const values1: TrackerVals = { url: 'https://odoo.com', title: 'Odoo' };
    const [link1] = store.create([values1]);
    expect(searchOrCreateTrackers([values1], store)).toEqual([link1!.id]);
    expect(link1!.vals).toMatchObject({
      url: 'https://odoo.com',
      title: 'Odoo',
      campaign_id: false,
      label: false,
      medium_id: false,
      source_id: false,
    });

    const values2: TrackerVals = { url: 'https://odoo.be', title: 'Odoo' };
    const [link2Id] = searchOrCreateTrackers([values2], store);
    const link2 = records.find((record) => record.id === link2Id)!;
    expect(link2.vals.url).toBe('https://odoo.be');
    expect(link2.id).not.toBe(link1!.id);

    const values3: TrackerVals = { url: 'https://odoo.com', title: 'Odoo New', label: 'New one!' };
    const vals456 = [values2, values3, values1];
    const ids456 = searchOrCreateTrackers(vals456, store);
    const link5 = records.find((record) => record.vals.label === 'New one!')!;
    expect(ids456).toEqual([link2.id, link5.id, link1!.id]);
    expect(link5.vals).toMatchObject({
      campaign_id: false,
      label: 'New one!',
      medium_id: false,
      source_id: false,
      title: 'Odoo New',
      url: 'https://odoo.com',
    });

    // Records are found again, in the same order, whatever the database order.
    expect(searchOrCreateTrackers(vals456, store)).toEqual(ids456);

    // Duplicates are kept in the result.
    expect(searchOrCreateTrackers([values3, values1, values3, values1], store)).toEqual([
      link5.id,
      link1!.id,
      link5.id,
      link1!.id,
    ]);

    // Duplicates of a new record collapse into one creation.
    const values4: TrackerVals = { url: 'https://odoo.com', label: 'A different one' };
    const ids3434 = searchOrCreateTrackers([values3, values4, values3, values4], store);
    const linkNew = records.find((record) => record.vals.label === 'A different one')!;
    expect(ids3434).toEqual([link5.id, linkNew.id, link5.id, linkNew.id]);
    expect(records.filter((record) => record.vals.label === 'A different one')).toHaveLength(1);

    // Only non-existing values: both inputs resolve to the one creation.
    const values5: TrackerVals = { url: 'https://odoo.com', label: 'Yet another label' };
    const ids55 = searchOrCreateTrackers([values5, values5], store);
    expect(ids55[0]).toBe(ids55[1]);
    expect(records.find((record) => record.id === ids55[0])!.vals).toMatchObject({
      campaign_id: false,
      label: 'Yet another label',
      medium_id: false,
      source_id: false,
      title: 'Test_TITLE',
      url: 'https://odoo.com',
    });

    // UTM values, including a reference record, are kept and deduplicated.
    const values6: TrackerVals = {
      url: 'https://odoo.com/shop/18',
      label: 'This time with UTMs',
      campaign_id: 1,
      medium_id: 2,
      source_id: 3,
      utm_reference: { model: 'res.users', id: 1 },
    };
    const ids6 = searchOrCreateTrackers([values6, values6], store);
    expect(ids6[0]).toBe(ids6[1]);
    expect(records.find((record) => record.id === ids6[0])!.vals).toMatchObject(values6);
  });

  test('? and # URLs are collected, deduplicated and raised together', () => {
    try {
      planSearchOrCreate([{ url: '?' }, { url: '?' }, { url: '#' }]);
      throw new Error('should have raised');
    } catch (error) {
      expect(error).toBeInstanceOf(LinkTrackerError);
      const trackerError = error as LinkTrackerError;
      expect(trackerError.code).toBe('loop-url');
      expect(trackerError.messages).toHaveLength(2);
      expect(trackerError.message).toBe(trackerError.messages.join('\n'));
    }
  });

  test('a missing URL raises immediately', () => {
    expect(() => planSearchOrCreate([{}])).toThrow(
      'Creating a Link Tracker without URL is not possible',
    );
  });
});

describe('_format_key and _format_key_domain (link_tracker.py:235-262)', () => {
  test('records, ids, references and falsy labels normalize alike', () => {
    expect(
      trackerKey({ url: 'https://x', campaign_id: 3, utm_reference: 'res.users,1', label: '' }),
    ).toEqual(
      trackerKey({
        url: 'https://x',
        campaign_id: { id: 3 },
        utm_reference: { model: 'res.users', id: 1 },
        label: false,
      }),
    );
  });

  test('the label domain keeps False and the empty string', () => {
    const domain = trackerKeyDomain(trackerKey({ url: 'https://x' }));
    expect(domain).toContainEqual(['label', 'in', [false, '']]);
    expect(domain).toContainEqual(['campaign_id', '=', false]);
    expect(domain).toContainEqual(['url', '=', 'https://x']);
  });

  test('distinct keys are collected in first-seen order', () => {
    const plan = planSearchOrCreate([
      { url: 'https://a' },
      { url: 'https://b' },
      { url: 'https://a' },
    ]);
    expect(plan.keys).toHaveLength(3);
    expect(plan.uniqueKeys).toHaveLength(2);
    expect(plan.domains).toHaveLength(2);
  });
});
