import { describe, expect, test } from 'bun:test';

import {
  filterTagsByChar,
  forumPostSearchOptions,
  forumSearchDetail,
  normalizeSearchOrder,
  postSearchDetail,
  questionVisible,
  tagCharError,
  tagFiltersError,
  tagFirstCharsList,
  tagListDomain,
  tagListOrder,
  tagReadDomain,
  tagSearchDetail,
} from '../search';

// Odoo 20 source: odoo-old/addons/website_forum/models (pinned
// 67611077d3ee): forum_forum.py:389-409, forum_post.py:948-1007,
// forum_tag.py:91-112; controllers/website_forum.py:99-118, :218-278, :326-348
// Odoo tests: test_forum_controller.py (search options, hidden questions) and
// test_forum_internals.py (tag filters).

const websiteDomain = [['website_id', 'in', [false, 1]]] as const;

describe('forumSearchDetail (forum_forum.py:389-409)', () => {
  test('the mapping, fields and order', () => {
    const detail = forumSearchDetail({
      order: 'name desc',
      groupName: 'Forum',
      websiteDomain: [...websiteDomain],
    });
    expect(detail.model).toBe('forum.forum');
    expect(detail.baseDomain).toEqual([[...websiteDomain]]);
    expect(detail.searchFields).toEqual(['name', 'tag_ids.name', 'description']);
    expect(detail.fetchFields).toEqual(['id', 'name', 'description']);
    expect(Object.keys(detail.mapping)).toEqual([
      'name',
      'website_url',
      'image_url',
      'tags',
      'description',
    ]);
    expect(detail.order).toBe('name desc, id desc');
    expect(detail.sequence).toBe(120);
    expect(
      forumSearchDetail({ order: 'name asc', groupName: 'Forum', websiteDomain: [] }).order,
    ).toBe('name asc, id desc');
  });
});

describe('postSearchDetail (forum_post.py:948-1007)', () => {
  const baseOptions = {
    userId: 5,
    partnerId: 9,
  };

  test('the default domain filters active, viewable root posts', () => {
    const detail = postSearchDetail({
      websiteDomain: [...websiteDomain],
      options: baseOptions,
      order: 'last_activity_date desc',
      groupName: 'Forum Post',
    });
    expect(detail.baseDomain).toEqual([
      [
        ['website_id', 'in', [false, 1]],
        ['state', '=', 'active'],
        ['can_view', '=', true],
        ['parent_id', '=', false],
      ],
    ]);
    expect(detail.sequence).toBe(110);
    expect(detail.icon).toBe('forum');
  });

  test('include answers, forum, tags, filters and author extend the domain', () => {
    const detail = postSearchDetail({
      websiteDomain: [],
      options: {
        ...baseOptions,
        includeAnswers: true,
        forumId: 3,
        tagIds: [4, 5],
        filters: 'unanswered',
        createUid: 6,
      },
      order: 'x',
      groupName: 'g',
    });
    expect(detail.baseDomain[0]).toEqual([
      ['state', '=', 'active'],
      ['can_view', '=', true],
      ['forum_id', '=', 3],
      ['tag_ids', 'in', [4, 5]],
      ['child_ids', '=', false],
      ['create_uid', '=', 6],
    ]);
  });

  test('solved and unsolved filters and the my filters', () => {
    const detailFor = (filters: string, my: string) =>
      postSearchDetail({
        websiteDomain: [],
        options: { ...baseOptions, filters, my },
        order: 'x',
        groupName: 'g',
      }).baseDomain[0]!;
    expect(detailFor('solved', '')).toContainEqual(['has_validated_answer', '=', true]);
    expect(detailFor('unsolved', '')).toContainEqual(['has_validated_answer', '=', false]);
    expect(detailFor('all', 'followed')).toContainEqual(['message_partner_ids', '=', 9]);
    expect(detailFor('all', 'tagged')).toContainEqual(['tag_ids.message_partner_ids', '=', 9]);
    expect(detailFor('all', 'favourites')).toContainEqual(['user_favourite', '=', true]);
    expect(detailFor('all', 'upvoted')).toContainEqual(['vote_ids.user_id', '=', 5]);
  });

  test('the sorting option overrides the order and is_published is dropped', () => {
    const detail = postSearchDetail({
      websiteDomain: [],
      options: { ...baseOptions, sorting: 'is_published desc, name asc' },
      order: 'last_activity_date desc',
      groupName: 'g',
    });
    expect(detail.order).toBe(' name asc');
  });
});

describe('normalizeSearchOrder', () => {
  test('drops every is_published part', () => {
    expect(normalizeSearchOrder('name asc, is_published desc')).toBe('name asc');
    expect(normalizeSearchOrder('name asc')).toBe('name asc');
  });
});

