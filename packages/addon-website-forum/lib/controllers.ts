// Pure ports of the website_forum controller decisions.
// Source: odoo-old/addons/website_forum/controllers/website_forum.py (pinned
// 67611077d3ee)
//   sitemap_forum        :68-75
//   forum                :77-87
//   sitemap_forum_all    :89-97
//   questions            :127-155
//   old_question         :292-295
//   sitemap_forum_post   :297-308
//   question             :326-348
//   question_edit_answer :371-381
//   post_create          :423-452
//   post_comment         :454-461
//   post_toggle_correct  :463-474
//   post_delete          :476-484
//   post_edit            :486-499
//   post_save            :501-523
//   open_partner         :671-680
//   _prepare_open_forum_user :702-834
// plus controllers/legacy.py:11-12, controllers/website.py:8-15 and
// controllers/website_mail.py:7-39. Rendering and ORM calls stay in the
// caller.

/** `forum` (:77-87): a single forum redirects to its page. */
export function forumIndexRedirect(forumsCount: number, forumSlug: string): string | null {
  return forumsCount === 1 ? `/forum/${forumSlug}` : null;
}

/** `sitemap_forum` (:68-75): the /forum entry only with more than one forum. */
export function sitemapForumEntry(forumsCount: number, queryString: string): boolean {
  return forumsCount > 1 && (!queryString || '/forum'.includes(queryString.toLowerCase()));
}

/** `sitemap_forum_all` (:89-97) and `sitemap_forum_post` (:297-308) query filter. */
export function sitemapLoc(alias: string, queryString: string): string | null {
  if (!queryString || alias.toLowerCase().includes(queryString.toLowerCase())) {
    return alias;
  }
  return null;
}

/** `questions` (:127-140): the requested order, else the forum default, else last activity. */
export function questionSorting(values: {
  readonly sorting?: string | null;
  readonly forumDefaultOrder?: string | null;
}): string {
  return values.sorting || values.forumDefaultOrder || 'last_activity_date desc';
}

export interface QuestionsUrlArgsValues {
  readonly sorting: string;
  readonly filters?: string | null;
  readonly search?: string | null;
  readonly my?: string | null;
}

/** `questions` (:150-155): the pager URL arguments, only truthy filters. */
export function questionsUrlArgs(values: QuestionsUrlArgsValues): Record<string, string> {
  const args: Record<string, string> = { sorting: values.sorting };
  for (const name of ['filters', 'search', 'my'] as const) {
    const value = values[name];
    if (value) {
      args[name] = value;
    }
  }
  return args;
}

/** `old_question` (:292-295): the pre-v14 URL redirects to the slug URL. */
export function oldQuestionRedirect(forumSlug: string, questionSlug: string): string {
  return `/forum/${forumSlug}/${questionSlug}`;
}

/** `question` (:342-347): an answer URL redirects to its question anchor. */
export function questionAnswerRedirect(
  forumSlug: string,
  parentSlug: string,
  answerId: number,
): string {
  return `/forum/${forumSlug}/${parentSlug}#answer-${answerId}`;
}

/** `question` (:326-348): pending posts are hidden from low-karma non-authors. */
export function questionVisible(values: {
  readonly state: string;
  readonly userKarma: number;
  readonly karmaPost: number;
  readonly isCreator: boolean;
}): boolean {
  return !(values.state === 'pending' && values.userKarma < values.karmaPost && !values.isCreator);
}

/** `question_edit_answer` (:371-381): the first answer of the user, else not found. */
export function answerToEdit<T extends { readonly createUid: number }>(
  answers: readonly T[],
  userId: number,
): T | null {
  return answers.find((answer) => answer.createUid === userId) ?? null;
}

/** `post_create` (:423-452): the target URL after creating a question or answer. */
export function postCreateRedirect(values: {
  readonly forumSlug: string;
  readonly parentSlug?: string | null;
  readonly newQuestionId: number;
}): string {
  const target = values.parentSlug || String(values.newQuestionId);
  return `/forum/${values.forumSlug}/${target}`;
}

