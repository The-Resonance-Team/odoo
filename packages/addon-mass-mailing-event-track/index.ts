// Public entry point: pure ports of Odoo 20 mass_mailing_event_track.
// Implementation lives in lib/ and is private (packages/README.md). The
// ir.actions.act_window window, env.ref lookup, translation, repr()
// serialization, views, data, i18n and ORM/DML are not ported;
// docs/diff/mass_mailing_event_track.md maps every method to ported, gap or
// out of scope.

export type {
  DomainLeaf,
  MassMailingTrackSpeakersAction,
  MassMailingTrackSpeakersContext,
} from './lib/mass-mailing-event-track';

export {
  EVENT_TRACK_MAILING_ENABLED,
  MASS_MAILING_TRACK_SPEAKERS_ACTION_NAME,
  MASS_MAILING_TRACK_SPEAKERS_MODEL,
  MASS_MAILING_TRACK_SPEAKERS_MODEL_XMLID,
  MASS_MAILING_TRACK_SPEAKERS_TARGET,
  MASS_MAILING_TRACK_SPEAKERS_VIEW_MODE,
  buildMassMailingTrackSpeakersAction,
  buildMassMailingTrackSpeakersContext,
  eventTrackMailingDefaultDomain,
  massMailingTrackSpeakersDomain,
  massMailingTrackSpeakersSubject,
} from './lib/mass-mailing-event-track';
