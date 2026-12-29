// Pure ports of the forum user profile computations.
// Source: odoo-old/addons/website_forum/controllers/website_forum.py (pinned
// 67611077d3ee):28-51 (_prepare_user_values my_other_forums), :702-834
// (_prepare_open_forum_user). Searching and rendering stay in the caller.

/** `_prepare_open_forum_user` (:720-727): display limit for non-moderators. */
export function postDisplayLimit(karma: number, minKarmaUnlink: number, limit = 20): number | null {
  return karma < minKarmaUnlink ? limit : null;
}

export interface VoteCountRow {
  readonly vote: string;
  readonly count: number;
}

/** `_prepare_open_forum_user` (:765-775): votes received on the user's posts. */
export function profileVoteCounts(rows: readonly VoteCountRow[]): {
  readonly upVotes: number;
  readonly downVotes: number;
} {
  let upVotes = 0;
  let downVotes = 0;
  for (const row of rows) {
    if (row.vote === '1') {
      upVotes = row.count;
    } else if (row.vote === '-1') {
      downVotes = row.count;
    }
  }
  return { upVotes, downVotes };
}

export interface ActivityPostValues {
  readonly id: number;
  readonly parentId: number | false;
  readonly createDate: Date;
  readonly writeDateContent: Date | false | null;
}

export interface ActivityLabels {
  readonly newQuestion: string;
  readonly newAnswer: string;
  readonly questionEdited: string;
  readonly answerEdited: string;
}

export interface ActivityEntry {
  readonly date: Date;
  readonly label: string;
  readonly postId: number;
  readonly kind: 'new' | 'edit';
}

/** `_prepare_open_forum_user` (:778-795): creation and edit events, newest first. */
export function recentActivity(
  posts: readonly ActivityPostValues[],
  labels: ActivityLabels,
): ActivityEntry[] {
  const entries: ActivityEntry[] = [];
  for (const post of posts) {
    entries.push({
      date: post.createDate,
      label: post.parentId ? labels.newAnswer : labels.newQuestion,
      postId: post.id,
      kind: 'new',
    });
    if (post.writeDateContent) {
      entries.push({
        date: post.writeDateContent,
        label: post.parentId ? labels.answerEdited : labels.questionEdited,
        postId: post.id,
        kind: 'edit',
      });
    }
  }
  return entries.sort(
    (left, right) => right.date.getTime() - left.date.getTime() || right.postId - left.postId,
  );
}

export interface ActivitiesTabValues {
  readonly searchQuestion: string | null | undefined;
  readonly searchAnswer: string | null | undefined;
  readonly isOwnProfile: boolean;
}

/** `_prepare_open_forum_user` (:797-805). */
export function activitiesActiveTab(values: ActivitiesTabValues): string {
  if (values.searchQuestion) {
    return 'question';
  }
  if (values.searchAnswer) {
    return 'answer';
  }
  return values.isOwnProfile ? 'activity' : 'question';
}

/** `ilike` matching for the activity searches (name or plain content). */
export function activitySearchMatches(
  values: { readonly name: string; readonly plainContent: string | false },
  search: string,
): boolean {
  const needle = search.toLowerCase();
  return (
    values.name.toLowerCase().includes(needle) ||
    (!!values.plainContent && values.plainContent.toLowerCase().includes(needle))
  );
}

export interface MyOtherForumValues {
  readonly forumId: number;
  readonly currentForumId: number | true;
  readonly websiteMatches: boolean;
  readonly posts: readonly {
    readonly createUid: number;
    readonly favouriteUserIds: readonly number[];
  }[];
  readonly userId: number;
}

/**
 * `_prepare_user_values` my_other_forums (:33-51): the same website, another
 * forum, with a post created or favourited by the user.
 */
export function isMyOtherForum(values: MyOtherForumValues): boolean {
  if (
    !values.websiteMatches ||
    values.currentForumId === true ||
    values.forumId === values.currentForumId
  ) {
    return false;
  }
  return values.posts.some(
    (post) => post.createUid === values.userId || post.favouriteUserIds.includes(values.userId),
  );
}
