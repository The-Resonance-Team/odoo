// Pure ports of the forum notification planning.
// Source: odoo-old/addons/website_forum/models/forum_post.py (pinned
// 67611077d3ee):569-630 and
// odoo-old/addons/website_forum/models/mail_thread.py:29-39.
// Sending mail and the QWeb templates stay in the caller.

export interface ContentUpdateValues {
  readonly isAnswer: boolean;
  readonly postFollowerIds: readonly number[];
  readonly parentFollowerIds: readonly number[];
}

export interface ContentUpdateNotification {
  readonly body: string;
  readonly subtypeXmlid: string;
  readonly partnerIds: readonly number[];
}

/** `_notify_content_update` (:569-583): an answer also notifies the question followers. */
export function contentUpdateNotification(values: ContentUpdateValues): ContentUpdateNotification {
  if (values.isAnswer) {
    return {
      body: 'Answer Edited',
      subtypeXmlid: 'website_forum.mt_answer_edit',
      partnerIds: [...new Set([...values.postFollowerIds, ...values.parentFollowerIds])],
    };
  }
  return {
    body: 'Question Edited',
    subtypeXmlid: 'website_forum.mt_question_edit',
    partnerIds: values.postFollowerIds,
  };
}

export interface NotificationPartner {
  readonly id: number;
  readonly userIds: readonly number[];
  readonly userKarmas: readonly number[];
}

export interface StateUpdateValues {
  readonly state: string;
  readonly hasParent: boolean;
  readonly postName: string;
  readonly parentName: string;
  readonly tagPartnerIds: readonly number[];
  readonly postFollowerIds: readonly number[];
  readonly partners: readonly NotificationPartner[];
  readonly karmaModerate: number;
  readonly currentUserId: number;
}

export interface StateUpdateNotification {
  readonly template: string;
  readonly subject: string;
  readonly subtypeXmlid: string;
  readonly partnerIds: readonly number[];
}

/**
 * `_notify_state_update` (:585-630): new answers notify the question and tag
 * followers, new questions the tag followers, and pending questions the
 * moderators who are not the current user. Other states notify nobody.
 */
export function stateUpdateNotification(values: StateUpdateValues): StateUpdateNotification | null {
  let template: string;
  let subject: string;
  let subtypeXmlid: string;
  let partnerIds: readonly number[];

  if (values.state === 'active' && values.hasParent) {
    template = 'website_forum.forum_post_template_new_answer';
    subject = values.parentName;
    partnerIds = [...new Set([...values.tagPartnerIds, ...values.postFollowerIds])];
    subtypeXmlid = 'website_forum.mt_answer_new';
  } else if (values.state === 'active' && !values.hasParent) {
    template = 'website_forum.forum_post_template_new_question';
    subject = values.postName;
    partnerIds = values.tagPartnerIds;
    subtypeXmlid = 'website_forum.mt_question_new';
  } else if (values.state === 'pending' && !values.hasParent) {
    template = 'website_forum.forum_post_template_validation';
    subject = values.postName;
    partnerIds = [...new Set([...values.postFollowerIds, ...values.tagPartnerIds])];
    subtypeXmlid = 'website_forum.mt_ask_validation';
    partnerIds = pendingModeratorPartnerIds(
      values.partners.filter((partner) => partnerIds.includes(partner.id)),
      values.karmaModerate,
      values.currentUserId,
    );
  } else {
    return null;
  }

  if (!partnerIds.length) {
    return null;
  }
  return { template, subject, subtypeXmlid, partnerIds };
}

/**
 * The pending filter (:606-614): partners with a user whose karma reaches
 * the moderation threshold, excluding the current user's recordset.
 */
export function pendingModeratorPartnerIds(
  partners: readonly NotificationPartner[],
  karmaModerate: number,
  currentUserId: number,
): number[] {
  return partners
    .filter(
      (partner) =>
        partner.userIds.length > 0 &&
        partner.userKarmas.some((karma) => karma >= karmaModerate) &&
        !(partner.userIds.length === 1 && partner.userIds[0] === currentUserId),
    )
    .map((partner) => partner.id);
}

export interface RecipientGroupValues {
  readonly model: string;
  readonly resId: number | false;
  readonly state: string;
  readonly groups: readonly (readonly [string, string, Record<string, unknown>])[];
}

/**
 * `_notify_get_recipients_groups` (mail_thread.py:29-39): every recipient group
 * of an active forum post gets the access button.
 */
export function recipientGroupsButtonAccess(
  values: RecipientGroupValues,
): (readonly [string, string, Record<string, unknown>])[] {
  const groups = values.groups.map(
    (group) => [group[0], group[1], { ...group[2] }] as [string, string, Record<string, unknown>],
  );
  if (values.model !== 'forum.post' || !values.resId || values.state !== 'active') {
    return groups;
  }
  return groups.map((group) => [group[0], group[1], { ...group[2], has_button_access: true }]);
}
