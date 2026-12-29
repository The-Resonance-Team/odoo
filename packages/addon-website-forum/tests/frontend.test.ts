import { describe, expect, test } from 'bun:test';

import {
  flagErrorMessage,
  formValidity,
  hasFullEdit,
  karmaRequiredMessage,
  parsePostRecordInfo,
  socialSharePlan,
  socialShareStorageValue,
  voteDisplayState,
  voteErrorMessage,
} from '../frontend';

// Odoo 20 source: odoo-old/addons/website_forum/static/src (pinned
// 67611077d3ee), interactions and components.
// Odoo tests: static/tests/interactions/website_forum_editor.test.js,
// website_forum_share.test.js and website_forum_spam.test.js.

describe('post record info (website_forum.js)', () => {
  test('the id is the last dash segment on post pages', () => {
    expect(parsePostRecordInfo('/forum/name-1/post/something-5')).toEqual({
      resModel: 'forum.post',
      resId: 5,
    });
    expect(parsePostRecordInfo('/forum/name-1/post/something-5/edit')).toEqual({
      resModel: 'forum.post',
      resId: 5,
    });
    expect(parsePostRecordInfo('/forum/name-1/ask')).toEqual({
      resModel: 'forum.post',
      resId: null,
    });
    expect(parsePostRecordInfo('/forum/name-1')).toEqual({
      resModel: 'forum.post',
      resId: null,
    });
  });

  test('the editor karma gate', () => {
    // website_forum_editor.test.js: full edit at karma 1, not at -1.
    expect(hasFullEdit(1, 0)).toBe(true);
    expect(hasFullEdit(-1, 0)).toBe(false);
    expect(hasFullEdit(30, 30)).toBe(true);
    expect(hasFullEdit(29, 30)).toBe(false);
  });
});

describe('vote display (website_forum.js onVotePostClick)', () => {
  test('an upvote marks success and re-enables the downvote', () => {
    expect(voteDisplayState({ userVote: 1, canUpvote: true, canDownvote: true })).toMatchObject({
      upDisabled: true,
      downDisabled: false,
      upClasses: ['text-success'],
      downClasses: [],
      countClasses: ['text-success', 'o_forum_vote_animate'],
      removeDownKarmaRequired: true,
      removeUpKarmaRequired: false,
      addUpKarmaRequired: false,
      addDownKarmaRequired: false,
    });
  });

  test('a downvote marks danger', () => {
    expect(voteDisplayState({ userVote: -1, canUpvote: true, canDownvote: true })).toMatchObject({
      upDisabled: false,
      downDisabled: true,
      upClasses: [],
      downClasses: ['text-danger'],
      countClasses: ['text-danger', 'o_forum_vote_animate'],
      removeUpKarmaRequired: true,
    });
  });

  test('a neutral vote restores the muted count and karma locks', () => {
    expect(voteDisplayState({ userVote: 0, canUpvote: false, canDownvote: true })).toMatchObject({
      upDisabled: false,
      downDisabled: false,
      countClasses: ['text-muted', 'opacity-75', 'o_forum_vote_animate'],
      addUpKarmaRequired: true,
      addDownKarmaRequired: false,
    });
  });

  test('error messages', () => {
    expect(voteErrorMessage('own_post')).toBe('Sorry, you cannot vote for your own posts');
    expect(voteErrorMessage('other')).toBe('other');
    expect(flagErrorMessage('post_already_flagged')).toBe('This post is already flagged');
    expect(flagErrorMessage('post_non_flaggable')).toBe('This post can not be flagged');
    expect(flagErrorMessage('other')).toBe('other');
  });
});

describe('karma required message (website_forum.js onKarmaRequiredClick)', () => {
  test('no karma shows nothing, a forum adds the guidelines link', () => {
    expect(karmaRequiredMessage(0, 3)).toBeNull();
    expect(karmaRequiredMessage(10, false)).toBe('10 karma is required to perform this action.');
    const withForum = karmaRequiredMessage(10, 3)!;
    expect(withForum).toContain('10 karma is required to perform this action.');
    expect(withForum).toContain('href="/forum/3/faq"');
    expect(withForum).toContain('Read the guidelines to know how to gain karma.');
  });
});

describe('form validity (website_forum.js onFormSubmit)', () => {
  test('a required title and content', () => {
    expect(
      formValidity({
        titleRequired: true,
        titleValue: '',
        contentRequired: true,
        contentText: 'text',
        contentHasImage: false,
      }),
    ).toEqual({ valid: true, titleInvalid: true, contentInvalid: false });
  });

  test('the content check assigns last and overrides a failed title check', () => {
    // Odoo's order: validForm = hasContent after the title assignment.
    expect(
      formValidity({
        titleRequired: true,
        titleValue: '',
        contentRequired: true,
        contentText: '',
        contentHasImage: false,
      }),
    ).toEqual({ valid: false, titleInvalid: true, contentInvalid: true });
  });

  test('an image counts as content and no required field is valid', () => {
    expect(
      formValidity({
        titleRequired: false,
        titleValue: '',
        contentRequired: true,
        contentText: '  ',
        contentHasImage: true,
      }),
    ).toEqual({ valid: true, titleInvalid: false, contentInvalid: false });
    expect(
      formValidity({
        titleRequired: false,
        titleValue: '',
        contentRequired: false,
        contentText: '',
        contentHasImage: false,
      }),
    ).toEqual({ valid: true, titleInvalid: false, contentInvalid: false });
  });
});

describe('social share (website_forum_share.js)', () => {
  test('the stored value is the target type json', () => {
    expect(socialShareStorageValue('answer')).toBe('{"targetType":"answer"}');
  });

  test('the message template depends on the target type and pending hides the icons', () => {
    // website_forum_share.test.js: answer/question/default messages.
    expect(socialSharePlan({ targetType: 'answer' }, 'active')).toEqual({
      targetType: 'answer',
      messageTemplate: 'website_forum.social_message_answer',
      showShareIcons: true,
    });
    expect(socialSharePlan({ targetType: 'question' }, 'active')?.messageTemplate).toBe(
      'website_forum.social_message_question',
    );
    expect(socialSharePlan({ targetType: 'default' }, 'active')?.messageTemplate).toBe(
      'website_forum.social_message_default',
    );
    expect(socialSharePlan({ targetType: 'answer' }, 'pending')?.showShareIcons).toBe(false);
    expect(socialSharePlan({}, 'active')).toBeNull();
    expect(socialSharePlan({ targetType: 'other' }, 'active')?.messageTemplate).toBeNull();
  });
});
