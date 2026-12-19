// Presence, which Odoo 20 keeps in mail after moving it out of bus (commit
// 7100c69c "[MOV] bus, mail, *: move presence to mail"; the pinned checkout
// has no addons/bus/models/bus_presence.py).
// Sources in the pinned 67611077d3ee checkout:
// - odoo-old/addons/mail/models/mail_presence.py:10-13, 81-117
// - odoo-old/addons/mail/models/ir_websocket.py:12-17, 37-41, 43-55, 92-100

/** How often the frontend polls presence (mail_presence.py:10). */
export const UPDATE_PRESENCE_DELAY = 60;

/** A presence is considered disconnected after this delay (:11). */
export const DISCONNECTION_TIMER = UPDATE_PRESENCE_DELAY + 5;

/** Inactivity above this many seconds means away (:12). */
export const AWAY_TIMER = 1800;

/** Presences not polled for this long are garbage collected (:13). */
export const PRESENCE_OUTDATED_TIMER = 12 * 60 * 60;

export type PresenceStatus = 'away' | 'offline' | 'online';
export type ActivePresenceStatus = Exclude<PresenceStatus, 'offline'>;

export interface PresenceUpdateValues {
  readonly lastPoll: Date;
  readonly lastPresence: Date;
  readonly status: ActivePresenceStatus;
}

/**
 * _update_presence values (mail_presence.py:81-94): last_poll is now,
 * last_presence is now minus the inactivity period in milliseconds, and the
 * status is away once that period is strictly greater than AWAY_TIMER * 1000
 * (exactly AWAY_TIMER is still online). Odoo reads the clock twice; one read
 * is used here so both values share it.
 */
export function computePresenceUpdate(now: Date, inactivityPeriodMs = 0): PresenceUpdateValues {
  return {
    lastPoll: new Date(now.getTime()),
    lastPresence: new Date(now.getTime() - inactivityPeriodMs),
    status: inactivityPeriodMs > AWAY_TIMER * 1000 ? 'away' : 'online',
  };
}

/**
 * _gc_bus_presence (mail_presence.py:113-117): presences whose last_poll is
 * before now minus PRESENCE_OUTDATED_TIMER are unlinked.
 */
export function computePresenceGcCutoff(now: Date): Date {
  return new Date(now.getTime() - PRESENCE_OUTDATED_TIMER * 1000);
}

/** The presence channel prefix (mail ir_websocket.py:12). */
export const PRESENCE_CHANNEL_PREFIX = 'odoo-presence-';

export type PresenceChannelTarget = 'mail.guest' | 'res.users';

export type PresenceChannel =
  | {
      readonly kind: 'presence';
      readonly recordId: number;
      readonly target: PresenceChannelTarget;
      /** The limited-access token, '' when the channel has none (:15-16). */
      readonly token: string;
    }
  | { readonly kind: 'malformed' }
  | { readonly kind: 'not-presence' };

const PRESENCE_CHANNEL_REGEX = new RegExp(
  `^${PRESENCE_CHANNEL_PREFIX}(res\\.users|mail\\.guest)_(\\d+)(?:-([a-f0-9]{64}o0x[a-f0-9]+))?$`,
);

/**
 * The channel loop of _build_bus_channel_list (mail ir_websocket.py:46-55):
 * a channel with the presence prefix is always cleared from the list,
 * whether it matches or not; a malformed one is only logged (:50-52), which
 * is not ported. The model and id become a presence target, the token is ''
 * when absent.
 */
export function parsePresenceChannel(channel: string): PresenceChannel {
  if (!channel.startsWith(PRESENCE_CHANNEL_PREFIX)) return { kind: 'not-presence' };
  const match = PRESENCE_CHANNEL_REGEX.exec(channel);
  if (match === null) return { kind: 'malformed' };
  return {
    kind: 'presence',
    recordId: Number(match[2]),
    target: match[1] as PresenceChannelTarget,
    token: match[3] ?? '',
  };
}

export interface PresenceCloseInput {
  readonly hasGuest: boolean;
  readonly hasUser: boolean;
  readonly isPublicUser: boolean;
}

export interface PresenceClosePlan {
  /** 'offline' when the cookie resolved a guest, null otherwise. */
  readonly guestStatus: 'offline' | null;
  /** 'offline' for a non-public user, null otherwise. */
  readonly userStatus: 'offline' | null;
}

/**
 * _on_websocket_closed (mail ir_websocket.py:92-100): the current user's
 * presence, unless it is the public user, and the guest resolved from the
 * cookie are set to offline. The writes themselves are ORM and not ported.
 */
export function computePresenceOnClose(input: PresenceCloseInput): PresenceClosePlan {
  return {
    guestStatus: input.hasGuest ? 'offline' : null,
    userStatus: input.hasUser && !input.isPublicUser ? 'offline' : null,
  };
}

export interface PresenceNotificationValues {
  readonly im_status: PresenceStatus;
  readonly presence_status: PresenceStatus;
}

/**
 * _send_presence payload shapes (mail_presence.py:96-111): im_status is added
 * under the persona's "presence" scope and presence_status on the persona
 * itself. persona.im_status is a computed field on res.users/mail.guest
 * (outside the bus) and is not ported; the caller passes it.
 */
export function computePresenceNotification(
  status: PresenceStatus,
  imStatus: PresenceStatus = status,
): PresenceNotificationValues {
  return { im_status: imStatus, presence_status: status };
}
