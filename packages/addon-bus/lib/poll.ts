// Reading notifications back from bus_bus.
// Source: odoo-old/addons/bus/tools/notifications.py (pinned 67611077d3ee):
// - fetch_bus_notifications :14-57
// and odoo-old/addons/bus/models/bus.py:172-180 (_poll).
import { channelKey, parseChannel, type ChannelKey } from './channel';

/** One bus_bus row as the fetch query returns it (notifications.py:42,51). */
export interface BusRow {
  readonly channel: string;
  readonly id: number;
  readonly message: string;
}

/** What a subscriber receives for one stored notification. */
export interface StoredNotification {
  readonly id: number;
  readonly message: unknown;
}

/** One channel and the lower bound of the ids to fetch for it. */
export interface ChannelFetchRange {
  readonly channel: ChannelKey;
  readonly lastFetchedId: number;
}

export interface ChannelNotifications {
  readonly channel: ChannelKey;
  readonly notifications: StoredNotification[];
}

/**
 * fetch_bus_notifications :24-33: collapse channels to one lower bound each.
 * A channel may appear under several last fetched ids; the union of id > a
 * and id > b is id > min(a, b), and the SQL JOIN would otherwise return the
 * same row twice. Channels keep their first-seen order.
 */
export function collapseChannelsByLastId(
  entries: Iterable<readonly [number, readonly ChannelKey[]]>,
): ChannelFetchRange[] {
  const byKey = new Map<string, ChannelFetchRange>();
  for (const [lastFetchedId, channels] of entries) {
    for (const channel of channels) {
      const key = channelKey(channel);
      const existing = byKey.get(key);
      if (existing === undefined) {
        byKey.set(key, { channel, lastFetchedId });
      } else if (lastFetchedId < existing.lastFetchedId) {
        byKey.set(key, { channel, lastFetchedId });
      }
    }
  }
  return [...byKey.values()];
}

/**
 * fetch_bus_notifications :52-56: group the rows by channel and decode the
 * message. The query is ordered by id, so each group keeps id order. Odoo
 * keys the groups by the tupleized channel; the map is keyed by channelKey
 * and carries the channel alongside.
 */
export function groupNotificationsByChannel(
  rows: Iterable<BusRow>,
): Map<string, ChannelNotifications> {
  const groups = new Map<string, ChannelNotifications>();
  for (const row of rows) {
    const channel = parseChannel(row.channel);
    const key = channelKey(channel);
    const group = groups.get(key);
    const notification: StoredNotification = {
      id: row.id,
      message: JSON.parse(row.message),
    };
    if (group === undefined) {
      groups.set(key, { channel, notifications: [notification] });
    } else {
      group.notifications.push(notification);
    }
  }
  return groups;
}

/**
 * bus.bus._poll (bus.py:172-180): flatten the notifications of every channel
 * group and sort them by notification id. Python's sorted is stable and so is
 * Array.prototype.sort, so equal ids keep their group order.
 */
export function sortNotificationsById<T extends { readonly id: number }>(
  notifications: Iterable<T>,
): T[] {
  return [...notifications].sort((left, right) => left.id - right.id);
}
