// Pure ports of the permission computes of Odoo 20 website_slides.
// Source: odoo-old/addons/website_slides/models/slide_channel.py and
// slide_slide.py. Group checks and the current user are inputs: these
// functions reproduce the decisions, not the ORM lookups behind them.

/**
 * `_compute_can_upload` (slide_channel.py:381-390): the responsible may
 * always upload; otherwise the upload groups decide, and a channel without
 * upload groups falls back to the slides manager group.
 */
export function canUploadChannel(values: {
  readonly userId: bigint | null;
  readonly currentUserId: bigint;
  readonly uploadGroupIds: readonly bigint[];
  readonly userGroupIds: readonly bigint[];
  readonly hasManagerGroup: boolean;
}): boolean {
  if (values.userId !== null && values.userId === values.currentUserId) return true;
  if (values.uploadGroupIds.length > 0) {
    const userGroups = new Set(values.userGroupIds);
    return values.uploadGroupIds.some((groupId) => userGroups.has(groupId));
  }
  return values.hasManagerGroup;
}

/**
 * `_compute_can_publish` (slide_channel.py:392-404): publishing requires
 * upload rights, and then either being the responsible or a slides manager.
 * Front-end uploads run as sudo for an uploader who is neither.
 */
export function canPublishChannel(values: {
  readonly canUpload: boolean;
  readonly userId: bigint | null;
  readonly currentUserId: bigint;
  readonly hasManagerGroup: boolean;
}): boolean {
  if (!values.canUpload) return false;
  if (values.userId !== null && values.userId === values.currentUserId) return true;
  return values.hasManagerGroup;
}

/** `slide.slide._compute_can_publish` (slide_slide.py:593-596). */
export function canPublishSlide(channelCanPublish: boolean): boolean {
  return channelCanPublish;
}

/**
 * `_compute_allow_comment` (slide_channel.py:362-367): comments are allowed
 * by default, except on documentation channels.
 */
export function channelAllowsComment(channelType: string): boolean {
  return channelType !== 'documentation';
}

/** Karma-based rights on a channel. */
export interface ChannelActionRights {
  readonly canReview: boolean;
  readonly canComment: boolean;
  readonly canVote: boolean;
}

/**
 * `_compute_action_rights` (slide_channel.py:446-462): publishers may do
 * everything, non-members nothing, and members need enough karma for each
 * action separately.
 */
export function channelActionRights(values: {
  readonly canPublish: boolean;
  readonly isMember: boolean;
  readonly userKarma: number;
  readonly karmaReview: number;
  readonly karmaSlideComment: number;
  readonly karmaSlideVote: number;
}): ChannelActionRights {
  if (values.canPublish) {
    return { canReview: true, canComment: true, canVote: true };
  }
  if (!values.isMember) {
    return { canReview: false, canComment: false, canVote: false };
  }
  return {
    canReview: values.userKarma >= values.karmaReview,
    canComment: values.userKarma >= values.karmaSlideComment,
    canVote: values.userKarma >= values.karmaSlideVote,
  };
}

/**
 * `_compute_mark_complete_actions` (slide_slide.py:222-237): a published
 * slide of a member can be uncompleted, and completed only when it is not a
 * quiz and has no question: a quiz must be answered instead.
 */
export function slideMarkCompleteActions(values: {
  readonly websitePublished: boolean;
  readonly isMember: boolean;
  readonly slideCategory: string;
  readonly hasQuestions: boolean;
}): { readonly canSelfMarkCompleted: boolean; readonly canSelfMarkUncompleted: boolean } {
  const memberSlide = values.websitePublished && values.isMember;
  return {
    canSelfMarkUncompleted: memberSlide,
    canSelfMarkCompleted: memberSlide && values.slideCategory !== 'quiz' && !values.hasQuestions,
  };
}
