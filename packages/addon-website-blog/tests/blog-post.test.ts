import { describe, expect, test } from 'bun:test';

import {
  applyPublishedRecipientGroups,
  computeAuthorAvatarUrl,
  computeBlogPostUrl,
  computeBlogPostWriteValues,
  computeCommentCounts,
  computeTeaser,
  CUSTOMER_PORTAL_MESSAGE_TYPES,
  defaultBlogPostContent,
  enrichBlogSearchResults,
  overrideMailOperation,
  planAccessAction,
  planTeaserWrite,
  shouldNotifyPublishedPost,
  shouldNotifyThreadByInbox,
} from '../index';

describe('blog.post', () => {
  test('computeBlogPostUrl joins both slugs', () => {
    expect(computeBlogPostUrl('news', 'hello')).toBe('/blog/news/hello');
  });

  test('defaultBlogPostContent escapes the placeholder', () => {
    const content = defaultBlogPostContent();
    expect(content).toContain('data-snippet="s_text_block"');
    expect(content).toContain('<p>Start writing here...</p>');
    expect(defaultBlogPostContent('<b>')).toContain('<p>&lt;b&gt;</p>');
  });

  test('computeTeaser prefers the manual teaser and truncates content', () => {
    // test_website_blog_teaser_content asserts "Test Content..." for
    // "<h2>Test Content</h2>" (its text_from_html result).
    expect(computeTeaser({ teaserManual: null, contentText: 'Test Content' })).toBe(
      'Test Content...',
    );
    expect(computeTeaser({ teaserManual: 'Manual', contentText: 'Test Content' })).toBe('Manual');
    expect(computeTeaser({ teaserManual: null, contentText: '' })).toBe('...');
    expect(computeTeaser({ teaserManual: null, contentText: 'x'.repeat(250) })).toBe(
      'x'.repeat(200) + '...',
    );
  });

  test('planTeaserWrite fills the source translation first', () => {
    // _set_teaser (website_blog.py:239-249).
    expect(planTeaserWrite({ teaser: 'Manual', sourceTeaserManual: null })).toEqual({
      emptySourceTranslation: true,
      teaserManual: 'Manual',
    });
    expect(planTeaserWrite({ teaser: 'Manual', sourceTeaserManual: 'Kept' })).toEqual({
      emptySourceTranslation: false,
      teaserManual: 'Manual',
    });
  });

  test('computeCommentCounts defaults missing posts to zero', () => {
    expect([...computeCommentCounts(new Map([[1, 3]]), [1, 2])]).toEqual([
      [1, 3],
      [2, 0],
    ]);
    expect([...computeCommentCounts({ 5: 2 }, [5])]).toEqual([[5, 2]]);
  });

  test('shouldNotifyPublishedPost is the first-publication decision', () => {
    const live = { forcePublish: false, websitePublished: true, active: true, publishedDate: null };
    expect(shouldNotifyPublishedPost(live)).toBe(true);
    expect(
      shouldNotifyPublishedPost({ ...live, forcePublish: true, websitePublished: false }),
    ).toBe(true);
    expect(shouldNotifyPublishedPost({ ...live, websitePublished: false })).toBe(false);
    expect(shouldNotifyPublishedPost({ ...live, active: false })).toBe(false);
    expect(shouldNotifyPublishedPost({ ...live, publishedDate: new Date(0) })).toBe(false);
  });

  test('computeBlogPostWriteValues unpublishes an archived post', () => {
    // write (website_blog.py:268-272): only a strict False active triggers it.
    expect(computeBlogPostWriteValues({ active: false, name: 'x' })).toEqual({
      active: false,
      name: 'x',
      is_published: false,
    });
    expect(computeBlogPostWriteValues({ active: true, name: 'x' })).toEqual({
      active: true,
      name: 'x',
    });
    expect(computeBlogPostWriteValues({ name: 'x' })).toEqual({ name: 'x' });
    expect(computeBlogPostWriteValues({ active: false, is_published: true })).toEqual({
      active: false,
      is_published: false,
    });
  });

  test('planAccessAction sends non-share users to the website', () => {
    // _get_access_action (website_blog.py:274-287).
    const fallback = { type: 'ir.actions.act_window', res_model: 'blog.post' };
    const base = {
      userShare: true,
      websitePublished: false,
      websiteUrl: '/blog/news/hello',
      resId: 9,
      fallbackAction: fallback,
    };
    expect(planAccessAction(base)).toEqual(fallback);
    expect(planAccessAction({ ...base, websitePublished: true })).toEqual({
      type: 'ir.actions.act_url',
      url: '/blog/news/hello',
      target: 'self',
      target_type: 'public',
      res_id: 9,
    });
    expect(planAccessAction({ ...base, userShare: false })).toMatchObject({
      type: 'ir.actions.act_url',
    });
    expect(planAccessAction({ ...base, forceWebsite: true })).toMatchObject({
      type: 'ir.actions.act_url',
    });
  });

  test('applyPublishedRecipientGroups adds the access button when published', () => {
    // _notify_get_recipients_groups (website_blog.py:289-299).
    const groups = [
      ['group_a', 'method_a', { has_button_access: false, extra: 1 }],
      ['group_b', 'method_b', {}],
    ] as const;
    expect(applyPublishedRecipientGroups(groups, true)).toEqual([
      ['group_a', 'method_a', { has_button_access: true, extra: 1 }],
      ['group_b', 'method_b', { has_button_access: true }],
    ]);
    expect(applyPublishedRecipientGroups(groups, false)).toEqual([
      ['group_a', 'method_a', { has_button_access: false, extra: 1 }],
      ['group_b', 'method_b', {}],
    ]);
  });

  test('shouldNotifyThreadByInbox skips comments', () => {
    // _notify_thread_by_inbox (website_blog.py:301-307).
    expect(shouldNotifyThreadByInbox('comment')).toBe(false);
    expect(shouldNotifyThreadByInbox('email')).toBe(true);
    expect(shouldNotifyThreadByInbox('notification')).toBe(true);
  });

  test('overrideMailOperation writes when external comments are closed', () => {
    // _mail_get_operation_for_mail_message_operation (website_blog.py:322-330).
    expect(
      overrideMailOperation({
        messageOperation: 'create',
        isInternal: false,
        commentsEnabled: false,
      }),
    ).toBe('write');
    expect(
      overrideMailOperation({
        messageOperation: 'create',
        isInternal: false,
        commentsEnabled: true,
      }),
    ).toBeNull();
    expect(
      overrideMailOperation({
        messageOperation: 'create',
        isInternal: true,
        commentsEnabled: false,
      }),
    ).toBeNull();
    expect(
      overrideMailOperation({
        messageOperation: 'update',
        isInternal: false,
        commentsEnabled: false,
      }),
    ).toBeNull();
  });

  test('customer portal message types and author avatar url', () => {
    expect(CUSTOMER_PORTAL_MESSAGE_TYPES).toEqual(['comment', 'email']);
    expect(computeAuthorAvatarUrl(12)).toBe('/web/image/res.partner/12/avatar_1024');
  });

  test('enrichBlogSearchResults adds tag values and image url', () => {
    // _search_render_results (website_blog.py:384-389): tag_ids.read(['name']).
    expect(
      enrichBlogSearchResults(
        [{ name: 'A' }, { name: 'B' }],
        [
          {
            tags: [
              { id: 1, name: 'One' },
              { id: 2, name: 'Two' },
            ],
            imageUrl: '/img/a',
          },
          { tags: [], imageUrl: '/img/b' },
        ],
      ),
    ).toEqual([
      {
        name: 'A',
        tag_ids: [
          { id: 1, name: 'One' },
          { id: 2, name: 'Two' },
        ],
        image_url: '/img/a',
      },
      { name: 'B', tag_ids: [], image_url: '/img/b' },
    ]);
  });
});
