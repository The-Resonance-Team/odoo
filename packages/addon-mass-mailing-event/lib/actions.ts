// Pure port of Odoo 20 `mass_mailing_event` event.event behavior
// (`models/event_event.py`): the two mass-mailing actions and their context.
// ORM (action dict execution, env.ref ids, views) stays with the caller; this
// module builds the plain action/context data.
//
// Sources:
//   odoo-old/addons/mass_mailing_event/models/event_event.py:8-33

/** `event.model_event_registration` / `base.model_res_partner` are resolved by
 *  the caller (ir.model data); they arrive here as ids. */

export interface MassMailingAttendeesContext {
  /** `default_mailing_model_id`: the event.registration model id. */
  readonly default_mailing_model_id: number;
  /** `default_mailing_domain`: Python repr of the attendee domain. */
  readonly default_mailing_domain: string;
  /** `default_subject`: `_("Event: %s", self.name)`. */
  readonly default_subject: string;
  /** `default_use_exclusion_list`: False, per the source comment. */
  readonly default_use_exclusion_list: false;
}

export interface MassMailingAttendeesAction {
  readonly name: 'Mass Mail Attendees';
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'mailing.mailing';
  readonly view_mode: 'form';
  readonly target: 'current';
  readonly context: MassMailingAttendeesContext;
}

export interface InviteContactsContext {
  /** `default_mailing_model_id`: the res.partner model id. */
  readonly default_mailing_model_id: number;
  /** `default_subject`: `_("Event: %s", self.name)`. */
  readonly default_subject: string;
}

export interface InviteContactsAction {
  readonly name: 'Mass Mail Invitation';
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'mailing.mailing';
  readonly view_mode: 'form';
  readonly target: 'current';
  readonly context: InviteContactsContext;
}

/**
 * `repr([('event_id', 'in', self.ids), ('state', 'not in', ['cancel', 'draft'])])`
 * (`event_event.py:14`). The ids are copied like `self.ids` returns a new list.
 */
export function buildAttendeesMailingDomain(eventIds: readonly number[]): string {
  const ids = [...eventIds];
  return `[('event_id', 'in', [${ids.join(', ')}]), ('state', 'not in', ['cancel', 'draft'])]`;
}

export function buildMassMailingAttendeesContext(input: {
  readonly eventIds: readonly number[];
  readonly eventName: string;
  readonly eventRegistrationModelId: number;
}): MassMailingAttendeesContext {
  return {
    default_mailing_model_id: input.eventRegistrationModelId,
    default_mailing_domain: buildAttendeesMailingDomain(input.eventIds),
    default_subject: `Event: ${input.eventName}`,
    default_use_exclusion_list: false,
  };
}

export function planMassMailingAttendeesAction(input: {
  readonly eventIds: readonly number[];
  readonly eventName: string;
  readonly eventRegistrationModelId: number;
}): MassMailingAttendeesAction {
  return {
    name: 'Mass Mail Attendees',
    type: 'ir.actions.act_window',
    res_model: 'mailing.mailing',
    view_mode: 'form',
    target: 'current',
    context: buildMassMailingAttendeesContext(input),
  };
}

export function buildInviteContactsContext(input: {
  readonly eventName: string;
  readonly resPartnerModelId: number;
}): InviteContactsContext {
  return {
    default_mailing_model_id: input.resPartnerModelId,
    default_subject: `Event: ${input.eventName}`,
  };
}

export function planInviteContactsAction(input: {
  readonly eventName: string;
  readonly resPartnerModelId: number;
}): InviteContactsAction {
  return {
    name: 'Mass Mail Invitation',
    type: 'ir.actions.act_window',
    res_model: 'mailing.mailing',
    view_mode: 'form',
    target: 'current',
    context: buildInviteContactsContext(input),
  };
}
