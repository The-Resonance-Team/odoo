// Pure port of Odoo 20 mass_mailing_event_sms.
// Source: odoo-old/addons/mass_mailing_event_sms/models/event.py (pinned
// 67611077d3ee):
//   EventEvent.action_mass_mailing_attendees :10-13
//   EventEvent.action_invite_contacts        :16-19
// Both overrides take the action returned by super() and replace its
// `view_id` with the id of `mass_mailing_sms.mailing_mailing_view_form_mixed`,
// so the SMS/mixed form view is used instead of the prioritized one. The
// env.ref lookup and the super() call stay with the caller; the port takes
// the resulting action dict and the mixed view id.

/** XML id of the mixed SMS/mail mailing form view the overrides select. */
export const MIXED_MAILING_VIEW_XML_ID = 'mass_mailing_sms.mailing_mailing_view_form_mixed';

/** Plain action dict shape the overrides mutate (a new dict is returned). */
export type MailingAction = Readonly<Record<string, unknown>>;

/**
 * `action_mass_mailing_attendees` (:10-13) and `action_invite_contacts`
 * (:16-19): replace `view_id` on the super action with the mixed view id.
 * Odoo assigns `action['view_id'] = ...` in place; the port returns a new
 * dict and leaves the input untouched.
 */
export function applyMixedMailingView(
  baseAction: MailingAction,
  mixedViewId: number,
): Record<string, unknown> {
  return { ...baseAction, view_id: mixedViewId };
}

// Method-specific names, kept as aliases so callers can map one-to-one to the
// Odoo methods. All share the same transform.
export const planMassMailingAttendeesAction = applyMixedMailingView;
export const planInviteContactsAction = applyMixedMailingView;
export const planMixedMailingViewAction = applyMixedMailingView;
export const withMixedMailingView = applyMixedMailingView;
export const setMixedMailingView = applyMixedMailingView;
export const withMixedView = applyMixedMailingView;
export const applyMixedView = applyMixedMailingView;
