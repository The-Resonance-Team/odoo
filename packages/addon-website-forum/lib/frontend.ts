// Pure ports of the website_forum frontend interaction helpers.
// Source: odoo-old/addons/website_forum/static/src/interactions (pinned
// 67611077d3ee): website_forum.js, website_forum_share.js and
// website_forum_spam.js. DOM reads, RPC and rendering stay in the caller.

export interface RecordInfo {
  readonly resModel: 'forum.post';
  readonly resId: number | null;
}

/**
 * `getRecordInfo` (website_forum.js): the id is the last dash segment of the
 * path, e.g. /forum/name-1/post/something-5/edit -> 5; /forum/name-1/ask has
 * no post id.
 */
export function parsePostRecordInfo(pathname: string): RecordInfo {
  const isPostPage = pathname.includes('/post/');
  const rawId = Number(pathname.split('-').slice(-1)[0]!.split('/')[0]);
  return { resModel: 'forum.post', resId: isPostPage && !Number.isNaN(rawId) ? rawId : null };
}

/** `setup` (website_forum.js): editor karma gate, `#karma >= data-karma`. */
export function hasFullEdit(karma: number, editorKarma: number): boolean {
  return karma >= editorKarma;
}

export interface VoteDisplayValues {
  readonly userVote: number;
  readonly canUpvote: boolean;
  readonly canDownvote: boolean;
}

export interface VoteDisplayState {
  readonly upDisabled: boolean;
  readonly downDisabled: boolean;
  readonly removeClasses: readonly string[];
  readonly upClasses: readonly string[];
  readonly downClasses: readonly string[];
  readonly countClasses: readonly string[];
  readonly removeUpKarmaRequired: boolean;
  readonly removeDownKarmaRequired: boolean;
  readonly addUpKarmaRequired: boolean;
  readonly addDownKarmaRequired: boolean;
}

const VOTE_CLASSES = [
  'text-success',
  'text-danger',
  'text-muted',
  'opacity-75',
  'o_forum_vote_animate',
];

/** `onVotePostClick` class updates (website_forum.js). */
export function voteDisplayState(values: VoteDisplayValues): VoteDisplayState {
  const userVote = values.userVote;
  const state: VoteDisplayState = {
    upDisabled: userVote === 1,
    downDisabled: userVote === -1,
    removeClasses: VOTE_CLASSES,
    upClasses: userVote === 1 ? ['text-success'] : [],
    downClasses: userVote === -1 ? ['text-danger'] : [],
    countClasses: ['o_forum_vote_animate'],
    removeUpKarmaRequired: userVote === -1,
    removeDownKarmaRequired: userVote === 1,
    addUpKarmaRequired: userVote === 0 && !values.canUpvote,
    addDownKarmaRequired: userVote === 0 && !values.canDownvote,
  };
  if (userVote === 1) {
    return { ...state, countClasses: ['text-success', 'o_forum_vote_animate'] };
  }
  if (userVote === -1) {
    return { ...state, countClasses: ['text-danger', 'o_forum_vote_animate'] };
  }
  return {
    ...state,
    countClasses: ['text-muted', 'opacity-75', 'o_forum_vote_animate'],
  };
}

/** `onVotePostClick` error message (website_forum.js). */
export function voteErrorMessage(error: string): string {
  return error === 'own_post' ? 'Sorry, you cannot vote for your own posts' : error;
}

/** `onFlagClick` error message (website_forum.js). */
export function flagErrorMessage(error: string): string {
  if (error === 'post_already_flagged') {
    return 'This post is already flagged';
  }
  if (error === 'post_non_flaggable') {
    return 'This post can not be flagged';
  }
  return error;
}

/** `onKarmaRequiredClick` message (website_forum.js). */
export function karmaRequiredMessage(karma: number, forumId: number | false): string | null {
  if (!karma) {
    return null;
  }
  const message = `${karma} karma is required to perform this action.`;
  if (!forumId) {
    return message;
  }
  return (
    message +
    `<br><a class="alert-link" href="/forum/${forumId}/faq">Read the guidelines to know how to gain karma.</a>`
  );
}

export interface FormValidityValues {
  readonly titleRequired: boolean;
  readonly titleValue: string;
  readonly contentRequired: boolean;
  readonly contentText: string;
  readonly contentHasImage: boolean;
}

export interface FormValidity {
  readonly valid: boolean;
  readonly titleInvalid: boolean;
  readonly contentInvalid: boolean;
}

/**
 * `onFormSubmit` (website_forum.js): each required field assigns validity in
 * turn, so the content check overrides a failed title check (Odoo's order).
 */
export function formValidity(values: FormValidityValues): FormValidity {
  let valid = true;
  let titleInvalid = false;
  let contentInvalid = false;
  if (values.titleRequired) {
    titleInvalid = !values.titleValue;
    valid = !!values.titleValue;
  }
  if (values.contentRequired) {
    const hasContent = !!values.contentText.trim() || values.contentHasImage;
    contentInvalid = !hasContent;
    valid = hasContent;
  }
  return { valid, titleInvalid, contentInvalid };
}

/** `onFormSubmit`: the social share stored for the next page. */
export function socialShareStorageValue(targetType: string): string {
  return JSON.stringify({ targetType });
}

export interface SocialSharePlan {
  readonly targetType: string;
  readonly messageTemplate: string | null;
  readonly showShareIcons: boolean;
}

/** `start` of website_forum_share.js and the social_modal template dispatch. */
export function socialSharePlan(
  socialData: { readonly targetType?: string },
  state: string,
): SocialSharePlan | null {
  if (!socialData.targetType) {
    return null;
  }
  const templates: Record<string, string> = {
    question: 'website_forum.social_message_question',
    answer: 'website_forum.social_message_answer',
    default: 'website_forum.social_message_default',
  };
  return {
    targetType: socialData.targetType,
    messageTemplate: templates[socialData.targetType] ?? null,
    showShareIcons: state !== 'pending',
  };
}

/** `selectTab` of website_forum_activity.js: the tab is the href suffix after the last underscore. */
export function activityTabFromHref(href: string): string {
  return href.split('_').at(-1)!;
}

/** `setup` of website_forum_spam.js: `JSON.parse(dataset || '[]')`. */
export function parseSpamIds(dataset: string | undefined): number[] {
  return JSON.parse(dataset || '[]') as number[];
}

/** `onSpamSearchInput`: the search_read domain over the spam ids. */
export function spamSearchDomain(spamIds: readonly number[], search: string): unknown[] {
  return [['id', 'in', spamIds], '|', ['name', 'ilike', search], ['content', 'ilike', search]];
}
