import { describe, expect, test } from 'bun:test';

import {
  contentUpdateNotification,
  pendingModeratorPartnerIds,
  recipientGroupsButtonAccess,
  stateUpdateNotification,
} from '../notifications';
import type { RecipientGroupValues } from '../notifications';

// Odoo 20 source: odoo-old/addons/website_forum/models/forum_post.py (pinned
// 67611077d3ee):569-630 and models/mail_thread.py:29-39
// Odoo tests: odoo-old/addons/website_forum/tests/test_forum_notifications.py

describe('contentUpdateNotification (_notify_content_update, :569-583)', () => {
  test('an answer notifies both the answer and question followers', () => {
    // test_forum_notifications.py:74-90 (test_post_edit_answer).
    expect(
      contentUpdateNotification({
        isAnswer: true,
        postFollowerIds: [2, 3],
        parentFollowerIds: [1, 2],
      }),
    ).toEqual({
      body: 'Answer Edited',
      subtypeXmlid: 'website_forum.mt_answer_edit',
      partnerIds: [2, 3, 1],
    });
  });

  test('a question notifies its followers only', () => {
    // test_forum_notifications.py:60-72 (test_post_edit_question).
    expect(
      contentUpdateNotification({
        isAnswer: false,
        postFollowerIds: [1],
        parentFollowerIds: [2],
      }),
    ).toEqual({
      body: 'Question Edited',
      subtypeXmlid: 'website_forum.mt_question_edit',
      partnerIds: [1],
    });
  });
});

const partners = [
  { id: 1, userIds: [10], userKarmas: [1000] },
  { id: 2, userIds: [11], userKarmas: [999] },
  { id: 3, userIds: [], userKarmas: [] },
  { id: 4, userIds: [12], userKarmas: [2000] },
  { id: 5, userIds: [12, 13], userKarmas: [2000, 0] },
];

describe('pendingModeratorPartnerIds (:606-614)', () => {
  test('keeps partners with a moderator user, minus the current user', () => {
    expect(pendingModeratorPartnerIds(partners, 1000, 12)).toEqual([1, 5]);
  });

  test('a partner with several users including the current one is kept', () => {
    // partner.user_ids != env.user compares the record sets, not membership.
    expect(pendingModeratorPartnerIds(partners, 1000, 10)).toEqual([4, 5]);
  });
});

describe('stateUpdateNotification (_notify_state_update, :585-630)', () => {
  const base = {
    postName: 'Question',
    parentName: 'Parent',
    tagPartnerIds: [7],
    postFollowerIds: [8],
    partners,
    karmaModerate: 1000,
    currentUserId: 12,
  };

  test('a new answer notifies tag and question followers', () => {
    // test_forum_notifications.py:46-58 (test_post_create_answer).
    expect(stateUpdateNotification({ ...base, state: 'active', hasParent: true })).toEqual({
      template: 'website_forum.forum_post_template_new_answer',
      subject: 'Parent',
      subtypeXmlid: 'website_forum.mt_answer_new',
      partnerIds: [7, 8],
    });
  });

  test('a new question notifies tag followers', () => {
    // test_forum_notifications.py:32-44 (test_post_create_question).
    expect(stateUpdateNotification({ ...base, state: 'active', hasParent: false })).toEqual({
      template: 'website_forum.forum_post_template_new_question',
      subject: 'Question',
      subtypeXmlid: 'website_forum.mt_question_new',
      partnerIds: [7],
    });
  });

  test('a pending question notifies moderators', () => {
    expect(
      stateUpdateNotification({
        ...base,
        state: 'pending',
        hasParent: false,
        postFollowerIds: [1, 2],
        tagPartnerIds: [4],
      }),
    ).toEqual({
      template: 'website_forum.forum_post_template_validation',
      subject: 'Question',
      subtypeXmlid: 'website_forum.mt_ask_validation',
      partnerIds: [1],
    });
  });

  test('other states and empty audiences notify nobody', () => {
    expect(stateUpdateNotification({ ...base, state: 'close', hasParent: false })).toBeNull();
    expect(
      stateUpdateNotification({
        ...base,
        state: 'active',
        hasParent: false,
        tagPartnerIds: [],
      }),
    ).toBeNull();
  });
});

describe('recipientGroupsButtonAccess (mail_thread.py:29-39)', () => {
  const groups = [
    ['group_customer', 'method', { has_button_access: false, name: 'Customer' }],
    ['group_user', 'method', {}],
  ] as const;

  test('an active forum post gives every group the access button', () => {
    const result = recipientGroupsButtonAccess({
      model: 'forum.post',
      resId: 5,
      state: 'active',
      groups,
    });
    expect(result.map((group) => group[2].has_button_access)).toEqual([true, true]);
    expect(result[0]![2].name).toBe('Customer');
    expect(groups[0]![2].has_button_access).toBe(false);
  });

  test('other states, models or missing ids keep the groups', () => {
    const cases: RecipientGroupValues[] = [
      { model: 'forum.post', resId: 5, state: 'pending', groups },
      { model: 'forum.post', resId: false, state: 'active', groups },
      { model: 'mail.message', resId: 5, state: 'active', groups },
    ];
    for (const values of cases) {
      const result = recipientGroupsButtonAccess(values);
      expect(result.map((group) => group[2].has_button_access ?? false)).toEqual([false, false]);
    }
  });
});
