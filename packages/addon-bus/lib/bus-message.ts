// Notification creation planning.
// Source: odoo-old/addons/bus/models/bus.py (pinned 67611077d3ee):
// - _sendone :91-109
// - _prepare_payload :111-116
// - _ensure_hooks :118-137
// - _ensure_notify_hook :139-146 (the pure channel merge)
import { channelKey, type ChannelKey } from './channel';
import { jsonDump } from './json';

/**
 * The sentinel _prepare_payload returns to cancel a notification
 * (bus.py:33-35, 111-116).
 */
export const SKIP_NOTIFICATION: unique symbol = Symbol('bus:skip-notification');

export type PreparedPayload = unknown | typeof SKIP_NOTIFICATION;

/** The _prepare_payload hook: compute the final payload or skip it. */
export type PreparePayload = (payload: unknown) => PreparedPayload;

/** One queued _sendone entry: (channel, notification type, payload). */
export interface QueuedNotification {
  readonly channel: ChannelKey;
  readonly payload: unknown;
  readonly type: string;
}

/** One bus_bus row to create, as _ensure_hooks builds it (bus.py:130-133). */
export interface BusWrite {
  readonly channel: string;
  readonly message: string;
}

export interface BusWritePlan {
  /** The bus_bus values; a skipped notification has no row. */
  readonly writes: readonly BusWrite[];
  /** The distinct channels of the rows, in first-seen order (OrderedSet). */
  readonly channels: readonly ChannelKey[];
}

/**
 * _prepare_payload (bus.py:111-116): the default hook returns the payload
 * unchanged. Subclasses may compute it late or return SKIP_NOTIFICATION.
 */
export function preparePayload(payload: unknown): PreparedPayload {
  return payload;
}

/**
 * _ensure_hooks.create_bus (bus.py:123-137): format each queued
 * notification, drop the ones whose prepared payload is SKIP_NOTIFICATION,
 * and collect the distinct channels in first-seen order. The row creation and
 * the postcommit notify hook (:139-170) are ORM side effects and are not
 * ported.
 */
export function planBusWrites(
  notifications: readonly QueuedNotification[],
  prepare: PreparePayload = preparePayload,
): BusWritePlan {
  const writes: BusWrite[] = [];
  const channels: ChannelKey[] = [];
  const seen = new Set<string>();
  for (const { channel, payload, type } of notifications) {
    const formattedPayload = prepare(payload);
    if (formattedPayload === SKIP_NOTIFICATION) continue;
    writes.push({
      channel: jsonDump(channel),
      message: jsonDump({ type, payload: formattedPayload }),
    });
    const key = channelKey(channel);
    if (!seen.has(key)) {
      seen.add(key);
      channels.push(channel);
    }
  }
  return { writes, channels };
}

/**
 * _ensure_notify_hook (bus.py:143-146): when the postcommit channel set
 * already exists Odoo updates it in place; the pure result is the existing
 * order followed by the new channels. The NOTIFY query itself (:152-170) is
 * transport and is not ported.
 */
export function mergeChannels(
  current: readonly ChannelKey[],
  added: readonly ChannelKey[],
): ChannelKey[] {
  const merged = [...current];
  const seen = new Set(current.map(channelKey));
  for (const channel of added) {
    const key = channelKey(channel);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(channel);
  }
  return merged;
}
