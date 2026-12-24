// Public entry point: forum search details and list filters.
// docs/diff/website_forum.md maps every method.

export {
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
} from './lib/search';
export type {
  Domain,
  DomainLeaf,
  ForumPostSearchOptions,
  ForumPostSearchOptionsValues,
  ForumSearchDetailValues,
  PostSearchDetailValues,
  PostSearchOptions,
  QuestionVisibilityValues,
  SearchDetail,
  SearchMapping,
  TagListDomainValues,
  TagSearchDetailValues,
} from './lib/search';
