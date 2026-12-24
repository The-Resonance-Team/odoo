import { describe, expect, test } from 'bun:test';

import {
  challengeCategorySelection,
  forumCountForWebsite,
  gamificationRedirectionData,
  karmaTrackingOriginSelection,
  websiteFooterLinks,
  websiteSearchDetailBuilders,
  websiteSearchScopes,
  websiteSuggestedControllers,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_forum/models (pinned
// 67611077d3ee): website.py:17-59, res_users.py:15-21,
// gamification_challenge.py:7-9, gamification_karma_tracking.py:8-9
// Odoo tests: test_forum_internals.py:60-96 (test_website_forum_count).

describe('website integration (website.py)', () => {
  test('the Forum controller is suggested', () => {
    expect(websiteSuggestedControllers([], 'Forum', '/forum')).toEqual([
      ['Forum', '/forum', 'website_forum'],
    ]);
  });

  test('the Forum footer link is appended', () => {
    expect(websiteFooterLinks([{ text: 'Home', href: '/' }], 'Forum')).toEqual([
      { text: 'Home', href: '/' },
      { text: 'Forum', href: '/forum' },
    ]);
  });

  test('the forums search scope is added', () => {
    expect(websiteSearchScopes({ pages: { label: 'Pages', url: '/pages' } }, 'Forums')).toEqual({
      pages: { label: 'Pages', url: '/pages' },
      forums: { label: 'Forums', url: '/website/search/forums' },
    });
  });

  test('each search type selects its detail builders', () => {
    expect(websiteSearchDetailBuilders('forums')).toEqual(['forum.post', 'forum.tag']);
    expect(websiteSearchDetailBuilders('forum_post')).toEqual(['forum.post']);
    expect(websiteSearchDetailBuilders('forum_tag')).toEqual(['forum.tag']);
    expect(websiteSearchDetailBuilders('all')).toEqual(['forum.post']);
    expect(websiteSearchDetailBuilders('other')).toEqual([]);
  });

  test('a forum without a website counts for every website', () => {
    // website_domain is Domain('website_id', 'in', [False, *ids]).
    const forums: (number | false)[] = [false, false, 1, 2, 2];
    expect(forumCountForWebsite(forums, 1)).toBe(3);
    expect(forumCountForWebsite(forums, 2)).toBe(4);
    expect(forumCountForWebsite(forums, 3)).toBe(2);
  });
});

describe('gamification and user integrations', () => {
  test('the forum challenge category is added', () => {
    expect(challengeCategorySelection([{ value: 'sales', label: 'Sales' }])).toEqual([
      { value: 'sales', label: 'Sales' },
      { value: 'forum', label: 'Website / Forum' },
    ]);
  });

  test('the karma tracking origin uses the post display name', () => {
    expect(karmaTrackingOriginSelection([], 'Forum Post')).toEqual([
      { value: 'forum.post', label: 'Forum Post' },
    ]);
  });

  test('the gamification redirection links to the forum', () => {
    expect(gamificationRedirectionData([], 'See our Forum')).toEqual([
      { text: 'See our Forum', href: '/forum' },
    ]);
  });
});
