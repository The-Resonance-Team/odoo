import { describe, expect, test } from 'bun:test';

import {
  chatRequestChannelName,
  computeSessionCount,
  mergeVisitorPartnerCommands,
  planChatRequest,
  planGuestLivechatLinkOnUpsert,
  visitorDisplayName,
  visitorGuestName,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_livechat/models/website_visitor.py
// action_send_chat_request (:58-124), _compute_session_count (:49-56),
// _merge_visitor (:126-133), _upsert_visitor (:135-150).

describe('visitor naming (:82-83, :105-112)', () => {
  test('display name includes country when known', () => {
    expect(visitorDisplayName({ visitorId: 9, countryName: 'Belgium' })).toBe(
      'Visitor #9 (Belgium)',
    );
  });

  test('display name falls back to id only', () => {
    expect(visitorDisplayName({ visitorId: 9, countryName: null })).toBe('Visitor #9');
  });

  test('guest name uses the visitor id', () => {
    expect(visitorGuestName(9)).toBe('Visitor #9');
  });

  test('channel name joins visitor name and operator livechat username/name', () => {
    expect(
      chatRequestChannelName({
        visitorName: 'Visitor #9 (Belgium)',
        operatorLivechatUsername: 'Agent',
        operatorName: 'Mitchell Admin',
      }),
    ).toBe('Visitor #9 (Belgium), Agent');
    expect(
      chatRequestChannelName({
        visitorName: 'Visitor #9',
        operatorLivechatUsername: null,
        operatorName: 'Mitchell Admin',
      }),
    ).toBe('Visitor #9, Mitchell Admin');
  });
});

describe('planChatRequest (:58-124)', () => {
  const base = {
    unavailableVisitorCount: 0,
    operatorPartnerId: 10,
    operatorLivechatUsername: 'Operator',
    operatorName: 'Operator Name',
    langCode: 'en_US',
  };

  test('refuses when any visitor already has an open livechat', () => {
    expect(
      planChatRequest({
        ...base,
        unavailableVisitorCount: 1,
        visitors: [
          {
            id: 1,
            countryId: 2,
            countryName: 'Belgium',
            partnerId: null,
            timezone: 'Europe/Brussels',
            websiteId: 1,
            websiteName: 'My Website',
            websiteChannelId: 5,
          },
        ],
      }),
    ).toEqual({ ok: false, error: 'unavailable' });
  });

  test('refuses when a website has no livechat channel', () => {
    expect(
      planChatRequest({
        ...base,
        visitors: [
          {
            id: 1,
            countryId: null,
            countryName: null,
            partnerId: null,
            timezone: null,
            websiteId: 1,
            websiteName: 'My Website',
            websiteChannelId: null,
          },
        ],
      }),
    ).toEqual({ ok: false, error: 'missing_channel', websiteName: 'My Website' });
  });

  test('builds a partner-visitor chat request', () => {
    const plan = planChatRequest({
      ...base,
      visitors: [
        {
          id: 7,
          countryId: 20,
          countryName: 'Belgium',
          partnerId: 99,
          timezone: 'Europe/Brussels',
          websiteId: 3,
          websiteName: 'Site',
          websiteChannelId: 55,
        },
      ],
    });
    expect(plan).toEqual({
      ok: true,
      channels: [
        {
          isPendingChatRequest: true,
          livechatChannelId: 55,
          channelMembers: [
            { type: 'partner', partnerId: 10, livechatMemberType: 'agent' },
            { type: 'partner', partnerId: 99, livechatMemberType: 'visitor' },
          ],
          channelType: 'livechat',
          countryId: 20,
          name: 'Visitor #7 (Belgium), Operator',
          livechatVisitorId: 7,
        },
      ],
    });
  });

  test('builds a guest-visitor chat request when no partner exists', () => {
    const plan = planChatRequest({
      ...base,
      operatorLivechatUsername: null,
      operatorName: 'Mitchell Admin',
      visitors: [
        {
          id: 8,
          countryId: null,
          countryName: null,
          partnerId: null,
          timezone: null,
          websiteId: 3,
          websiteName: 'Site',
          websiteChannelId: 55,
        },
      ],
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) throw new Error('expected ok');
    expect(plan.channels[0]?.channelMembers).toEqual([
      { type: 'partner', partnerId: 10, livechatMemberType: 'agent' },
      {
        type: 'guest',
        guest: { countryId: null, lang: 'en_US', name: 'Visitor #8', timezone: null },
        livechatMemberType: 'visitor',
      },
    ]);
    expect(plan.channels[0]?.name).toBe('Visitor #8, Mitchell Admin');
  });
});

describe('session count and merge/upsert helpers', () => {
  test('counts only channels that have messages (:49-56)', () => {
    expect(computeSessionCount([true, false, true, false])).toBe(2);
    expect(computeSessionCount([])).toBe(0);
  });

  test('merge moves partner membership from public to target (:126-133)', () => {
    expect(mergeVisitorPartnerCommands({ publicPartnerId: 3, targetPartnerId: 99 })).toEqual([
      { command: 3, partnerId: 3 },
      { command: 4, partnerId: 99 },
    ]);
  });

  test('upsert links guest livechats only on inserted visitor (:135-150)', () => {
    expect(
      planGuestLivechatLinkOnUpsert({
        upsert: 'inserted',
        hasGuest: true,
        guestLivechatChannelIds: [1n, 2n],
        visitorCountryId: 44,
      }),
    ).toEqual({ channelIdsToLink: [1n, 2n], countryId: 44 });

    expect(
      planGuestLivechatLinkOnUpsert({
        upsert: 'updated',
        hasGuest: true,
        guestLivechatChannelIds: [1n],
        visitorCountryId: 44,
      }),
    ).toBeNull();
    expect(
      planGuestLivechatLinkOnUpsert({
        upsert: 'inserted',
        hasGuest: false,
        guestLivechatChannelIds: [1n],
        visitorCountryId: 44,
      }),
    ).toBeNull();
  });
});
