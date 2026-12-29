// Public entry point: pure ports of Odoo 20 mass_mailing_event_track_sms.
// Implementation lives in lib/ and is private (packages/README.md). The
// super() action and the env.ref() lookup stay with the caller;
// docs/diff/mass_mailing_event_track_sms.md maps every method to ported or gap.

export {
  MIXED_MAILING_FORM_VIEW_XMLID,
  actionMassMailingTrackSpeakers,
} from './lib/track-speakers';
export type { MassMailingTrackSpeakersAction } from './lib/track-speakers';
