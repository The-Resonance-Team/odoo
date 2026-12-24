// Odoo 20 source: addons/mass_mailing_slides/models/slide_channel.py
// Pure port of slide.channel.action_mass_mailing_attendees and the view's
// contact-attendees visibility. ORM lookups, translation, refs and the
// act_window dispatch stay with the caller.

export const MASS_MAILING_ACTION_NAME = 'Mass Mail Course Members';
export const MASS_MAILING_ACTION_TYPE = 'ir.actions.act_window';
export const MASS_MAILING_ACTION_MODEL = 'mailing.mailing';
export const MASS_MAILING_ACTION_VIEW_MODE = 'form';
export const MASS_MAILING_ACTION_TARGET = 'current';
export const RES_PARTNER_MODEL_XMLID = 'base.model_res_partner';

export type MailingDomainLeaf = readonly ['slide_channel_ids', 'in', readonly (number | bigint)[]];

export type MassMailAttendeesActionContext = {
  default_mailing_model_id: number;
  default_mailing_domain: string;
  default_use_exclusion_list: false;
};

export type MassMailAttendeesAction = {
  name: string;
  type: 'ir.actions.act_window';
  res_model: 'mailing.mailing';
  view_mode: 'form';
  target: 'current';
  context: MassMailAttendeesActionContext;
};

export type MassMailAttendeesActionInput = {
  channelIds: readonly (number | bigint)[];
  mailingModelId: number;
};

/**
 * The structured domain used by Odoo to select attendees of the given
 * slide channels: [('slide_channel_ids', 'in', <channelIds>)].
 */
export function buildMassMailAttendeesDomain(
  channelIds: readonly (number | bigint)[],
): [MailingDomainLeaf] {
  return [['slide_channel_ids', 'in', [...channelIds]]];
}

/**
 * Python-repr form of the attendees domain, matching Odoo's
 * `repr([('slide_channel_ids', 'in', self.ids)])` for integer ids.
 */
export function formatMassMailAttendeesDomain(channelIds: readonly (number | bigint)[]): string {
  const ids = channelIds.map((id) => String(id)).join(', ');
  return `[('slide_channel_ids', 'in', [${ids}])]`;
}

/**
 * Pure port of `action_mass_mailing_attendees`. The caller resolves the
 * partner model id (base.model_res_partner) and translates the name.
 * `default_use_exclusion_list` is intentionally false so attendee
 * communication (e.g. course updates) can reach opted-out members.
 */
export function buildMassMailAttendeesAction(
  input: MassMailAttendeesActionInput,
): MassMailAttendeesAction {
  return {
    name: MASS_MAILING_ACTION_NAME,
    type: MASS_MAILING_ACTION_TYPE,
    res_model: MASS_MAILING_ACTION_MODEL,
    view_mode: MASS_MAILING_ACTION_VIEW_MODE,
    target: MASS_MAILING_ACTION_TARGET,
    context: {
      default_mailing_model_id: input.mailingModelId,
      default_mailing_domain: formatMassMailAttendeesDomain(input.channelIds),
      default_use_exclusion_list: false,
    },
  };
}

/**
 * Visibility of the "Contact Attendees" button in the slide channel views:
 * hidden when there are no members (`members_count == 0`).
 */
export function canContactAttendees(membersCount: number): boolean {
  return membersCount !== 0;
}
