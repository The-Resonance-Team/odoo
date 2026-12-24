import { describe, expect, test } from 'bun:test';

import {
  buildDiscussionForumPostingJsonLdVals,
  buildQaPageJsonLdVals,
  forumJsonLdDict,
  getJsonLdDict,
  prepareJsonLdVals,
  prepareQuestionJsonLdVals,
  prepareReplyJsonLdVals,
} from '../jsonld';
import type { JsonLdPostValues } from '../jsonld';

// Odoo 20 source: odoo-old/addons/website_forum/models/forum_post.py (pinned
// 67611077d3ee):838-939 and models/forum_forum.py:158-166
// Odoo tests: odoo-old/addons/website_forum/tests/test_forum_controller.py
// (JSON-LD is rendered by the website mixin; these check the plain values).

const post: JsonLdPostValues = {
  id: 5,
  name: 'Question',
  plainContent: 'Plain',
  childCount: 2,
  voteCount: 3,
  createDateIso: '2024-01-01T10:00:00',
  writeDateContentIso: '2024-01-02T10:00:00',
  postUrl: 'https://example.com/forum/help-1/q-5',
  authorName: 'Alice',
};

describe('question and reply values (:844-876)', () => {
  test('a question carries its counts, url and author', () => {
    expect(prepareQuestionJsonLdVals(post)).toEqual({
      '@type': 'Question',
      '@id': 'https://example.com/forum/help-1/q-5/#question',
      name: 'Question',
      answerCount: 2,
      upvoteCount: 3,
      datePublished: '2024-01-01T10:00:00',
      url: 'https://example.com/forum/help-1/q-5',
      author: { '@type': 'Person', name: 'Alice' },
      text: 'Plain',
      dateModified: '2024-01-02T10:00:00',
    });
  });

  test('an answer id uses the answer anchor, a comment the comment anchor', () => {
    expect(prepareReplyJsonLdVals(post)['@id']).toBe(
      'https://example.com/forum/help-1/q-5/#answer-5',
    );
    expect(prepareReplyJsonLdVals(post)['@type']).toBe('Answer');
    expect(prepareReplyJsonLdVals(post, 'Comment')).toEqual({
      '@type': 'Comment',
      '@id': 'https://example.com/forum/help-1/q-5/#comment-5',
      upvoteCount: 3,
      datePublished: '2024-01-01T10:00:00',
      url: 'https://example.com/forum/help-1/q-5',
      author: { '@type': 'Person', name: 'Alice' },
      text: 'Plain',
      dateModified: '2024-01-02T10:00:00',
    });
  });

  test('empty content and dates are omitted', () => {
    const bare = {
      ...post,
      plainContent: false as const,
      createDateIso: null,
      writeDateContentIso: null,
    };
    const question = prepareQuestionJsonLdVals(bare);
    expect(question).not.toHaveProperty('text');
    expect(question).not.toHaveProperty('dateModified');
    expect(question.datePublished).toBeNull();
    expect(prepareReplyJsonLdVals(bare)).not.toHaveProperty('text');
  });

  test('the dispatch uses the parent id (:838-842)', () => {
    expect(prepareJsonLdVals({ ...post, parentId: false })['@type']).toBe('Question');
    expect(prepareJsonLdVals({ ...post, parentId: 1 })['@type']).toBe('Answer');
  });
});

