import { describe, expect, test } from 'bun:test';

import { computeFollowerDiff, selectFollowersToUnlink } from '@odoo/addon-mail';
import type { FollowerRow } from '@odoo/addon-mail';

// Odoo 20 source: odoo-old/addons/mail/models/mail_followers.py and
// mail_thread.py. _add_followers: mail_followers.py:464-524,
// message_unsubscribe: mail_thread.py:4935-4951.

describe('computeFollowerDiff (mail_followers.py:464-524)', () => {
  const existing: FollowerRow[] = [
    { followerId: 100n, resModel: 'mail.test', resId: 1n, partnerId: 1n, subtypeIds: [10n] },
  ];

  test('a new partner becomes a new follower with its subtypes', () => {
    // :504-511
    const diff = computeFollowerDiff(
      {
        resModel: 'mail.test',
        resIds: [1n],
        partnerIds: [2n],
        subtypes: new Map([[2n, [10n, 11n]]]),
        checkExisting: true,
      },
      existing,
    );
    expect(diff.newFollowers.get(1n)).toEqual([
      { resModel: 'mail.test', resId: 1n, partnerId: 2n, subtypeIds: [10n, 11n] },
    ]);
    expect(diff.updates.size).toBe(0);
  });

  test('an existing follower is skipped under the skip policy', () => {
    // :485-486 and :506
    const diff = computeFollowerDiff(
      {
        resModel: 'mail.test',
        resIds: [1n],
        partnerIds: [1n],
        subtypes: new Map([[1n, [10n]]]),
        checkExisting: true,
        existingPolicy: 'skip',
      },
      existing,
    );
    expect(diff.newFollowers.size).toBe(0);
    expect(diff.updates.size).toBe(0);
  });

  test('duplicate partner ids create one follower, not two', () => {
    // :505 iterates set(partner_ids); the unique constraint also forbids a double follow.
    const diff = computeFollowerDiff({
      resModel: 'mail.test',
      resIds: [1n],
      partnerIds: [2n, 2n, 2n],
      subtypes: new Map([[2n, []]]),
    });
    expect(diff.newFollowers.get(1n)).toHaveLength(1);
  });

  test('one partner follows every given document', () => {
    const diff = computeFollowerDiff({
      resModel: 'mail.test',
      resIds: [1n, 2n],
      partnerIds: [2n],
      subtypes: new Map([[2n, []]]),
    });
    expect(diff.newFollowers.get(1n)?.map((row) => row.resId)).toEqual([1n]);
    expect(diff.newFollowers.get(2n)?.map((row) => row.resId)).toEqual([2n]);
  });

  test('an empty document list uses the [0] placeholder id', () => {
    // :490: _res_ids = res_ids or [0]
    const diff = computeFollowerDiff({
      resModel: 'mail.test',
      resIds: [],
      partnerIds: [2n],
      subtypes: new Map([[2n, []]]),
    });
    expect(diff.newFollowers.get(0n)?.[0]?.partnerId).toBe(2n);
  });

  test('replace links new subtypes and unlinks old ones on an existing follower', () => {
    // :512-522
    const diff = computeFollowerDiff(
      {
        resModel: 'mail.test',
        resIds: [1n],
        partnerIds: [1n],
        subtypes: new Map([[1n, [11n, 12n]]]),
        checkExisting: true,
        existingPolicy: 'replace',
      },
      existing,
    );
    expect(diff.updates.get(100n)).toEqual({
      followerId: 100n,
      linkSubtypeIds: [11n, 12n],
      unlinkSubtypeIds: [10n],
    });
  });

  test('update links missing subtypes but never unlinks', () => {
    // :519-520: unlink only for replace.
    const diff = computeFollowerDiff(
      {
        resModel: 'mail.test',
        resIds: [1n],
        partnerIds: [1n],
        subtypes: new Map([[1n, [11n]]]),
        checkExisting: true,
        existingPolicy: 'update',
      },
      existing,
    );
    expect(diff.updates.get(100n)).toEqual({
      followerId: 100n,
      linkSubtypeIds: [11n],
      unlinkSubtypeIds: [],
    });
  });

  test('an unchanged subtype set writes nothing', () => {
    const diff = computeFollowerDiff(
      {
        resModel: 'mail.test',
        resIds: [1n],
        partnerIds: [1n],
        subtypes: new Map([[1n, [10n]]]),
        checkExisting: true,
        existingPolicy: 'replace',
      },
      existing,
    );
    expect(diff.updates.size).toBe(0);
  });

  test('force unlinks existing followers first, so the partner is re-created', () => {
    // :500-501
    const diff = computeFollowerDiff(
      {
        resModel: 'mail.test',
        resIds: [1n],
        partnerIds: [1n],
        subtypes: new Map([[1n, [10n]]]),
        checkExisting: true,
        existingPolicy: 'force',
      },
      existing,
    );
    expect(diff.updates.size).toBe(0);
    expect(diff.newFollowers.get(1n)?.[0]?.partnerId).toBe(1n);
  });

  test('without check_existing an existing partner is created again', () => {
    // check_existing defaults to False in _add_followers.
    const diff = computeFollowerDiff(
      {
        resModel: 'mail.test',
        resIds: [1n],
        partnerIds: [1n],
        subtypes: new Map([[1n, [10n]]]),
      },
      existing,
    );
    expect(diff.newFollowers.get(1n)?.[0]?.partnerId).toBe(1n);
  });
});

describe('selectFollowersToUnlink (mail_thread.py:4935-4951)', () => {
  const rows: FollowerRow[] = [
    { followerId: 1n, resModel: 'mail.test', resId: 1n, partnerId: 1n, subtypeIds: [] },
    { followerId: 2n, resModel: 'mail.test', resId: 1n, partnerId: 2n, subtypeIds: [] },
    { followerId: 3n, resModel: 'mail.test', resId: 2n, partnerId: 1n, subtypeIds: [] },
    { followerId: 4n, resModel: 'other.model', resId: 1n, partnerId: 1n, subtypeIds: [] },
  ];

  test('only the records and partners asked for are deleted', () => {
    expect(
      selectFollowersToUnlink(rows, 'mail.test', [1n], [1n]).map((row) => row.followerId),
    ).toEqual([1n]);
  });

  test('several records and partners are combined', () => {
    expect(
      selectFollowersToUnlink(rows, 'mail.test', [1n, 2n], [1n, 2n]).map((row) => row.followerId),
    ).toEqual([1n, 2n, 3n]);
  });

  test('nothing to unsubscribe leaves every row', () => {
    expect(selectFollowersToUnlink(rows, 'mail.test', [1n], [99n])).toEqual([]);
  });
});
