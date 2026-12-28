import { describe, expect, test } from 'bun:test';

import {
  DISCUSS_COUNTER_MODEL,
  DISCUSS_COUNTER_PERMISSION,
  DISCUSS_PORTAL_ENTRY,
  DISCUSS_PORTAL_ENTRY_XMLID,
  DISCUSS_PORTAL_PATH,
  applyDiscussPortalEntryVisibility,
  discussChannelPath,
  discussCounterSpec,
  discussPortalChannelPath,
  discussPortalHistoryPath,
  discussPortalStoreValues,
  isDiscussPortalCounter,
  isDiscussPortalEntryVisible,
  resolvePortalDiscussInviteUrls,
  shouldShowCounterAsBadge,
} from '../index';

describe('portal_discuss entry data', () => {
  test('matches portal_entry_discuss xml record', () => {
    expect(DISCUSS_PORTAL_ENTRY_XMLID).toBe('portal_discuss.portal_entry_discuss');
    expect(DISCUSS_PORTAL_ENTRY).toEqual({
      xmlId: 'portal_discuss.portal_entry_discuss',
      name: 'Discuss',
      description: 'Access your conversations',
      url: '/my/conversations',
      imagePath: 'portal_discuss/static/src/img/portal-discuss.png',
      placeholderCount: 'discuss_count',
      isConfigCard: true,
    });
    expect(DISCUSS_PORTAL_PATH).toBe('/my/conversations');
  });
});

describe('discuss counter spec', () => {
  test('builds the unread-member domain for the current partner', () => {
    expect(DISCUSS_COUNTER_MODEL).toBe('discuss.channel.member');
    expect(DISCUSS_COUNTER_PERMISSION).toBe('read');
    expect(discussCounterSpec(42)).toEqual({
      model: 'discuss.channel.member',
      domain: [
        ['partner_id', '=', 42],
        ['is_unread', '=', true],
      ],
      permission: 'read',
    });
  });

  test('keeps partner id as the only varying leaf', () => {
    expect(discussCounterSpec(7).domain[0]).toEqual(['partner_id', '=', 7]);
    expect(discussCounterSpec(99).domain[0]).toEqual(['partner_id', '=', 99]);
  });
});

describe('counter badge', () => {
  test('marks only discuss_count as a badge counter', () => {
    expect(isDiscussPortalCounter('discuss_count')).toBe(true);
    expect(isDiscussPortalCounter('quotation_count')).toBe(false);
    expect(isDiscussPortalCounter('')).toBe(false);
    expect(shouldShowCounterAsBadge('discuss_count')).toBe(true);
    expect(shouldShowCounterAsBadge('invoice_count')).toBe(false);
  });
});

describe('portal entry visibility', () => {
  test('is visible only when the partner has at least one channel member', () => {
    expect(isDiscussPortalEntryVisible(0)).toBe(false);
    expect(isDiscussPortalEntryVisible(1)).toBe(true);
    expect(isDiscussPortalEntryVisible(5)).toBe(true);
  });

  test('adds the discuss entry when visible and present in candidates', () => {
    const result = applyDiscussPortalEntryVisibility({
      visibleEntryIds: ['a', 'b'],
      discussEntryId: 'discuss',
      discussEntryInSelf: true,
      discussEntryExists: true,
      hasChannelMember: true,
    });
    expect(result).toEqual(['a', 'b', 'discuss']);
  });

  test('removes the discuss entry when not visible', () => {
    const result = applyDiscussPortalEntryVisibility({
      visibleEntryIds: ['a', 'discuss', 'b'],
      discussEntryId: 'discuss',
      discussEntryInSelf: true,
      discussEntryExists: true,
      hasChannelMember: false,
    });
    expect(result).toEqual(['a', 'b']);
  });

  test('does not duplicate an already-visible discuss entry', () => {
    const result = applyDiscussPortalEntryVisibility({
      visibleEntryIds: ['discuss', 'a'],
      discussEntryId: 'discuss',
      discussEntryInSelf: true,
      discussEntryExists: true,
      hasChannelMember: true,
    });
    expect(result).toEqual(['discuss', 'a']);
  });

  test('leaves entries unchanged when discuss entry is not in the candidate set', () => {
    const visible = ['a', 'b'];
    const result = applyDiscussPortalEntryVisibility({
      visibleEntryIds: visible,
      discussEntryId: 'discuss',
      discussEntryInSelf: false,
      discussEntryExists: true,
      hasChannelMember: true,
    });
    expect(result).toEqual(['a', 'b']);
    expect(result).not.toBe(visible);
  });

  test('leaves entries unchanged when discuss entry xml ref is missing', () => {
    const result = applyDiscussPortalEntryVisibility({
      visibleEntryIds: ['a', 'discuss'],
      discussEntryId: 'discuss',
      discussEntryInSelf: true,
      discussEntryExists: false,
      hasChannelMember: false,
    });
    expect(result).toEqual(['a', 'discuss']);
  });
});

