// Pure port of Odoo 20 mass_mailing_event_track.
// Source: odoo-old/addons/mass_mailing_event_track (pinned 67611077d3ee)
//   models/event_event.py  action_mass_mailing_track_speakers :9-25
//   models/event_track.py  _mailing_enabled :7, _mailing_get_default_domain :9-10
// The ORM action window, env.ref lookup, translation, repr() serialization and
// recordsets stay with the caller; the port exposes the decisions as plain
// values.

/** A leaf of a mailing domain. */
export type DomainLeaf = readonly [string, string, unknown];

export const EVENT_TRACK_MAILING_ENABLED = true;

/**
 * `_mailing_get_default_domain` (event_track.py :9-10): default domain
 * excludes cancelled track stages. The `mailing` argument is unused in Odoo
 * and omitted; callers that need it can ignore it on their side.
 */
export function eventTrackMailingDefaultDomain(): readonly DomainLeaf[] {
  return [['stage_id.is_cancel', '=', false]];
}

export const MASS_MAILING_TRACK_SPEAKERS_ACTION_NAME = 'Mass Mail Attendees';
export const MASS_MAILING_TRACK_SPEAKERS_MODEL = 'mailing.mailing';
export const MASS_MAILING_TRACK_SPEAKERS_VIEW_MODE = 'form';
export const MASS_MAILING_TRACK_SPEAKERS_TARGET = 'current';
export const MASS_MAILING_TRACK_SPEAKERS_MODEL_XMLID = 'website_event_track.model_event_track';

/**
 * The domain passed as `default_mailing_domain` (event_event.py :18): tracks
 * of the selected events whose stage is not cancelled. The list is copied like
 * `self.ids` returns a new list.
 */
export function massMailingTrackSpeakersDomain(eventIds: readonly number[]): readonly DomainLeaf[] {
  return [
    ['event_id', 'in', [...eventIds]],
    ['stage_id.is_cancel', '!=', true],
  ];
}

/**
 * `default_subject` (event_event.py :19): Odoo formats _("Event: %s",
 * self.name). Translation stays with the caller; this returns the English
 * source format.
 */
export function massMailingTrackSpeakersSubject(eventName: string): string {
  return `Event: ${eventName}`;
}

export interface MassMailingTrackSpeakersContext {
  readonly default_mailing_model_id: number;
  readonly default_mailing_domain: readonly DomainLeaf[];
  readonly default_subject: string;
  readonly default_use_exclusion_list: false;
}

export interface MassMailingTrackSpeakersAction {
  readonly name: string;
  readonly type: 'ir.actions.act_window';
  readonly res_model: string;
  readonly view_mode: string;
  readonly target: string;
  readonly context: MassMailingTrackSpeakersContext;
}

/**
 * Context for `action_mass_mailing_track_speakers` (event_event.py :15-23).
 * The domain is returned as structured leaves (Odoo stores `repr(domain)`);
 * the model id is the resolved `website_event_track.model_event_track` row
 * id.
 */
export function buildMassMailingTrackSpeakersContext(
  eventIds: readonly number[],
  eventName: string,
  mailingModelId: number,
): MassMailingTrackSpeakersContext {
  return {
    default_mailing_model_id: mailingModelId,
    default_mailing_domain: massMailingTrackSpeakersDomain(eventIds),
    default_subject: massMailingTrackSpeakersSubject(eventName),
    // even if excluded, consider speaker communication might be important
    // (venue, organization, ...)
    default_use_exclusion_list: false,
  };
}

/**
 * `action_mass_mailing_track_speakers` (event_event.py :9-25): action window
 * opening the mailing composer targeting event.track speakers of the selected
 * events. The action is a new dict (Odoo builds one with dict()).
 */
export function buildMassMailingTrackSpeakersAction(
  eventIds: readonly number[],
  eventName: string,
  mailingModelId: number,
): MassMailingTrackSpeakersAction {
  return {
    name: MASS_MAILING_TRACK_SPEAKERS_ACTION_NAME,
    type: 'ir.actions.act_window',
    res_model: MASS_MAILING_TRACK_SPEAKERS_MODEL,
    view_mode: MASS_MAILING_TRACK_SPEAKERS_VIEW_MODE,
    target: MASS_MAILING_TRACK_SPEAKERS_TARGET,
    context: buildMassMailingTrackSpeakersContext(eventIds, eventName, mailingModelId),
  };
}