/** `post_create` (:436-439): a pending post sends the user to the ask page. */
export function hasPendingPostRedirect(hasPendingPost: boolean, forumSlug: string): string | null {
  return hasPendingPost ? `/forum/${forumSlug}/ask` : null;
}

/** `post_comment` (:454-461): redirect to the question of the commented post. */
export function postCommentRedirect(values: {
  readonly forumSlug: string;
  readonly questionSlug: string;
}): string {
  return `/forum/${values.forumSlug}/${values.questionSlug}`;
}

export type ToggleCorrectResult =
  | { readonly kind: 'redirect'; readonly url: '/' }
  | { readonly kind: 'error'; readonly error: 'own_post' }
  | {
      readonly kind: 'toggled';
      readonly isCorrect: boolean;
      readonly siblingIdsToClear: readonly number[];
    };

/** `post_toggle_correct` (:463-474): only one answer can be accepted. */
export function toggleCorrect(values: {
  readonly parentId: number | false;
  readonly postId: number;
  readonly userId: number;
  readonly postCreateUid: number;
  readonly isCorrect: boolean;
  /** `parent_id.child_ids - post`, the answers whose is_correct is cleared. */
  readonly siblingIds: readonly number[];
}): ToggleCorrectResult {
  if (!values.parentId) {
    return { kind: 'redirect', url: '/' };
  }
  if (values.userId === values.postCreateUid) {
    return { kind: 'error', error: 'own_post' };
  }
  return {
    kind: 'toggled',
    isCorrect: !values.isCorrect,
    siblingIdsToClear: values.siblingIds,
  };
}

/** `question_toggle_favorite` (:349-356): the new state, and follow only when favouriting. */
export function toggleFavouritePlan(userFavourite: boolean): {
  readonly favourite: boolean;
  readonly follow: boolean;
} {
  const favourite = !userFavourite;
  return { favourite, follow: favourite };
}

/** `AddForumFormController.computePath` (forum_forum_add_form.js). */
export function addForumFormPath(resId: number): string {
  return `/forum/${encodeURIComponent(String(resId))}`;
}

/** `post_delete` (:476-484): the question page when the post has a parent. */
export function postDeleteRedirect(values: {
  readonly forumSlug: string;
  readonly questionSlug: string | null;
}): string {
  return values.questionSlug
    ? `/forum/${values.forumSlug}/${values.questionSlug}`
    : `/forum/${values.forumSlug}`;
}

/** `post_edit` (:486-499): the tags JSON seeded into the editor. */
export function postEditTagsJson(
  tags: readonly { readonly id: number; readonly name: string }[],
): string {
  return JSON.stringify(tags.map((tag) => ({ id: tag.id, name: tag.name })));
}

/** `post_save` (:501-523): a blank title is refused before writing. */
export function postSaveTitleError(title: string | undefined): string | null {
  if (title === undefined) {
    return null;
  }
  return title.trim() ? null : 'Title should not be empty.';
}

/** `open_partner` (:671-680): a partner with users opens the first user profile. */
export function openPartnerRedirect(values: {
  readonly forumSlug: string;
  readonly partnerId: number;
  readonly userId: number | false;
}): string {
  if (values.partnerId && values.userId) {
    return `/forum/${values.forumSlug}/user/${values.userId}`;
  }
  return `/forum/${values.forumSlug}`;
}

/** `legacy.py` (:11-12): the legacy user profile URL. */
export function legacyProfileRedirect(userId: number): string {
  return `/profile/user/${userId}`;
}

/** `website.py` (:8-15): a forum post view increments the counter. */
export function trackIncrementsViews(resModel: string): boolean {
  return resModel === 'forum.post';
}

/** `website_mail.py` (:7-39): forum records follow through is_follower, not mail.thread. */
export function subscriptionTargetIsFollower(recordModel: string): boolean {
  return recordModel === 'forum.tag' || recordModel === 'forum.post';
}

/** `website_mail.py is_follower` (:16-39): the followed ids of the forum records. */
export function followedRecordIds<
  T extends { readonly id: number; readonly followerIds: readonly number[] },
>(records: readonly T[], partnerId: number): number[] {
  return records
    .filter((record) => record.followerIds.includes(partnerId))
    .map((record) => record.id);
}
