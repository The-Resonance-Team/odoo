// Pure decision of the exhibitor connect button.
// Source: odoo-old/addons/website_event_exhibitor/static/src/interactions/
// exhibitor_connect.js (pinned 67611077d3ee) :8-20.

/** `static selector` (:8). */
export const EXHIBITOR_CONNECT_SELECTOR = '.o_wesponsor_connect_button';

export interface ExhibitorConnectState {
  readonly eventIsOngoing: boolean;
  readonly sponsorIsOngoing: boolean;
  readonly userEventManager: boolean;
}

/**
 * `setup` (:15-20): the closed dialog opens unless the user is an event
 * manager or both the event and the sponsor are ongoing.
 */
export function shouldOpenExhibitorConnectDialog(state: ExhibitorConnectState): boolean {
  return !state.userEventManager && !(state.eventIsOngoing && state.sponsorIsOngoing);
}
