import { describe, expect, test } from 'bun:test';

import {
  PENDING_CHAT_REQUEST_DOMAIN,
  canLinkVisitorToPendingChat,
  channelCreatedNotificationMessage,
  computeFrontendTranslationModules,
  computeLivechatChannelInfo,
  pendingChatDomain,
  planGuestMemberSwap,
  planWebsiteChannelRules,
  websiteLivechatGuestName,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_livechat/models/ir_http.py,
// models/website.py, models/im_livechat_channel.py, controllers/main.py,
// controllers/webclient.py.

describe('website/ir_http/controller helpers', () => {
  test('adds im_livechat to frontend translation modules (:11-13)', () => {
    expect(computeFrontendTranslationModules(['web', 'website'])).toEqual([
      'web',
      'website',
      'im_livechat',
    ]);
  });

  test('returns channel info only when a website livechat channel exists (:19-25)', () => {
    expect(computeLivechatChannelInfo({ hasChannel: false, channelInfo: { id: 1 } })).toEqual({});
    expect(computeLivechatChannelInfo({ hasChannel: true, channelInfo: { id: 1 } })).toEqual({
      id: 1,
    });
  });

  test('guest name uses the visitor id (:10-13)', () => {
    expect(websiteLivechatGuestName(15)).toBe('Visitor #15');
    expect(websiteLivechatGuestName(null)).toBeNull();
  });
});

describe('im_livechat.channel website creation (:44-71)', () => {
  test('creates display_button rules for each channel when bot exists', () => {
    expect(planWebsiteChannelRules({ channelIds: [1, 2], botScriptId: 99 })).toEqual([
      {
        channelId: 1,
        action: 'display_button',
        chatbotScriptId: 99,
        chatbotEnabledCondition: 'always',
      },
      {
        channelId: 2,
        action: 'display_button',
        chatbotScriptId: 99,
        chatbotEnabledCondition: 'always',
      },
    ]);
  });

  test('creates no rules when the welcome bot is missing', () => {
    expect(planWebsiteChannelRules({ channelIds: [1], botScriptId: null })).toEqual([]);
  });

  test('notification message includes channel name', () => {
    expect(channelCreatedNotificationMessage('Support')).toBe('Channel created: Support');
  });

  test('pending chat close domain targets open pending chats for the visitor', () => {
    expect(pendingChatDomain({ visitorId: 7 })).toEqual([
      ['is_pending_chat_request', '=', true],
      ['livechat_visitor_id', '=', 7],
      ['livechat_end_dt', '=', false],
    ]);
  });
});

describe('webclient pending chat linking (:24-70)', () => {
  test('links only when there is a visitor, a pending chat, and no partner', () => {
    expect(
      canLinkVisitorToPendingChat({
        hasVisitor: true,
        hasPendingChatRequest: true,
        visitorPartnerId: null,
      }),
    ).toBe(true);
    expect(
      canLinkVisitorToPendingChat({
        hasVisitor: true,
        hasPendingChatRequest: true,
        visitorPartnerId: 1,
      }),
    ).toBe(false);
    expect(
      canLinkVisitorToPendingChat({
        hasVisitor: false,
        hasPendingChatRequest: true,
        visitorPartnerId: null,
      }),
    ).toBe(false);
    expect(
      canLinkVisitorToPendingChat({
        hasVisitor: true,
        hasPendingChatRequest: false,
        visitorPartnerId: null,
      }),
    ).toBe(false);
  });

  test('swaps guest member when context guest differs from channel guest', () => {
    expect(
      planGuestMemberSwap({ currentGuestId: 2, channelGuestMemberId: 10, channelGuestId: 1 }),
    ).toEqual({ action: 'replace_guest_member', unlinkMemberId: 10, createGuestId: 2 });
  });

  test('sets auth cookie when there is no current guest but channel has a guest', () => {
    expect(
      planGuestMemberSwap({ currentGuestId: null, channelGuestMemberId: 10, channelGuestId: 1 }),
    ).toEqual({
      action: 'set_auth_cookie',
      guestId: 1,
    });
  });

  test('no-op when guests match or no guest member exists', () => {
    expect(
      planGuestMemberSwap({ currentGuestId: 1, channelGuestMemberId: 10, channelGuestId: 1 }),
    ).toEqual({
      action: 'none',
    });
    expect(
      planGuestMemberSwap({ currentGuestId: 1, channelGuestMemberId: null, channelGuestId: null }),
    ).toEqual({
      action: 'none',
    });
  });

  test('exports the pending-chat lookup shape constants', () => {
    expect(PENDING_CHAT_REQUEST_DOMAIN).toEqual({
      channelType: 'livechat',
      livechatEndDt: false,
      hasMessage: true,
      isPendingChatRequest: true,
    });
  });
});