describe('tagSearchDetail (forum_tag.py:91-112)', () => {
  test('without a forum there is no base domain', () => {
    expect(tagSearchDetail({ order: 'name', groupName: 'Tags' }).baseDomain).toEqual([]);
  });

  test('a forum restricts to its tags or to the given search domain', () => {
    expect(
      tagSearchDetail({ order: 'name', groupName: 'Tags', forumIds: [1, 2] }).baseDomain,
    ).toEqual([[['forum_id', 'in', [1, 2]]]]);
    expect(
      tagSearchDetail({
        order: 'name',
        groupName: 'Tags',
        forumIds: [1],
        searchDomain: [['name', 'ilike', 'x']],
      }).baseDomain,
    ).toEqual([[['name', 'ilike', 'x']]]);
    expect(tagSearchDetail({ order: 'name, is_published desc', groupName: 'Tags' }).order).toBe(
      'name',
    );
  });
});

describe('forumPostSearchOptions (controller :99-118)', () => {
  test('ids become strings, flags are kept', () => {
    expect(
      forumPostSearchOptions({
        forumId: 3,
        tagId: 4,
        filters: 'all',
        my: 'mine',
        createUid: 5,
        includeAnswers: true,
        noFuzzy: true,
      }),
    ).toEqual({
      allowFuzzy: false,
      createUid: 5,
      filters: 'all',
      forum: '3',
      includeAnswers: true,
      my: 'mine',
      tag: '4',
    });
  });

  test('empty values are null and false', () => {
    expect(forumPostSearchOptions({})).toEqual({
      allowFuzzy: true,
      createUid: false,
      filters: null,
      forum: null,
      includeAnswers: false,
      my: null,
      tag: null,
    });
  });
});

describe('tag list filters (controller :218-278)', () => {
  test('tag read domain', () => {
    expect(tagReadDomain(3, 'ab')).toEqual([
      ['forum_id', '=', 3],
      ['name', '=ilike', 'ab%'],
    ]);
    expect(tagReadDomain(3, '')).toEqual([
      ['forum_id', '=', 3],
      ['name', '=ilike', '%'],
    ]);
  });

  test('tag char must be one letter', () => {
    expect(tagCharError('')).toBeNull();
    expect(tagCharError('a')).toBeNull();
    expect(tagCharError('é')).toBeNull();
    expect(tagCharError('ab')).toBe('Bad "tag_char" value "ab"');
    expect(tagCharError('1')).toBe('Bad "tag_char" value "1"');
  });

  test('order by posts when a character is selected', () => {
    expect(tagListOrder('a')).toBe('posts_count DESC');
    expect(tagListOrder('')).toBe('name');
  });

  test('the domain filters posts and followers', () => {
    expect(tagListDomain({ forumId: 3, filters: 'all' })).toEqual([
      ['forum_id', '=', 3],
      ['posts_count', '>', 0],
    ]);
    expect(tagListDomain({ forumId: 3, filters: 'unused' })).toEqual([
      ['forum_id', '=', 3],
      ['posts_count', '=', 0],
    ]);
    expect(
      tagListDomain({ forumId: 3, filters: 'followed', addFollowerFilter: true }),
    ).toContainEqual(['is_follower', '=', true]);
    expect(
      tagListDomain({ forumId: 3, filters: 'followed', addFollowerFilter: false }),
    ).not.toContainEqual(['is_follower', '=', true]);
  });

  test('only the four filters are known', () => {
    for (const filters of ['all', 'followed', 'most_used', 'unused']) {
      expect(tagFiltersError(filters)).toBeNull();
    }
    expect(tagFiltersError('bad')).toBe('Bad "filters" value "bad".');
  });

  test('first characters: All then alnum entries lower-cased', () => {
    expect(tagFirstCharsList(['A', 'b', '1', ''], 'All')).toEqual([
      ['All', ''],
      ['A', 'a'],
      ['b', 'b'],
      ['1', '1'],
    ]);
  });

  test('character prefix filtering is case insensitive', () => {
    const tags = [{ name: 'alpha' }, { name: 'Beta' }, { name: 'gamma' }];
    expect(filterTagsByChar(tags, 'a')).toEqual([{ name: 'alpha' }]);
    expect(filterTagsByChar(tags, 'B')).toEqual([{ name: 'Beta' }]);
    expect(filterTagsByChar(tags, '')).toEqual(tags);
  });
});

describe('question visibility (controller :326-348)', () => {
  const base = { state: 'pending', userKarma: 0, karmaPost: 100, isCreator: false };
  test('pending posts hide from low-karma non-authors', () => {
    // test_forum_controller.py:190-215: a hidden question is not listed.
    expect(questionVisible(base)).toBe(false);
    expect(questionVisible({ ...base, isCreator: true })).toBe(true);
    expect(questionVisible({ ...base, userKarma: 100 })).toBe(true);
    expect(questionVisible({ ...base, state: 'active' })).toBe(true);
  });
});
