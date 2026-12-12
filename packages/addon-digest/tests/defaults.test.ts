import { describe, expect, test } from 'bun:test';

import {
  buildTipSearchDomain,
  DIGEST_CONFIG_PARAMETERS,
  DIGEST_TIP_DEFAULTS,
  DIGEST_TIP_ORDER,
  planDefaultDigestSubscription,
} from '../index';

// Odoo 20 source: odoo-old/addons/digest/models/digest_tip.py,
// res_config_settings.py and res_users.py (pinned 67611077d3ee). Odoo test
// cases: odoo-old/addons/digest/tests/test_digest.py.

describe('digest.tip fields (digest_tip.py:6-22)', () => {
  test('the order is the sequence', () => {
    expect(DIGEST_TIP_ORDER).toBe('sequence');
  });

  test('the defaults are sequence 1 and the internal user group', () => {
    expect(DIGEST_TIP_DEFAULTS).toEqual({ sequence: 1, groupXmlId: 'base.group_user' });
  });
});

describe('buildTipSearchDomain (_compute_tips domain, digest.py:366-372)', () => {
  // Odoo test: test_digest_tip_description creates a tip without a group (the
  // default base.group_user) and expects it rendered in the employee mail.
  test('unreceived tips of the user groups or without group', () => {
    expect(buildTipSearchDomain(7n, [1n, 2n])).toEqual([
      '&',
      ['user_ids', '!=', 7n],
      '|',
      ['group_id', 'in', [1n, 2n]],
      ['group_id', '=', false],
    ]);
  });

  test('a user without groups still matches group-less tips', () => {
    expect(buildTipSearchDomain(7n, [])).toEqual([
      '&',
      ['user_ids', '!=', 7n],
      '|',
      ['group_id', 'in', []],
      ['group_id', '=', false],
    ]);
  });
});

describe('res.config.settings digest fields (res_config_settings.py:6-10)', () => {
  test('the two config parameters', () => {
    expect(DIGEST_CONFIG_PARAMETERS).toEqual({
      emails: 'digest.default_digest_emails',
      digest: 'digest.default_digest_id',
    });
  });
});

describe('planDefaultDigestSubscription (res_users.py:8-19)', () => {
  // No Odoo test covers the create hook.
  const users = [
    { id: 1n, share: false },
    { id: 2n, share: true },
  ];

  test('subscribes the non-shared users when enabled with an existing digest', () => {
    expect(
      planDefaultDigestSubscription({
        digestEmails: true,
        digestId: 5n,
        digestExists: true,
        users,
      }),
    ).toEqual([1n]);
  });

  test('nothing when emails are disabled or no digest is configured', () => {
    const base = { digestExists: true, users };
    expect(planDefaultDigestSubscription({ ...base, digestEmails: false, digestId: 5n })).toEqual(
      [],
    );
    expect(planDefaultDigestSubscription({ ...base, digestEmails: true, digestId: null })).toEqual(
      [],
    );
    // get_int returns 0 when the parameter is unset; Python treats it as false.
    expect(planDefaultDigestSubscription({ ...base, digestEmails: true, digestId: 0n })).toEqual(
      [],
    );
  });

  test('nothing when the configured digest no longer exists', () => {
    expect(
      planDefaultDigestSubscription({
        digestEmails: true,
        digestId: 5n,
        digestExists: false,
        users,
      }),
    ).toEqual([]);
  });

  test('nothing without a non-shared user', () => {
    expect(
      planDefaultDigestSubscription({
        digestEmails: true,
        digestId: 5n,
        digestExists: true,
        users: [{ id: 2n, share: true }],
      }),
    ).toEqual([]);
    expect(
      planDefaultDigestSubscription({
        digestEmails: true,
        digestId: 5n,
        digestExists: true,
        users: [],
      }),
    ).toEqual([]);
  });
});
