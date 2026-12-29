import { describe, expect, test } from 'bun:test';

import {
  computeLinkTrackerValues,
  computeMassMailingContext,
  computeOptOutEmails,
  computeRecipientBaseUrl,
  computeRecipientsCount,
  computeRemainingRecipients,
  computeSeenEmails,
} from '../index';

describe('_compute_recipients_count (mailing.py:546-560)', () => {
  test('a domain counts its records', () => {
    expect(
      computeRecipientsCount({
        mailingDomain: "[('email', '!=', false)]",
        domainCount: 12,
        contactListContactCounts: [5, 5],
      }),
    ).toBe(12);
  });

  test('without a domain, mailing lists sum their contact counts', () => {
    expect(
      computeRecipientsCount({
        mailingDomain: '',
        domainCount: 0,
        contactListContactCounts: [3, 4],
      }),
    ).toBe(7);
    expect(
      computeRecipientsCount({ mailingDomain: '', domainCount: 0, contactListContactCounts: [] }),
    ).toBe(0);
  });
});

describe('_get_remaining_recipients (mailing.py:1053-1062)', () => {
  test('traced recipients are removed', () => {
    expect(computeRemainingRecipients([1, 2, 3], new Set([2]))).toEqual([1, 3]);
    expect(computeRemainingRecipients([1], new Set())).toEqual([1]);
  });
});

describe('_mailing_get_opt_out_list (mailing_list.py:430-443)', () => {
  test('an opt-in on any list keeps the email', () => {
    expect(
      computeOptOutEmails([
        { emailNormalized: 'a@x.com', optOut: true },
        { emailNormalized: 'a@x.com', optOut: false },
        { emailNormalized: 'b@x.com', optOut: true },
        { emailNormalized: false, optOut: true },
      ]),
    ).toEqual(new Set(['b@x.com']));
  });
});

describe('_get_seen_list set (mailing.py:1001-1018)', () => {
  test('distinct non-null emails', () => {
    expect(computeSeenEmails([null, 'a@x.com', 'a@x.com', 'b@x.com'])).toEqual(
      new Set(['a@x.com', 'b@x.com']),
    );
  });
});

describe('_get_link_tracker_values (mailing.py:986-999)', () => {
  test('UTM values are included only when set', () => {
    expect(
      computeLinkTrackerValues({
        mailingId: 3,
        mailingModel: 'mailing.mailing',
        campaignId: 1,
        sourceId: false,
        mediumId: null,
      }),
    ).toEqual({
      mass_mailing_id: 3,
      utm_reference: 'mailing.mailing,3',
      campaign_id: 1,
    });
  });

  test('the context carries the values for link post-processing (mailing.py:1023-1027)', () => {
    const values = { mass_mailing_id: 3, utm_reference: 'mailing.mailing,3' };
    expect(computeMassMailingContext(values)).toEqual({ post_convert_links: values });
  });
});

describe('_get_recipient_base_url (mailing.py:1064-1072)', () => {
  test('a recipient record base URL wins, otherwise the mailing base URL', () => {
    expect(
      computeRecipientBaseUrl({
        contextRecipientBaseUrl: 'http://shop',
        mailingBaseUrl: 'http://main',
      }),
    ).toBe('http://shop');
    expect(
      computeRecipientBaseUrl({ contextRecipientBaseUrl: null, mailingBaseUrl: 'http://main' }),
    ).toBe('http://main');
  });
});
