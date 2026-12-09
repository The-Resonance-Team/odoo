import { describe, expect, test } from 'bun:test';

import {
  computeDefaultFollowerSubtypes,
  computeDefaultSubtypes,
  computeFollowerDisplayName,
  filterActivePartnerIds,
  matchSubscriptionData,
  resolveCustomerIds,
} from '@odoo/addon-mail';
import type { FollowerRow, SubtypeRef } from '@odoo/addon-mail';

// Odoo 20 source: odoo-old/addons/mail/models/mail_followers.py and
// mail_message_subtype.py. _compute_display_name: mail_followers.py:44-49,
// _get_subscription_data: :351-399, _add_default_followers: :439-462,
// default_subtypes: mail_message_subtype.py:88-101,
// message_subscribe partner filter: mail_thread.py:4900-4902.

describe('computeFollowerDisplayName (mail_followers.py:44-49)', () => {
  test('a follower displays its partner display name', () => {
    expect(computeFollowerDisplayName({ partnerDisplayName: 'Azure Interior' })).toBe(
      'Azure Interior',
    );
  });

  test('a missing partner name falls back to the empty Char default', () => {
    expect(computeFollowerDisplayName({ partnerDisplayName: null })).toBe('');
    expect(computeFollowerDisplayName({})).toBe('');
  });
});

describe('filterActivePartnerIds (mail_thread.py:4900-4902)', () => {
  test('inactive and private addresses are dropped', () => {
    expect(
      filterActivePartnerIds(
        [
          { id: 1n, active: true },
          { id: 2n, active: false },
          { id: 3n, active: true },
        ],
        [1n, 2n, 3n],
      ),
    ).toEqual([1n, 3n]);
  });

  test('a NULL active flag does not match active = True', () => {
    expect(filterActivePartnerIds([{ id: 1n, active: null }], [1n])).toEqual([]);
  });

  test('partners outside the requested ids are not added', () => {
    expect(
      filterActivePartnerIds(
        [
          { id: 1n, active: true },
          { id: 9n, active: true },
        ],
        [1n],
      ),
    ).toEqual([1n]);
  });

  test('duplicate partner ids are returned once', () => {
    expect(
      filterActivePartnerIds(
        [
          { id: 1n, active: true },
          { id: 1n, active: true },
        ],
        [1n, 1n],
      ),
    ).toEqual([1n]);
  });
});

describe('computeDefaultSubtypes (mail_message_subtype.py:88-101)', () => {
  const subtypes: SubtypeRef[] = [
    { id: 10n, resModel: null, isDefault: true, internal: false },
    { id: 11n, resModel: null, isDefault: true, internal: true },
    { id: 12n, resModel: 'mail.test', isDefault: true, internal: false },
    { id: 13n, resModel: 'mail.test', isDefault: false, internal: false },
    { id: 14n, resModel: 'other.model', isDefault: true, internal: false },
  ];

  test('generic and model subtypes with default = True are kept', () => {
    const defaults = computeDefaultSubtypes(subtypes, 'mail.test');
    expect(defaults.allIds).toEqual([10n, 11n, 12n]);
  });

  test('internal subtypes are split out as the external ones complement', () => {
    const defaults = computeDefaultSubtypes(subtypes, 'mail.test');
    expect(defaults.internalIds).toEqual([11n]);
    expect(defaults.externalIds).toEqual([10n, 12n]);
  });

  test('a subtype of another model is not a default for this model', () => {
    expect(computeDefaultSubtypes(subtypes, 'mail.test').allIds).not.toContain(14n);
    expect(computeDefaultSubtypes(subtypes, 'other.model').allIds).toEqual([10n, 11n, 14n]);
  });

  test('the given subtype order is preserved', () => {
    expect(computeDefaultSubtypes(subtypes, 'mail.test').externalIds).toEqual([10n, 12n]);
  });
});

describe('resolveCustomerIds (mail_followers.py:457-458)', () => {
  const partners = [
    { id: 1n, partnerShare: true },
    { id: 2n, partnerShare: false },
    { id: 3n, partnerShare: null },
  ];

  test('a known customer list avoids the partner check', () => {
    expect(resolveCustomerIds([1n, 2n], partners, [2n])).toEqual([2n]);
  });

  test('partner_share = True marks a customer; NULL and False do not', () => {
    expect(resolveCustomerIds([1n, 2n, 3n], partners)).toEqual([1n]);
  });

  test('an empty given list is kept, unlike undefined', () => {
    expect(resolveCustomerIds([1n], partners, [])).toEqual([]);
    expect(resolveCustomerIds([1n], partners, null)).toEqual([1n]);
  });
});

describe('computeDefaultFollowerSubtypes (mail_followers.py:460)', () => {
  const defaults = { allIds: [10n, 11n], internalIds: [11n], externalIds: [10n] };

  test('customers follow the external subtypes, others the default ones', () => {
    const subtypes = computeDefaultFollowerSubtypes([1n, 2n], [2n], defaults);
    expect(subtypes.get(1n)).toEqual([10n, 11n]);
    expect(subtypes.get(2n)).toEqual([10n]);
  });

  test('duplicate partner ids collapse to one entry', () => {
    const subtypes = computeDefaultFollowerSubtypes([1n, 1n], [], defaults);
    expect([...subtypes.keys()]).toEqual([1n]);
  });
});

describe('matchSubscriptionData (mail_followers.py:351-399)', () => {
  const rows: FollowerRow[] = [
    { followerId: 100n, resModel: 'mail.test', resId: 1n, partnerId: 1n, subtypeIds: [10n] },
    { followerId: 101n, resModel: 'mail.test', resId: 1n, partnerId: 2n, subtypeIds: [] },
    { followerId: 102n, resModel: 'mail.test', resId: 2n, partnerId: 1n, subtypeIds: [10n, 11n] },
    { followerId: 103n, resModel: 'other.model', resId: 1n, partnerId: 1n, subtypeIds: [] },
  ];

  test('rows of the given documents are returned with their subtype ids', () => {
    expect(
      matchSubscriptionData(rows, [{ resModel: 'mail.test', resIds: [1n, 2n] }]).map(
        (row) => row.followerId,
      ),
    ).toEqual([100n, 101n, 102n]);
  });

  test('a partner filter keeps only those followers', () => {
    expect(
      matchSubscriptionData(rows, [{ resModel: 'mail.test', resIds: [1n, 2n] }], [2n]).map(
        (row) => row.followerId,
      ),
    ).toEqual([101n]);
  });

  test('no partner filter (null) returns every follower of the documents', () => {
    expect(
      matchSubscriptionData(rows, [{ resModel: 'mail.test', resIds: [1n] }], null),
    ).toHaveLength(2);
  });

  test('an empty partner list is the source partner_id IS NULL branch and matches nothing', () => {
    expect(matchSubscriptionData(rows, [{ resModel: 'mail.test', resIds: [1n] }], [])).toEqual([]);
  });

  test('the same res_id in another model is a different document', () => {
    expect(
      matchSubscriptionData(rows, [{ resModel: 'mail.test', resIds: [1n] }]).map(
        (row) => row.followerId,
      ),
    ).not.toContain(103n);
  });
});
