// Public entry point: forum route decisions.
// docs/diff/website_forum.md maps every method.

export {
  addForumFormPath,
  answerToEdit,
  followedRecordIds,
  forumIndexRedirect,
  hasPendingPostRedirect,
  legacyProfileRedirect,
  oldQuestionRedirect,
  openPartnerRedirect,
  postCommentRedirect,
  postCreateRedirect,
  postDeleteRedirect,
  postEditTagsJson,
  postSaveTitleError,
  questionAnswerRedirect,
  questionSorting,
  questionVisible,
  questionsUrlArgs,
  sitemapForumEntry,
  sitemapLoc,
  subscriptionTargetIsFollower,
  toggleCorrect,
  toggleFavouritePlan,
  trackIncrementsViews,
} from './lib/controllers';
