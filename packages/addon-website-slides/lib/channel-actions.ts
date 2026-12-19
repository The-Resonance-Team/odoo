// Pure ports of the window-action builders of Odoo 20 website_slides'
// slide.channel. Source: odoo-old/addons/website_slides/models/
// slide_channel.py. The action lookup and the XML ids are ORM/data plumbing;
// the contexts, domains and help texts are ported.

/** A context dictionary as Odoo stores it in an action. */
export type ActionContext = Record<string, unknown>;

export interface MembersAction {
  readonly domain: readonly (readonly [string, string, unknown])[];
  readonly sample: number;
  readonly help: { readonly headerMessage: string; readonly bodyMessage: string };
  readonly displayName?: string;
  readonly context: ActionContext;
}

/**
 * `action_redirect_to_members` (slide_channel.py:646-673): the attendee
 * action of one or several channels, with the status filter as search default
 * keys, a no-content help message, and the channel preselected when there is
 * exactly one. The action xmlid and its own context are the caller's.
 */
export function channelMembersAction(values: {
  readonly statusFilter?: string;
  readonly channelIds: readonly bigint[];
  readonly channelName?: string | null;
  readonly context?: ActionContext;
}): MembersAction {
  const statusFilter = values.statusFilter ?? '';
  const context: ActionContext = { ...(values.context ?? {}) };
  if (statusFilter === 'engaged') {
    context.search_default_filter_joined = 1;
    context.search_default_filter_ongoing = 1;
  } else if (statusFilter) {
    context[`search_default_filter_${statusFilter}`] = 1;
  }
  const completed = statusFilter === 'completed';
  const action: MembersAction = {
    domain: [['channel_id', 'in', values.channelIds]],
    sample: 1,
    help: completed
      ? { headerMessage: 'No Attendee has completed this course yet!', bodyMessage: '' }
      : {
          headerMessage: 'No Attendees Yet!',
          bodyMessage: "From here you'll be able to monitor attendees and to track their progress.",
        },
    context,
  };
  if (values.channelIds.length === 1) {
    return {
      ...action,
      displayName: `Attendees of ${values.channelName ?? ''}`,
      context: { ...context, default_channel_id: values.channelIds[0] },
    };
  }
  return action;
}

export interface InviteWizardAction {
  readonly type: 'ir.actions.act_window';
  readonly views: readonly (readonly [false, 'form'])[];
  readonly resModel: 'slide.channel.invite';
  readonly target: 'new';
  readonly context: ActionContext;
  readonly name: string;
}

/**
 * `_action_channel_open_invite_wizard` (slide_channel.py:692-719): the
 * invitation wizard context of one or several channels. Enrolling keeps the
 * mail template optional; inviting uses it when provided.
 */
export function channelInviteWizardAction(values: {
  readonly enrollMode?: boolean;
  readonly templateId?: bigint | null;
  readonly channelIds: readonly bigint[];
  readonly channelName?: string | null;
  readonly context?: ActionContext;
}): InviteWizardAction {
  const enrollMode = values.enrollMode ?? false;
  const courseName = values.channelIds.length === 1 ? (values.channelName ?? '') : '';
  const context: ActionContext = {
    ...(values.context ?? {}),
    default_channel_id: values.channelIds.length === 1 ? values.channelIds[0] : null,
    default_email_layout_xmlid: 'mail.mail_notification_layout',
    default_enroll_mode: enrollMode,
    default_template_id: values.templateId ?? null,
    default_use_template: Boolean(values.templateId),
  };
  return {
    type: 'ir.actions.act_window',
    views: [[false, 'form']],
    resModel: 'slide.channel.invite',
    target: 'new',
    context,
    name: `${enrollMode ? 'Enroll' : 'Invite'} Attendees to ${courseName || 'a course'}`,
  };
}
