// Pure port of the mass_mailing_event_track_sms form-view override.
// Source: odoo-old/addons/mass_mailing_event_track_sms/models/event.py:10-13
// (pinned 67611077d3ee). The base action comes from
// mass_mailing_event_track/models/event_event.py:10-25 and the view id comes
// from self.env.ref('mass_mailing_sms.mailing_mailing_view_form_mixed').id;
// both the super() call and the xmlid resolution are the caller's.

/** ir.model.data xmlid of the form view mixing SMS and mail. */
export const MIXED_MAILING_FORM_VIEW_XMLID =
  'mass_mailing_sms.mailing_mailing_view_form_mixed' as const;

/** An opaque window action that may already carry a view_id (Odoo's False is null). */
export interface MassMailingTrackSpeakersAction {
  readonly [key: string]: unknown;
  readonly view_id?: bigint | null;
}

/**
 * event.event.action_mass_mailing_track_speakers (event.py:10-13): replace
 * the base action's view_id with the mixed SMS/mail form view id, leaving
 * every other action value untouched. Odoo mutates the dict in place; this
 * returns a new object and leaves the input untouched.
 */
export function actionMassMailingTrackSpeakers<TAction extends MassMailingTrackSpeakersAction>(
  baseAction: TAction,
  mixedFormViewId: bigint,
): Omit<TAction, 'view_id'> & { readonly view_id: bigint } {
  return { ...baseAction, view_id: mixedFormViewId };
}
