import { describe, expect, test } from 'bun:test';

import {
  FORUM_EXCLUDED_POWERBOX_COMMANDS,
  FORUM_WELCOME_COOKIE_MAX_AGE,
  activityTabFromHref,
  cleanImageClassNames,
  createTagChoices,
  expandAnswerAction,
  fontTypeItems,
  forumRegisterLoginUrl,
  parseSpamIds,
  pluginIdsForMode,
  powerboxItems,
  resizerHeight,
  showCreateTagOption,
  spamSearchDomain,
  tagsWrapperDefaultValue,
  wysiwygContent,
} from '../frontend';

// Odoo 20 source: odoo-old/addons/website_forum/static/src (pinned
// 67611077d3ee), interactions and components.
// Odoo tests: static/tests/interactions/website_forum_editor.test.js,
// website_forum_share.test.js and website_forum_spam.test.js.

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
