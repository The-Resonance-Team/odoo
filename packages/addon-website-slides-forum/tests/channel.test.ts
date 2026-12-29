import { describe, expect, test } from 'bun:test';

import {
  buildForumRedirectAction,
  FORUM_PRIVACY_ON_CHANNEL_CREATE,
  FORUM_PRIVACY_ON_CHANNEL_UNLINK,
  planChannelForumWrites,
  SLIDE_CHANNEL_FORUM_UNIQ,
  SLIDES_OFFICER_GROUP_XMLID,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_slides_forum/models/slide_channel.py

describe('SLIDE_CHANNEL_FORUM_UNIQ', () => {
  test('declares one course per forum', () => {
    expect(SLIDE_CHANNEL_FORUM_UNIQ).toEqual({
      name: 'slide_channel._forum_uniq',
      message: 'Only one course per forum!',
    });
  });
});

describe('buildForumRedirectAction (action_redirect_to_forum)', () => {
  test('builds the forum post list action for the linked forum', () => {
    expect(buildForumRedirectAction(42n)).toEqual({
      xmlId: 'website_forum.forum_post_action',
      viewMode: 'list',
      context: { create: false },
      domain: [['forum_id', '=', 42n]],
    });
  });
});

describe('planChannelForumWrites (create/write privacy side effects)', () => {
  test('create makes the linked forum public (privacy False)', () => {
    expect(FORUM_PRIVACY_ON_CHANNEL_CREATE).toBe(false);
  });

  test('writing a new forum opens it and locks the previous forum for officers', () => {
    expect(planChannelForumWrites({ oldForumId: 1n, newForumId: 2n, officerGroupId: 99n })).toEqual(
      [
        { forumId: 2n, privacy: false },
        { forumId: 1n, privacy: 'private', authorizedGroupId: 99n },
      ],
    );
  });

  test('writing the same forum only re-applies the public privacy', () => {
    expect(planChannelForumWrites({ oldForumId: 2n, newForumId: 2n, officerGroupId: 99n })).toEqual(
      [{ forumId: 2n, privacy: false }],
    );
  });

  test('linking a forum when there was none only opens the new forum', () => {
    expect(
      planChannelForumWrites({ oldForumId: null, newForumId: 5n, officerGroupId: 99n }),
    ).toEqual([{ forumId: 5n, privacy: false }]);
  });

  test('unlinking a forum locks the old forum and writes nothing for the empty new forum', () => {
    expect(
      planChannelForumWrites({ oldForumId: 5n, newForumId: null, officerGroupId: 99n }),
    ).toEqual([{ forumId: 5n, privacy: 'private', authorizedGroupId: 99n }]);
  });

  test('a write with no forum on either side produces no writes', () => {
    expect(
      planChannelForumWrites({ oldForumId: null, newForumId: null, officerGroupId: 99n }),
    ).toEqual([]);
  });

  test('exposes the detached-forum privacy and officer group xmlid', () => {
    expect(FORUM_PRIVACY_ON_CHANNEL_UNLINK).toBe('private');
    expect(SLIDES_OFFICER_GROUP_XMLID).toBe('website_slides.group_website_slides_officer');
  });
});
