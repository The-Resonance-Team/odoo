// Pure ports of the invitation wizard of Odoo 20 website_slides.
// Source: odoo-old/addons/website_slides/wizard/slide_channel_invite.py.
// Rendering the mail template and creating the mails stay out of scope; the
// recipient selection and the guards are ported.

/** `emails_split` (:14): the separators accepted between email addresses. */
export function splitEmails(value: string): string[] {
  return value.split(/[;,\n\r]+/);
}

/**
 * `_compute_channel_invite_url` (:37-41): the course page of the channel.
 */
export function channelInviteUrl(values: {
  readonly baseUrl: string;
  readonly channelId: bigint;
}): string {
  return `${values.baseUrl}/slides/${values.channelId}`;
}

/**
 * `_compute_send_email` (:48-50): an email is sent for a non-public channel or
 * when the wizard enrolls the recipients; a public course with invitations
 * only does not need one.
 */
export function shouldSendInviteEmail(values: {
  readonly channelVisibility: string;
  readonly enrollMode: boolean;
}): boolean {
  return values.channelVisibility !== 'public' || values.enrollMode;
}

/** What the wizard would do, as a value instead of DML and exceptions. */
export type ChannelInvitePlan =
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'error'; readonly message: string }
  | {
      readonly kind: 'invite';
      readonly reinvitePartnerIds: readonly bigint[];
      readonly addPartnerIds: readonly bigint[];
      readonly memberStatus: 'joined' | 'invited';
      readonly stampInvitationDate: boolean;
    };

/**
 * `action_invite` (:51-87): no email means nothing to do; the sender needs an
 * email and at least one recipient. In invite mode an already invited
 * attendee is re-invited (and its invitation date refreshed) instead of being
 * added again; in enroll mode everyone is (re)added as joined.
 */
export function planChannelInvite(values: {
  readonly sendEmail: boolean;
  readonly userEmail: string | null;
  readonly partnerIds: readonly bigint[];
  readonly enrollMode: boolean;
  readonly invitedPartnerIds: readonly bigint[];
}): ChannelInvitePlan {
  if (!values.sendEmail) return { kind: 'cancelled' };
  if (!values.userEmail) {
    return {
      kind: 'error',
      message: "Unable to post message, please configure the sender's email address.",
    };
  }
  if (values.partnerIds.length === 0) {
    return { kind: 'error', message: 'Please select at least one recipient.' };
  }
  const invited = new Set(values.enrollMode ? [] : values.invitedPartnerIds);
  const reinvitePartnerIds = values.partnerIds.filter((partnerId) => invited.has(partnerId));
  const reinvited = new Set(reinvitePartnerIds);
  const addPartnerIds = values.partnerIds.filter((partnerId) => !reinvited.has(partnerId));
  return {
    kind: 'invite',
    reinvitePartnerIds,
    addPartnerIds,
    memberStatus: values.enrollMode ? 'joined' : 'invited',
    stampInvitationDate: !values.enrollMode,
  };
}
