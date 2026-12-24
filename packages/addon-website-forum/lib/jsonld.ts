// Pure ports of the forum structured data builders.
// Source: odoo-old/addons/website_forum/models/forum_post.py (pinned
// 67611077d3ee):838-939 and models/forum_forum.py:158-166.
// The localized absolute URL and _to_iso_datetime come from the website
// mixin: the caller passes the finished URL and ISO strings.

export interface JsonLdPostValues {
  readonly id: number;
  readonly name: string;
  readonly plainContent: string | false;
  readonly childCount: number;
  readonly voteCount: number;
  /** ISO datetime, or null. */
  readonly createDateIso: string | null;
  /** ISO datetime of write_date_content, or null. */
  readonly writeDateContentIso: string | null;
  readonly postUrl: string;
  readonly authorName: string;
}

export interface JsonLdQuestion {
  '@type': 'Question';
  '@id': string;
  name: string;
  answerCount: number;
  upvoteCount: number;
  datePublished: string | null;
  url: string;
  author: { '@type': 'Person'; name: string };
  text?: string;
  dateModified?: string;
}

/** `_prepare_question_jsonld_vals` (:844-860). */
export function prepareQuestionJsonLdVals(values: JsonLdPostValues): JsonLdQuestion {
  const question: JsonLdQuestion = {
    '@type': 'Question',
    '@id': `${values.postUrl}/#question`,
    name: values.name,
    answerCount: values.childCount,
    upvoteCount: values.voteCount,
    datePublished: values.createDateIso,
    url: values.postUrl,
    author: { '@type': 'Person', name: values.authorName },
  };
  if (values.plainContent) {
    question.text = values.plainContent;
  }
  if (values.writeDateContentIso) {
    question.dateModified = values.writeDateContentIso;
  }
  return question;
}

export interface JsonLdReply {
  '@type': string;
  '@id': string;
  upvoteCount: number;
  datePublished: string | null;
  url: string;
  author: { '@type': 'Person'; name: string };
  text?: string;
  dateModified?: string;
}

/** `_prepare_reply_jsonld_vals` (:862-876), also used with schemaType 'Comment'. */
export function prepareReplyJsonLdVals(
  values: JsonLdPostValues,
  schemaType = 'Answer',
): JsonLdReply {
  const reply: JsonLdReply = {
    '@type': schemaType,
    '@id': `${values.postUrl}/#${schemaType.toLowerCase()}-${values.id}`,
    upvoteCount: values.voteCount,
    datePublished: values.createDateIso,
    url: values.postUrl,
    author: { '@type': 'Person', name: values.authorName },
  };
  if (values.plainContent) {
    reply.text = values.plainContent;
  }
  if (values.writeDateContentIso) {
    reply.dateModified = values.writeDateContentIso;
  }
  return reply;
}

/** `_prepare_jsonld_vals` (:838-842): answers use the reply shape. */
export function prepareJsonLdVals(
  values: JsonLdPostValues & { readonly parentId: number | false },
): JsonLdQuestion | JsonLdReply {
  return values.parentId ? prepareReplyJsonLdVals(values) : prepareQuestionJsonLdVals(values);
}

export interface JsonLdChildValues extends JsonLdPostValues {
  readonly state: string;
  readonly isCorrect: boolean;
}

export interface JsonLdQaPageValues {
  readonly question: JsonLdPostValues;
  readonly children: readonly JsonLdChildValues[];
}

