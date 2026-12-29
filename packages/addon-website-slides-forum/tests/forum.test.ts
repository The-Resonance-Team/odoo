import { describe, expect, test } from 'bun:test';

import {
  canAccessForumFromSlideChannels,
  channelGrantsForumAccess,
  computeForumImage,
  computeSlideChannelId,
  forumAccessDomainFragment,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_slides_forum/models/forum_forum.py
// (pinned 67611077d3ee). Odoo tests: test_website_slides_forum.py exercises the
// ORM/access-control integration; these tests assert the extracted pure decisions.

describe('channelGrantsForumAccess (_compute_can_access predicate)', () => {
  test('a published public channel grants access to a public user', () => {
    expect(
      channelGrantsForumAccess(
        { websitePublished: true, visibility: 'public', isMember: false },
        { isPublic: true },
      ),
    ).toBe(true);
  });

  test('an unpublished public channel does not grant the slides override', () => {
    expect(
      channelGrantsForumAccess(
        { websitePublished: false, visibility: 'public', isMember: false },
        { isPublic: true },
      ),
    ).toBe(false);
  });

  test('a published connected channel is denied to a public user but open to logged-in users', () => {
    const channel = { websitePublished: true, visibility: 'connected', isMember: false };
    expect(channelGrantsForumAccess(channel, { isPublic: true })).toBe(false);
    expect(channelGrantsForumAccess(channel, { isPublic: false })).toBe(true);
  });

  test('a published members-only channel grants access only to members', () => {
    expect(
      channelGrantsForumAccess(
        { websitePublished: true, visibility: 'members', isMember: false },
        { isPublic: false },
      ),
    ).toBe(false);
    expect(
      channelGrantsForumAccess(
        { websitePublished: true, visibility: 'members', isMember: true },
        { isPublic: false },
      ),
    ).toBe(true);
  });

  test('an unpublished channel never grants the slides override', () => {
    expect(
      channelGrantsForumAccess(
        { websitePublished: false, visibility: 'connected', isMember: true },
        { isPublic: false },
      ),
    ).toBe(false);
  });
});

describe('canAccessForumFromSlideChannels (_compute_can_access)', () => {
  const publishedPublic = {
    websitePublished: true,
    visibility: 'public' as const,
    isMember: false,
  };
  const publishedConnected = {
    websitePublished: true,
    visibility: 'connected' as const,
    isMember: false,
  };

  test('slides officers always have access', () => {
    expect(canAccessForumFromSlideChannels([], { isSlidesOfficer: true, isPublic: false })).toBe(
      true,
    );
  });

  test('public user gains access through a published public channel (test_public_published_channel_private_forum)', () => {
    expect(
      canAccessForumFromSlideChannels([publishedPublic], {
        isSlidesOfficer: false,
        isPublic: true,
      }),
    ).toBe(true);
  });

  test('no slides override when the public channel is unpublished (test_public_unpublished_channel)', () => {
    expect(
      canAccessForumFromSlideChannels(
        [{ websitePublished: false, visibility: 'public', isMember: false }],
        { isSlidesOfficer: false, isPublic: false },
      ),
    ).toBe(false);
  });

  test('connected published channel grants portal/employee but not public (test_connected_published_channel)', () => {
    const userPublic = { isSlidesOfficer: false, isPublic: true };
    const userPortal = { isSlidesOfficer: false, isPublic: false };
    expect(canAccessForumFromSlideChannels([publishedConnected], userPublic)).toBe(false);
    expect(canAccessForumFromSlideChannels([publishedConnected], userPortal)).toBe(true);
  });

  test('unpublished connected channel defers to super (test_connected_unpublished_channel)', () => {
    expect(
      canAccessForumFromSlideChannels(
        [{ websitePublished: false, visibility: 'connected', isMember: false }],
        { isSlidesOfficer: false, isPublic: true },
      ),
    ).toBe(false);
  });

  test('members-only unpublished channel defers to super (test_members_channel)', () => {
    const channel = { websitePublished: false, visibility: 'members' as const, isMember: false };
    expect(
      canAccessForumFromSlideChannels([channel], { isSlidesOfficer: false, isPublic: false }),
    ).toBe(false);
  });

  test('any qualifying channel grants access', () => {
    expect(
      canAccessForumFromSlideChannels(
        [{ websitePublished: false, visibility: 'public', isMember: false }, publishedPublic],
        { isSlidesOfficer: false, isPublic: true },
      ),
    ).toBe(true);
  });
});

describe('forumAccessDomainFragment (_search_can_access)', () => {
  test('officer gets unrestricted access', () => {
    expect(forumAccessDomainFragment({ isSlidesOfficer: true, isPublic: false })).toEqual({
      kind: 'all',
    });
  });

  test('public user is limited to published public channels', () => {
    expect(forumAccessDomainFragment({ isSlidesOfficer: false, isPublic: true })).toEqual({
      kind: 'public_channel',
      websitePublished: true,
      visibility: 'public',
    });
  });

  test('logged-in user matches published public/connected channels or membership', () => {
    expect(forumAccessDomainFragment({ isSlidesOfficer: false, isPublic: false })).toEqual({
      kind: 'published_channel_member_or_open',
      websitePublished: true,
      visibilityIn: ['public', 'connected'],
      orIsMember: true,
    });
  });
});

describe('computeSlideChannelId (_compute_slide_channel_id)', () => {
  test('uses the first linked channel', () => {
    expect(computeSlideChannelId([10n, 20n])).toBe(10n);
    expect(computeSlideChannelId([7])).toBe(7);
  });

  test('returns null when no channel is linked', () => {
    expect(computeSlideChannelId([])).toBeNull();
  });
});

describe('computeForumImage (_compute_image_1920)', () => {
  test('inherits the channel image when the forum has none', () => {
    expect(computeForumImage({ image: null, channelImage: 'img' })).toBe('img');
    expect(computeForumImage({ image: undefined, channelImage: 'img' })).toBe('img');
    expect(computeForumImage({ image: false, channelImage: 'img' })).toBe('img');
  });

  test('keeps the forum image when already set', () => {
    expect(computeForumImage({ image: 'forum', channelImage: 'channel' })).toBe('forum');
  });

  test('leaves the image empty when neither side has one', () => {
    expect(computeForumImage({ image: null, channelImage: null })).toBeNull();
    expect(computeForumImage({ image: false, channelImage: false })).toBe(false);
  });
});