describe('invite URL resolution', () => {
  test('replaces portal-user invite URLs with the portal conversation route', () => {
    const result = resolvePortalDiscussInviteUrls({
      baseUrlsByEmail: {
        'portal@example.com': '/chat/abc',
        'internal@example.com': '/web#action=mail.action_discuss',
      },
      portalUserEmails: ['portal@example.com'],
      channelId: 17,
    });
    expect(result).toEqual({
      'portal@example.com': '/my/conversations/17',
      'internal@example.com': '/web#action=mail.action_discuss',
    });
  });

  test('ignores portal emails not present in the base map', () => {
    const result = resolvePortalDiscussInviteUrls({
      baseUrlsByEmail: { 'internal@example.com': '/web#x' },
      portalUserEmails: ['missing@example.com'],
      channelId: 9,
    });
    expect(result).toEqual({ 'internal@example.com': '/web#x' });
  });

  test('keeps base map when there are no portal users', () => {
    const base = { 'a@example.com': '/chat/a' };
    const result = resolvePortalDiscussInviteUrls({
      baseUrlsByEmail: base,
      portalUserEmails: [],
      channelId: 3,
    });
    expect(result).toEqual(base);
    expect(result).not.toBe(base);
  });

  test('overrides every matching portal email for the same channel', () => {
    const result = resolvePortalDiscussInviteUrls({
      baseUrlsByEmail: {
        'p1@example.com': '/chat/1',
        'p2@example.com': '/chat/2',
        'staff@example.com': '/web',
      },
      portalUserEmails: ['p1@example.com', 'p2@example.com'],
      channelId: 55,
    });
    expect(result['p1@example.com']).toBe('/my/conversations/55');
    expect(result['p2@example.com']).toBe('/my/conversations/55');
    expect(result['staff@example.com']).toBe('/web');
  });
});

describe('portal routes and history patch', () => {
  test('builds portal conversation routes', () => {
    expect(discussPortalChannelPath(7)).toBe('/my/conversations/7');
    expect(discussChannelPath(7)).toBe('/discuss/channel/7');
  });

  test('rewrites history for /my/conversations/* paths', () => {
    expect(
      discussPortalHistoryPath({
        pathname: '/my/conversations/7',
        threadId: 99,
        search: '?foo=1',
      }),
    ).toBe('/discuss/channel/99?foo=1');
  });

  test('keeps search empty by default', () => {
    expect(
      discussPortalHistoryPath({
        pathname: '/my/conversations/7',
        threadId: 99,
      }),
    ).toBe('/discuss/channel/99');
  });

  test('does not rewrite non-portal conversation paths', () => {
    expect(
      discussPortalHistoryPath({ pathname: '/my/conversations', threadId: 1 }),
    ).toBeNull();
    expect(
      discussPortalHistoryPath({ pathname: '/discuss/channel/1', threadId: 1 }),
    ).toBeNull();
    expect(
      discussPortalHistoryPath({ pathname: '/my/orders/1', threadId: 1 }),
    ).toBeNull();
  });
});

describe('portal store values', () => {
  test('marks the public page store as inPublicPage', () => {
    expect(discussPortalStoreValues('Acme')).toEqual({
      companyName: 'Acme',
      inPublicPage: true,
    });
  });
});