/** `_build_qapage_jsonld_vals` (:878-900): one accepted and up to five suggested answers. */
export function buildQaPageJsonLdVals(
  values: JsonLdQaPageValues,
): { readonly '@type': 'QAPage'; readonly mainEntity: JsonLdQuestion } | Record<string, never> {
  let correctPost: JsonLdChildValues | null = null;
  const suggestedPosts: JsonLdChildValues[] = [];
  for (const child of values.children.filter((candidate) => candidate.state !== 'flagged')) {
    if (child.isCorrect && !correctPost) {
      correctPost = child;
    } else if (!child.isCorrect && suggestedPosts.length < 5) {
      suggestedPosts.push(child);
    }
    if (correctPost && suggestedPosts.length >= 5) {
      break;
    }
  }
  if (!correctPost && !suggestedPosts.length) {
    return {};
  }
  const mainEntity = prepareQuestionJsonLdVals(values.question);
  if (correctPost) {
    (mainEntity as JsonLdQuestion & { acceptedAnswer?: JsonLdReply }).acceptedAnswer =
      prepareReplyJsonLdVals(correctPost);
  }
  if (suggestedPosts.length) {
    (mainEntity as JsonLdQuestion & { suggestedAnswer?: JsonLdReply[] }).suggestedAnswer =
      suggestedPosts.map((post) => prepareReplyJsonLdVals(post));
  }
  return { '@type': 'QAPage', mainEntity };
}

export interface JsonLdDiscussionValues {
  readonly post: JsonLdPostValues & { readonly parentId: number | false };
  readonly children: readonly (JsonLdPostValues & { readonly state: string })[];
}

export interface JsonLdDiscussionPosting {
  '@type': 'DiscussionForumPosting';
  '@id': string;
  headline: string;
  text: string;
  commentCount: number;
  datePublished: string | null;
  url: string;
  author: { '@type': 'Person'; name: string };
  dateModified?: string;
  comment?: JsonLdReply[];
}

/** `_build_discussionforumposting_jsonld_vals` (:902-924): the first five visible replies. */
export function buildDiscussionForumPostingJsonLdVals(
  values: JsonLdDiscussionValues,
): JsonLdDiscussionPosting | Record<string, never> {
  if (values.post.parentId) {
    return {};
  }
  const posting: JsonLdDiscussionPosting = {
    '@type': 'DiscussionForumPosting',
    '@id': `${values.post.postUrl}/#discussionforumposting`,
    headline: values.post.name,
    text: values.post.plainContent || values.post.name,
    commentCount: values.post.childCount,
    datePublished: values.post.createDateIso,
    url: values.post.postUrl,
    author: { '@type': 'Person', name: values.post.authorName },
  };
  if (values.post.writeDateContentIso) {
    posting.dateModified = values.post.writeDateContentIso;
  }
  const replies = values.children.filter((child) => child.state !== 'flagged').slice(0, 5);
  if (replies.length) {
    posting.comment = replies.map((reply) => prepareReplyJsonLdVals(reply, 'Comment'));
  }
  return posting;
}

export interface JsonLdDictValues {
  readonly isDetailPage: boolean;
  readonly forumMode: string;
  readonly hasRecords: boolean;
  readonly discussionPosting: object;
  readonly qaPage: object;
  readonly collectionPage: object | null;
}

/** `_get_jsonld_dict` (:926-939): detail pages dispatch on the forum mode. */
export function getJsonLdDict(baseSchemas: readonly object[], values: JsonLdDictValues): object[] {
  const schemas = [...baseSchemas];
  if (values.isDetailPage) {
    if (values.forumMode === 'discussions') {
      if (Object.keys(values.discussionPosting).length) {
        schemas.push(values.discussionPosting);
      }
    } else if (values.forumMode === 'questions') {
      if (Object.keys(values.qaPage).length) {
        schemas.push(values.qaPage);
      }
    }
  } else if (values.hasRecords && values.collectionPage) {
    schemas.push(values.collectionPage);
  }
  return schemas;
}

/** `_get_jsonld_dict` of forum.forum (forum_forum.py:158-166). */
export function forumJsonLdDict(
  baseSchemas: readonly object[],
  isDetailPage: boolean,
  hasRecords: boolean,
  collectionPage: object | null,
): object[] {
  if (!isDetailPage && hasRecords && collectionPage) {
    return [...baseSchemas, collectionPage];
  }
  return [...baseSchemas];
}
