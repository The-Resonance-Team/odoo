import { describe, expect, test } from 'bun:test';

import { decideMessageSubscribe, planMessageSubscribeFollowerInsert } from '@odoo/addon-mail';

// Odoo 20 source: odoo-old/addons/mail/models/mail_thread.py.
// message_subscribe: :4880-4904, _message_subscribe: :4906-4933.

const CURRENT = 7n;

describe('decideMessageSubscribe (mail_thread.py:4880-4904)', () => {
  test('no record set returns True', () => {
    expect(
      decideMessageSubscribe({ hasRecords: false, partnerIds: [1n], currentPartnerId: CURRENT })
        .earlyReturn,
    ).toBe(true);
  });

  test('no partner ids returns True', () => {
    expect(
      decideMessageSubscribe({ hasRecords: true, partnerIds: null, currentPartnerId: CURRENT })
        .earlyReturn,
    ).toBe(true);
    expect(
      decideMessageSubscribe({ hasRecords: true, partnerIds: [], currentPartnerId: CURRENT })
        .earlyReturn,
    ).toBe(true);
  });

  test('a public user adding itself returns False', () => {
    // :4890-4891
    expect(
      decideMessageSubscribe({
        hasRecords: true,
        partnerIds: [CURRENT],
        currentPartnerId: CURRENT,
        isPublicUser: true,
      }).earlyReturn,
    ).toBe(false);
  });

  test('adding itself checks read access, and a denied read returns False', () => {
    // :4892-4896
    const allowed = decideMessageSubscribe({
      hasRecords: true,
      partnerIds: [CURRENT],
      currentPartnerId: CURRENT,
    });
    expect(allowed).toMatchObject({ earlyReturn: null, accessCheck: 'read', customerIds: [] });

    expect(
      decideMessageSubscribe({
        hasRecords: true,
        partnerIds: [CURRENT],
        currentPartnerId: CURRENT,
        readAccessDenied: true,
      }).earlyReturn,
    ).toBe(false);
  });

  test('adding another partner checks write access and keeps customer_ids None', () => {
    // :4897-4898
    const decision = decideMessageSubscribe({
      hasRecords: true,
      partnerIds: [1n],
      currentPartnerId: CURRENT,
    });
    expect(decision).toMatchObject({
      earlyReturn: null,
      accessCheck: 'write',
      customerIds: null,
      filterActivePartners: true,
    });
  });

  test('adding itself together with another partner is not "adding current"', () => {
    // set(partner_ids) == {user.partner_id.id} is false for two partners.
    const decision = decideMessageSubscribe({
      hasRecords: true,
      partnerIds: [CURRENT, 1n],
      currentPartnerId: CURRENT,
    });
    expect(decision).toMatchObject({ accessCheck: 'write', customerIds: null });
    expect(decision.filterActivePartners).toBe(true);
  });

  test('adding itself does not filter its own address, even when inactive', () => {
    // :4900-4902 filters only when not adding_current.
    expect(
      decideMessageSubscribe({
        hasRecords: true,
        partnerIds: [CURRENT],
        currentPartnerId: CURRENT,
      }).filterActivePartners,
    ).toBe(false);
  });
});

describe('planMessageSubscribeFollowerInsert (mail_thread.py:4906-4933)', () => {
  test('an empty record set returns True (null plan)', () => {
    expect(
      planMessageSubscribeFollowerInsert({
        resModel: 'mail.test',
        resIds: [],
        partnerIds: [1n],
      }),
    ).toBeNull();
  });

  test('no explicit subtypes skips existing followers and uses defaults', () => {
    // :4922-4926: subtypes=None, check_existing=True, existing_policy='skip'.
    const plan = planMessageSubscribeFollowerInsert({
      resModel: 'mail.test',
      resIds: [1n],
      partnerIds: [1n],
    });
    expect(plan).toMatchObject({
      useDefaults: true,
      checkExisting: true,
      existingPolicy: 'skip',
    });
  });

  test('an empty explicit subtype list is falsy and means defaults, like the source', () => {
    expect(
      planMessageSubscribeFollowerInsert({
        resModel: 'mail.test',
        resIds: [1n],
        partnerIds: [1n],
        subtypeIds: [],
      })?.useDefaults,
    ).toBe(true);
  });

  test('explicit subtypes are given to every partner and replace existing ones', () => {
    // :4927-4931: subtypes=dict((pid, subtype_ids) for pid in partner_ids).
    const plan = planMessageSubscribeFollowerInsert({
      resModel: 'mail.test',
      resIds: [1n],
      partnerIds: [1n, 2n],
      subtypeIds: [10n, 11n],
    });
    expect(plan).toMatchObject({ useDefaults: false, existingPolicy: 'replace' });
    expect(plan?.subtypes.get(1n)).toEqual([10n, 11n]);
    expect(plan?.subtypes.get(2n)).toEqual([10n, 11n]);
  });

  test('customer ids are passed through to _insert_followers', () => {
    const plan = planMessageSubscribeFollowerInsert({
      resModel: 'mail.test',
      resIds: [1n],
      partnerIds: [1n],
      customerIds: [],
    });
    expect(plan?.customerIds).toEqual([]);
  });

  test('the default path forwards the caller-computed default subtypes', () => {
    const plan = planMessageSubscribeFollowerInsert({
      resModel: 'mail.test',
      resIds: [1n],
      partnerIds: [1n],
      subtypes: new Map([[1n, [10n]]]),
    });
    expect(plan?.subtypes.get(1n)).toEqual([10n]);
  });
});
