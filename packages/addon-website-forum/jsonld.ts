// Public entry point: forum structured data.
// docs/diff/website_forum.md maps every method.

export {
  buildDiscussionForumPostingJsonLdVals,
  buildQaPageJsonLdVals,
  forumJsonLdDict,
  getJsonLdDict,
  prepareJsonLdVals,
  prepareQuestionJsonLdVals,
  prepareReplyJsonLdVals,
} from './lib/jsonld';
export type {
  JsonLdChildValues,
  JsonLdDictValues,
  JsonLdDiscussionPosting,
  JsonLdDiscussionValues,
  JsonLdPostValues,
  JsonLdQaPageValues,
  JsonLdQuestion,
  JsonLdReply,
} from './lib/jsonld';
