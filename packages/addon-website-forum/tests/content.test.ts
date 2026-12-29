import { describe, expect, test } from 'bun:test';

import {
  addNofollowToLinks,
  canBypassMediaDialogRights,
  hasForbiddenEditorMarkup,
  isHtmlEmpty,
  isSingleEmail,
  postCreateContentError,
  updateContent,
} from '../content';

// Odoo 20 source: odoo-old/addons/website_forum/models/forum_post.py (pinned
// 67611077d3ee):504-522 and controllers/website_forum.py:412-435
// Odoo tests: odoo-old/addons/website_forum/tests/test_forum_post.py:181-193
// (test_forum_post_link) and test_forum_karma_access.py:171-226
// (test_ask_question, dofollow threshold).

describe('updateContent (_update_content, :504-522)', () => {
  test('links get rel=nofollow below the dofollow karma', () => {
    // test_forum_post.py:181-193: karma 50 < default karma_dofollow 500.
    const content =
      'This is a test link: <a href="https://www.example.com/route?param1=a&param2=b" rel="ugc">test</a> Let make sure it works.';
    expect(
      updateContent({
        content,
        karma: 50,
        karmaDofollow: 500,
        karmaEditor: 30,
      }),
    ).toEqual({
      content:
        'This is a test link: <a rel="nofollow" href="https://www.example.com/route?param1=a&param2=b">test</a> Let make sure it works.',
      error: null,
    });
  });

  test('enough karma keeps the links untouched', () => {
    const content = '<a href="https://example.com">x</a>';
    expect(updateContent({ content, karma: 500, karmaDofollow: 500, karmaEditor: 30 })).toEqual({
      content,
      error: null,
    });
  });

  test('images, links and background urls need the editor karma', () => {
    expect(
      updateContent({ content: '<img src="x">', karma: 10, karmaDofollow: 0, karmaEditor: 30 }),
    ).toEqual({ content: '<img src="x">', error: '30 karma required to post an image or link.' });
    expect(
      updateContent({ content: '<img src="x">', karma: 30, karmaDofollow: 0, karmaEditor: 30 }),
    ).toEqual({ content: '<img src="x">', error: null });
    expect(
      updateContent({
        content: '<span style="background-image: url(x)"></span>',
        karma: 10,
        karmaDofollow: 0,
        karmaEditor: 30,
      }).error,
    ).toBe('30 karma required to post an image or link.');
    expect(
      updateContent({ content: 'plain text', karma: 0, karmaDofollow: 0, karmaEditor: 30 }).error,
    ).toBeNull();
  });
});

describe('addNofollowToLinks', () => {
  test('rewrites each anchor and drops its other attributes', () => {
    expect(addNofollowToLinks('<a class="x" href="https://a">A</a>')).toBe(
      '<a rel="nofollow" href="https://a">A</a>',
    );
    expect(addNofollowToLinks('<a href="https://a">A</a> and <a href="https://b">B</a>')).toBe(
      '<a rel="nofollow" href="https://a">A</a> and <a rel="nofollow" href="https://b">B</a>',
    );
    expect(addNofollowToLinks('no link')).toBe('no link');
  });
});

describe('hasForbiddenEditorMarkup', () => {
  test('detects images, links and background urls', () => {
    expect(hasForbiddenEditorMarkup('<img src="x">')).toBe(true);
    expect(hasForbiddenEditorMarkup('<a href="x">x</a>')).toBe(true);
    expect(hasForbiddenEditorMarkup('<span style="background: url(x)"></span>')).toBe(true);
    expect(hasForbiddenEditorMarkup('<span style="background-color: red"></span>')).toBe(false);
    expect(hasForbiddenEditorMarkup('plain')).toBe(false);
  });
});

describe('canBypassMediaDialogRights (ir_attachment.py:9-17)', () => {
  test('only a forum post with full editor rights bypasses the ACL', () => {
    expect(
      canBypassMediaDialogRights({ resModel: 'forum.post', resId: 5, canUseFullEditor: true }),
    ).toBe(true);
    expect(
      canBypassMediaDialogRights({ resModel: 'forum.post', resId: 5, canUseFullEditor: false }),
    ).toBe(false);
    expect(
      canBypassMediaDialogRights({ resModel: 'forum.post', resId: false, canUseFullEditor: true }),
    ).toBe(false);
    expect(
      canBypassMediaDialogRights({ resModel: 'forum.tag', resId: 5, canUseFullEditor: true }),
    ).toBe(false);
  });
});

describe('isHtmlEmpty (core mail.py:532-547)', () => {
  test('formatting-only content is empty, text and icons are not', () => {
    expect(isHtmlEmpty(null)).toBe(true);
    expect(isHtmlEmpty('')).toBe(true);
    expect(isHtmlEmpty('<p><br></p>')).toBe(true);
    expect(isHtmlEmpty('<div><span> </span></div>')).toBe(true);
    expect(isHtmlEmpty('<p>hello</p>')).toBe(false);
    expect(isHtmlEmpty('<span class="oi oi-x"></span>')).toBe(false);
    expect(isHtmlEmpty('<i class="fa fa-star"></i>')).toBe(false);
  });
});

describe('postCreateContentError (controller :423-435)', () => {
  test('an empty body names the missing content', () => {
    expect(postCreateContentError('<p><br></p>', true)).toBe('Reply should not be empty.');
    expect(postCreateContentError('', false)).toBe('Question should not be empty.');
    expect(postCreateContentError('<p>content</p>', false)).toBeNull();
  });
});

describe('isSingleEmail (core single_email_re)', () => {
  test('accepts a simple address only', () => {
    expect(isSingleEmail('a.b+c@example.co.uk')).toBe(true);
    expect(isSingleEmail('not-an-email')).toBe(false);
    expect(isSingleEmail('a@b')).toBe(false);
    expect(isSingleEmail(false)).toBe(false);
  });
});
