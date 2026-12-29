// Selection maps, defaults and field lists of Odoo 20 mass_mailing.
// Source: odoo-old/addons/mass_mailing/models/ (pinned commit 67611077d3ee).
// A selection is a list of [value, label] pairs in declaration order, like
// Odoo's fields.Selection. Recordsets and ORM field wiring stay with the
// caller; this module only keeps the plain values.

/** `mailing.mailing.mailing_type` (mailing.py:136). */
export const MAILING_TYPE_SELECTION: readonly [string, string][] = [['mail', 'Email']];

/** `mailing.mailing.state` (mailing.py:123-129). */
export const MAILING_STATE_SELECTION: readonly [string, string][] = [
  ['draft', 'Draft'],
  ['in_queue', 'In Queue'],
  ['sending', 'Sending'],
  ['done', 'Sent'],
];

/**
 * The `state` ORDER BY rank of `_order_field_to_sql` (mailing.py:250-267):
 * draft, in_queue, sending, done, then anything else. Lower ranks sort first.
 */
export const MAILING_STATE_ORDER: Readonly<Record<string, number>> = {
  draft: 1,
  in_queue: 2,
  sending: 3,
  done: 4,
};

/** `mailing.mailing.schedule_type` (mailing.py:89-92). */
export const SCHEDULE_TYPE_SELECTION: readonly [string, string][] = [
  ['now', 'Send now'],
  ['scheduled', 'Send on'],
];

/** `mailing.mailing.reply_to_mode` (mailing.py:138-142). */
export const REPLY_TO_MODE_SELECTION: readonly [string, string][] = [
  ['update', 'Recipient Followers'],
  ['new', 'Specified Email Address'],
];

/** `mailing.trace.trace_type` (mailing_trace.py:73). */
export const TRACE_TYPE_SELECTION: readonly [string, string][] = [['mail', 'Email']];

/** `mailing.trace.trace_status` (mailing_trace.py:93-101). */
export const TRACE_STATUS_SELECTION: readonly [string, string][] = [
  ['outgoing', 'Outgoing'],
  ['process', 'Processing'],
  ['pending', 'Sent'],
  ['sent', 'Delivered'],
  ['open', 'Opened'],
  ['reply', 'Replied'],
  ['bounce', 'Bounced'],
  ['error', 'Exception'],
  ['cancel', 'Cancelled'],
];

/** `mailing.trace.failure_type` (mailing_trace.py:102-118). */
export const FAILURE_TYPE_SELECTION: readonly [string, string][] = [
  ['unknown', 'Unknown error'],
  ['mail_bounce', 'Bounce'],
  ['mail_spam', 'Detected As Spam'],
  ['mail_email_invalid', 'Invalid email address'],
  ['mail_email_missing', 'Missing email address'],
  ['mail_from_invalid', 'Invalid from address'],
  ['mail_from_missing', 'Missing from address'],
  ['mail_smtp', 'Connection failed (outgoing mail server problem)'],
  ['mail_bl', 'Blacklisted Address'],
  ['mail_dup', 'Duplicated Email'],
  ['mail_optout', 'Opted Out'],
];

/** `utm.campaign.ab_testing_winner_selection` (utm_campaign.py:33-37). */
export const AB_TESTING_WINNER_SELECTION: readonly [string, string][] = [
  ['manual', 'Manual'],
  ['opened_ratio', 'Highest Open Rate'],
  ['clicks_ratio', 'Highest Click Rate'],
  ['replied_ratio', 'Highest Reply Rate'],
];

/** `mailing.trace.report.state` (report/mailing_trace_report.py:17-20). */
export const REPORT_STATE_SELECTION: readonly [string, string][] = [
  ['draft', 'Draft'],
  ['test', 'Tested'],
  ['done', 'Sent'],
];

/** `ab_testing_pc` default (mailing.py:192-195). */
export const DEFAULT_AB_TESTING_PC = 10;

/** `mailing.subscription.optout.sequence` default (mailing_subscription_optout.py:14). */
export const DEFAULT_OPTOUT_SEQUENCE = 10;

/** Bounces counted before the automatic blacklist rule (mail_thread.py:11). */
export const BLACKLIST_MAX_BOUNCED_LIMIT = 5;

/** Maximum partners converted at once by `_from_partners` (mailing_contact.py:20). */
export const MAX_FROM_PARTNERS = 500;

/** Maximum pasted contacts imported by the wizard (mailing_contact_import.py:44). */
export const MAX_IMPORT_CONTACTS = 5000;

/** Inline image read chunk (mailing.py:34). */
export const DEFAULT_IMAGE_CHUNK_SIZE = 32768;

/** The xml id of the default Email Marketing UTM medium (mailing.py:419). */
export const UTM_MEDIUM_EMAIL_XMLID = 'utm.utm_medium_email';

/** The xml id of the default Email Marketing UTM source (mailing.py:424). */
export const UTM_SOURCE_MAILING_XMLID = 'utm.utm_source_mailing';

/** Paths never shortened in `convert_links` (mailing.py:1190). */
export const LINK_SHORTENER_BLACKLIST: readonly string[] = [
  '/unsubscribe_from_list',
  '/view',
  '/cards/',
];

/** Paths never shortened in `_render_template_postprocess` (mail_render_mixin.py:13-18). */
export const POST_CONVERT_LINKS_BLACKLIST: readonly string[] = [
  '/unsubscribe_from_list',
  '/view',
  '/cards',
];

/** `mass_mailing.group_mass_mailing_user` (ir_attachment.py:10, res_groups.py:11). */
export const MASS_MAILING_USER_GROUP_XMLID = 'mass_mailing.group_mass_mailing_user';

/** `mass_mailing.group_mass_mailing_campaign` (res_groups.py:11). */
export const MASS_MAILING_CAMPAIGN_GROUP_XMLID = 'mass_mailing.group_mass_mailing_campaign';

/** Translation frontend module added by ir.http (ir_http.py:8-11). */
export const TRANSLATION_FRONTEND_MODULE = 'mass_mailing';

/** `technical_usage` selection value added to ir.ui.view (ir_ui_view.py:7). */
export const TECHNICAL_USAGE_MASS_MAILING = 'mass_mailing';

/** `mailing.mailing._get_pretty_mailing_type` (mailing.py:1361-1362). */
export const PRETTY_MAILING_TYPE = 'Emails';

export interface SelectionEntry {
  readonly value: string;
  readonly label: string;
}

/** Odoo's `dict(selection).get(value)`: the label or false when unknown. */
export function selectionLabel(
  selection: readonly (readonly [string, string])[],
  value: string | false | null | undefined,
): string | false {
  const entry = selection.find(([key]) => key === value);
  return entry ? entry[1] : false;
}
