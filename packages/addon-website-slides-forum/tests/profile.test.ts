import { describe, expect, test } from 'bun:test';

import { prepareUserProfileForumPatch } from '../index';

// Odoo 20 source: odoo-old/addons/website_slides_forum/controllers/main.py

describe('prepareUserProfileForumPatch (_prepare_user_profile_parameters)', () => {
  test('adds the forum id when the channel has a forum', () => {
    expect(prepareUserProfileForumPatch({ hasChannelId: true, forumId: 12n })).toEqual({
      forumId: 12n,
      noForum: false,
    });
  });

  test('marks no_forum when the channel has no forum', () => {
    expect(prepareUserProfileForumPatch({ hasChannelId: true, forumId: null })).toEqual({
      noForum: true,
    });
    expect(prepareUserProfileForumPatch({ hasChannelId: true, forumId: undefined })).toEqual({
      noForum: true,
    });
  });

  test('leaves parameters untouched when there is no channel_id', () => {
    expect(prepareUserProfileForumPatch({ hasChannelId: false, forumId: 12n })).toBeNull();
  });
});