describe('QAPage (:878-900)', () => {
  function child(id: number, isCorrect: boolean, state = 'active') {
    return { ...post, id, isCorrect, state };
  }

  test('one accepted answer and at most five suggested ones', () => {
    const children = [
      child(1, true, 'flagged'),
      child(2, true),
      child(3, true),
      child(4, false),
      child(5, false),
      child(6, false),
      child(7, false),
      child(8, false),
      child(9, false),
    ];
    const result = buildQaPageJsonLdVals({ question: post, children }) as unknown as {
      '@type': string;
      mainEntity: {
        acceptedAnswer: { '@id': string };
        suggestedAnswer: { '@id': string }[];
      };
    };
    expect(result['@type']).toBe('QAPage');
    expect(result.mainEntity.acceptedAnswer['@id']).toContain('#answer-2');
    expect(result.mainEntity.suggestedAnswer.map((answer) => answer['@id'])).toEqual([
      'https://example.com/forum/help-1/q-5/#answer-4',
      'https://example.com/forum/help-1/q-5/#answer-5',
      'https://example.com/forum/help-1/q-5/#answer-6',
      'https://example.com/forum/help-1/q-5/#answer-7',
      'https://example.com/forum/help-1/q-5/#answer-8',
    ]);
  });

  test('no answer at all returns an empty dict', () => {
    expect(buildQaPageJsonLdVals({ question: post, children: [] })).toEqual({});
    expect(
      buildQaPageJsonLdVals({ question: post, children: [child(1, true, 'flagged')] }),
    ).toEqual({});
  });

  test('suggested answers without an accepted one are kept', () => {
    const result = buildQaPageJsonLdVals({
      question: post,
      children: [child(1, false)],
    }) as unknown as { mainEntity: { suggestedAnswer: unknown[] } };
    expect(result.mainEntity.suggestedAnswer).toHaveLength(1);
  });
});

describe('DiscussionForumPosting (:902-924)', () => {
  test('answers have no posting', () => {
    expect(
      buildDiscussionForumPostingJsonLdVals({
        post: { ...post, parentId: 1 },
        children: [],
      }),
    ).toEqual({});
  });

  test('the posting carries the first five visible replies as comments', () => {
    const children = Array.from({ length: 7 }, (_, index) => ({
      ...post,
      id: index + 1,
      state: index === 0 ? 'flagged' : 'active',
    }));
    const result = buildDiscussionForumPostingJsonLdVals({
      post: { ...post, parentId: false, plainContent: false },
      children,
    }) as {
      text: string;
      commentCount: number;
      comment: { '@type': string; '@id': string }[];
    };
    expect(result.text).toBe('Question');
    expect(result.commentCount).toBe(2);
    expect(result.comment).toHaveLength(5);
    expect(result.comment.map((comment) => comment['@type'])).toEqual([
      'Comment',
      'Comment',
      'Comment',
      'Comment',
      'Comment',
    ]);
    expect(result.comment[0]!['@id']).toContain('#comment-2');
  });
});

describe('_get_jsonld_dict (:926-939) and forum (:158-166)', () => {
  const base = [{ '@type': 'WebSite' }];
  const collection = { '@type': 'CollectionPage' };
  const posting = { '@type': 'DiscussionForumPosting' };
  const qaPage = { '@type': 'QAPage' };

  test('detail pages dispatch on the forum mode', () => {
    expect(
      getJsonLdDict(base, {
        isDetailPage: true,
        forumMode: 'discussions',
        hasRecords: true,
        discussionPosting: posting,
        qaPage,
        collectionPage: collection,
      }),
    ).toEqual([...base, posting]);
    expect(
      getJsonLdDict(base, {
        isDetailPage: true,
        forumMode: 'questions',
        hasRecords: true,
        discussionPosting: {},
        qaPage,
        collectionPage: collection,
      }),
    ).toEqual([...base, qaPage]);
    expect(
      getJsonLdDict(base, {
        isDetailPage: true,
        forumMode: 'questions',
        hasRecords: true,
        discussionPosting: {},
        qaPage: {},
        collectionPage: collection,
      }),
    ).toEqual(base);
  });

  test('list pages add the collection page when they have records', () => {
    expect(
      getJsonLdDict(base, {
        isDetailPage: false,
        forumMode: 'questions',
        hasRecords: true,
        discussionPosting: {},
        qaPage: {},
        collectionPage: collection,
      }),
    ).toEqual([...base, collection]);
    expect(
      getJsonLdDict(base, {
        isDetailPage: false,
        forumMode: 'questions',
        hasRecords: false,
        discussionPosting: {},
        qaPage: {},
        collectionPage: collection,
      }),
    ).toEqual(base);
  });

  test('forum jsonld only adds the collection page on list pages', () => {
    expect(forumJsonLdDict(base, false, true, collection)).toEqual([...base, collection]);
    expect(forumJsonLdDict(base, true, true, collection)).toEqual(base);
    expect(forumJsonLdDict(base, false, false, collection)).toEqual(base);
  });
});
