// Pure ports of the Odoo 20 mail_bot res.users behavior.
// Source: odoo-old/addons/mail_bot/models/res_users.py (pinned 67611077d3ee)
//   odoobot_state selection :11-21
//   odoobot_failed field :22
//   _on_webclient_bootstrap :24-27
//   _init_odoobot :29-46
// The ORM fields, access rules, sudo writes, channel creation and message_post
// stay in the caller; docs/diff/mail_bot.md maps every method.

/** The `odoobot_state` selection (:12-20), in Odoo order, English labels. */
export const ODOOBOT_STATE_SELECTION = [
  ['not_initialized', 'Not initialized'],
  ['onboarding_emoji', 'Onboarding emoji'],
  ['onboarding_attachement', 'Onboarding attachment'],
  ['onboarding_command', 'Onboarding command'],
  ['onboarding_ping', 'Onboarding ping'],
  ['onboarding_canned', 'Onboarding canned'],
  ['idle', 'Idle'],
  ['disabled', 'Disabled'],
] as const satisfies readonly (readonly [string, string])[];

export type OdoobotState = (typeof ODOOBOT_STATE_SELECTION)[number][0];

/** `data/mailbot_data.xml:4-6`: the root user starts disabled. */
export const ROOT_ODOOBOT_STATE = 'disabled';

/** The state `_init_odoobot` writes after its welcome message (:45). */
export const INITIAL_ODOOBOT_STATE = 'onboarding_emoji';

export interface BootstrapInput {
  /** `res.users._is_internal()`: an internal user, not a portal one. */
  readonly isInternal: boolean;
  /** `res.users.odoobot_state`; false or absent when unset. */
  readonly state?: OdoobotState | false | null;
}

/**
 * `_on_webclient_bootstrap` (:24-27) decision: initialize OdooBot for an
 * internal user whose state is unset or `not_initialized`. Odoo's field is
 * False when unset; null and undefined are treated as that False here.
 */
export function shouldInitOdoobot(input: BootstrapInput): boolean {
  const state = input.state ?? false;
  return input.isInternal && (state === false || state === 'not_initialized');
}

/**
 * markupsafe.escape: & first, then > < ' " (markupsafe/_native.py). Odoo's
 * `Markup("%s<br/>%s<br/><b>%s</b>") % (...)` escapes its plain-string
 * arguments this way.
 */
function escapeMarkup(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/>/g, '&gt;')
    .replace(/</g, '&lt;')
    .replace(/'/g, '&#39;')
    .replace(/"/g, '&#34;');
}

/**
 * The Markup body `_init_odoobot` posts (:33-37), with the three English
 * messages escaped and wrapped exactly as Odoo's Markup formatting does.
 */
export function buildOdoobotWelcomeMessage(): string {
  const hello = escapeMarkup('Hello 👋');
  const intro = escapeMarkup(
    "Odoo's Discuss application helps employees collaborate efficiently. I'm here to help you explore its features.",
  );
  const prompt = escapeMarkup('Go ahead - Try sending me an emoji 😊');
  return `${hello}<br/>${intro}<br/><b>${prompt}</b>`;
}

export interface OdoobotInitInput {
  readonly odoobotPartnerId: number;
  readonly userPartnerId: number;
}

export interface OdoobotInitPlan {
  /** `_get_or_create_chat([odoobot_id, self.partner_id.id])` arguments (:32). */
  readonly chatPartnerIds: readonly [number, number];
  /** The welcome message to post as OdooBot. */
  readonly body: string;
  /** The state to write, with sudo, afterwards. */
  readonly nextState: typeof INITIAL_ODOOBOT_STATE;
}

/**
 * The pure part of `_init_odoobot` (:29-46): the chat participants, the
 * welcome body and the next state. Channel creation, posting and the write
 * are the caller's.
 */
export function planOdoobotInit(input: OdoobotInitInput): OdoobotInitPlan {
  return {
    chatPartnerIds: [input.odoobotPartnerId, input.userPartnerId],
    body: buildOdoobotWelcomeMessage(),
    nextState: INITIAL_ODOOBOT_STATE,
  };
}
