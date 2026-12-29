// Public entry point: forum user profile computations.
// docs/diff/website_forum.md maps every method.

export {
  activitiesActiveTab,
  activitySearchMatches,
  isMyOtherForum,
  postDisplayLimit,
  profileVoteCounts,
  recentActivity,
} from './lib/profile';
export type {
  ActivitiesTabValues,
  ActivityEntry,
  ActivityLabels,
  ActivityPostValues,
  MyOtherForumValues,
  VoteCountRow,
} from './lib/profile';
