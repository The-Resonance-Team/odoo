import { describe, expect, test } from 'bun:test';

import {
  FORUM_EXCLUDED_POWERBOX_COMMANDS,
  FORUM_WELCOME_COOKIE_MAX_AGE,
  activityTabFromHref,
  cleanImageClassNames,
  createTagChoices,
  expandAnswerAction,
  flagErrorMessage,
  fontTypeItems,
  formValidity,
  forumRegisterLoginUrl,
  hasFullEdit,
  karmaRequiredMessage,
  parsePostRecordInfo,
  parseSpamIds,
  pluginIdsForMode,
  powerboxItems,
  resizerHeight,
  showCreateTagOption,
  socialSharePlan,
  socialShareStorageValue,
  spamSearchDomain,
  tagsWrapperDefaultValue,
  voteDisplayState,
  voteErrorMessage,
  wysiwygContent,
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

describe('spam modal (website_forum_spam.js)', () => {
  test('the dataset defaults to an empty list', () => {
    // website_forum_spam.test.js: spamIds returns empty array if dataset is empty.
    expect(parseSpamIds(undefined)).toEqual([]);
    expect(parseSpamIds('')).toEqual([]);
    expect(parseSpamIds('[1,2]')).toEqual([1, 2]);
  });

  test('the search domain ORs name and content', () => {
    expect(spamSearchDomain([1, 2], 'hello')).toEqual([
      ['id', 'in', [1, 2]],
      '|',
      ['name', 'ilike', 'hello'],
      ['content', 'ilike', 'hello'],
    ]);
  });
});

describe('editor helpers', () => {
  test('headings are not font choices (website_forum_editor.test.js)', () => {
    const items = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'pre'].map((tagName) => ({ tagName }));
    expect(
      fontTypeItems(items, ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']).map((i) => i.tagName),
    ).toEqual(['p', 'pre']);
  });

  test('the powerbox drops the excluded commands', () => {
    expect(FORUM_EXCLUDED_POWERBOX_COMMANDS).toEqual([
      'setTagHeading1',
      'setTagHeading2',
      'setTagHeading3',
    ]);
    const items = [{ commandId: 'setTagHeading1' }, { commandId: 'bold' }];
    expect(powerboxItems(items, FORUM_EXCLUDED_POWERBOX_COMMANDS)).toEqual([{ commandId: 'bold' }]);
  });

  test('plugin sets: full editor keeps the full-only plugins', () => {
    expect(pluginIdsForMode(['a', 'file', 'link', 'media', 'b'], true)).toEqual({
      fullEdit: ['a', 'link', 'media', 'b'],
      basic: ['a', 'b'],
    });
  });

  test('textarea content is sanitized and never empty', () => {
    expect(
      wysiwygContent({
        contentAttribute: '<p>attr</p>',
        value: 'value',
        sanitize: (html) => html,
      }),
    ).toBe('<p>attr</p>');
    expect(
      wysiwygContent({ contentAttribute: null, value: '<script>x</script>', sanitize: () => '' }),
    ).toBe('<p><br></p>');
    expect(
      wysiwygContent({
        contentAttribute: null,
        value: 'text',
        sanitize: (html) => html.toUpperCase(),
      }),
    ).toBe('TEXT');
  });

  test('image classes are cleaned (OPW 769721)', () => {
    expect(cleanImageClassNames(['a', 'o_we_selected_image', 'float-start', 'b'])).toEqual([
      'a',
      'b',
    ]);
  });
});

describe('tags wrapper (website_forum_tags_wrapper.js)', () => {
  test('the default value is the id list', () => {
    expect(tagsWrapperDefaultValue(undefined)).toEqual([]);
    expect(tagsWrapperDefaultValue('[{"id":3,"name":"a"},{"id":5,"name":"b"}]')).toEqual([3, 5]);
  });

  test('the create option needs karma, two chars, no duplicate', () => {
    const base = {
      karma: 75,
      editKarma: 75,
      searchValue: 'ab',
      choiceLabels: [] as string[],
      selectedValues: [] as string[],
    };
    expect(showCreateTagOption(base)).toBe(true);
    expect(showCreateTagOption({ ...base, karma: 74 })).toBe(false);
    expect(showCreateTagOption({ ...base, searchValue: 'a' })).toBe(false);
    expect(showCreateTagOption({ ...base, searchValue: undefined })).toBe(false);
    expect(showCreateTagOption({ ...base, choiceLabels: ['ab'] })).toBe(false);
    expect(showCreateTagOption({ ...base, selectedValues: ['_ab'] })).toBe(false);
  });

  test('new choices are prefixed with an underscore', () => {
    expect(createTagChoices('a, b')).toEqual([
      { label: 'a', value: '_a' },
      { label: 'b', value: '_b' },
    ]);
  });
});

describe('misc interaction helpers', () => {
  test('the activity tab is the href suffix', () => {
    expect(activityTabFromHref('#o_wprofile_forum_activity_tab_question')).toBe('question');
    expect(activityTabFromHref('#o_wprofile_forum_activity_tab_answer')).toBe('answer');
  });

  test('the welcome cookie lasts a year', () => {
    expect(FORUM_WELCOME_COOKIE_MAX_AGE).toBe(31_536_000);
  });

  test('expanding and discarding an answer', () => {
    expect(expandAnswerAction('expand')).toEqual({
      toggleClasses: ['o_expand', 'min-vh-100', 'w-lg-50'],
      addClasses: [],
      removeClasses: [],
    });
    expect(expandAnswerAction('discard')).toEqual({
      toggleClasses: [],
      addClasses: ['w-lg-50'],
      removeClasses: ['o_expand', 'min-vh-100'],
    });
  });

  test('the resizer never goes below the minimum', () => {
    expect(resizerHeight(200, 100, 150)).toBe(250);
    expect(resizerHeight(200, 100, 0)).toBe(100);
    expect(resizerHeight(200, 100, -200, 50)).toBe(50);
  });

  test('the register button redirects to the current page', () => {
    expect(forumRegisterLoginUrl('https://example.com', 'https://example.com/forum/a?b=1')).toBe(
      'https://example.com/odoo?redirect=https%3A%2F%2Fexample.com%2Fforum%2Fa%3Fb%3D1',
    );
  });
});
