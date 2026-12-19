// Subscription data preparation.
// Source: odoo-old/addons/bus/models/ir_websocket.py (pinned 67611077d3ee):
// - _build_bus_channel_list :21-35
// - _prepare_subscribe_data :45-83
// - _subscribe's last id reset decision :85-103
import { channelKey, channelWithDb, type ChannelInput, type ChannelKey } from './channel';

/**
 * The session values _build_bus_channel_list reads from the environment:
 * the user's group ids (all_group_ids, implied groups included), the user and
 * partner ids, and the session uid. Odoo reads them from self.env.user and
 * the request session; they are inputs here.
 */
export interface BusSession {
  readonly groupIds: readonly number[];
  readonly partnerId: number;
  readonly sessionUid: number | null;
  readonly userId: number;
}

/**
 * _build_bus_channel_list (ir_websocket.py:21-35): the client channels plus
 * 'broadcast', the user's groups, and, when the session has a user, the
 * user's partner record and the user record. Odoo mutates the given list and
 * returns it; this returns a new list.
 */
export function buildBusChannelList(
  channels: readonly string[],
  session: BusSession,
): ChannelInput[] {
  const result: ChannelInput[] = [...channels, 'broadcast'];
  for (const groupId of session.groupIds) {
    result.push({ id: groupId, model: 'res.groups' });
  }
  if (session.sessionUid) {
    result.push({ id: session.partnerId, model: 'res.partner' });
    result.push({ id: session.userId, model: 'res.users' });
  }
  return result;
}

/**
 * _prepare_subscribe_data (ir_websocket.py:63-65): only string channels are
 * allowed. Odoo raises ValueError with this exact message.
 */
export function assertStringChannels(
  channels: readonly unknown[],
): asserts channels is readonly string[] {
  if (!channels.every((channel) => typeof channel === 'string')) {
    const error = new Error('bus.Bus only string channels are allowed.');
    error.name = 'ValueError';
    throw error;
  }
}

export interface SubscribeDataInput {
  /** The database name Odoo reads from the cursor (ir_websocket.py:79). */
  readonly busLastId: number;
  readonly channels: readonly unknown[];
  readonly dbname: string;
  readonly last: unknown;
  readonly session: BusSession;
}

export interface SubscribeData {
  /** The channels to subscribe to, normalized and deduplicated in order. */
  readonly channels: readonly ChannelKey[];
  /** The last known notification id, clamped to the bus last id. */
  readonly last: number;
}

/**
 * _prepare_subscribe_data (ir_websocket.py:45-83): validate the channels,
 * replace a missing or invalid last id (not an int, or a bool) with the bus
 * last id, clamp a last id above it, then expand and normalize the channels.
 * The check_outdated query (:87-90) is a database read and is not ported.
 */
export function prepareSubscribeData(input: SubscribeDataInput): SubscribeData {
  assertStringChannels(input.channels);
  let last: number;
  if (typeof input.last !== 'number' || !Number.isInteger(input.last)) {
    last = input.busLastId;
  } else {
    last = input.last > input.busLastId ? input.busLastId : input.last;
  }
  const seen = new Set<string>();
  const channels: ChannelKey[] = [];
  for (const channel of buildBusChannelList(input.channels, input.session)) {
    const normalized = channelWithDb(input.dbname, channel);
    const key = channelKey(normalized);
    if (seen.has(key)) continue;
    seen.add(key);
    channels.push(normalized);
  }
  return { channels, last };
}

/**
 * _subscribe (ir_websocket.py:85-103): the worker is told to reset its last id
 * when the prepared id differs from the one the client sent (it was missing,
 * invalid, or above the bus last id). The worker message itself is transport.
 */
export function shouldResetLastId(requestedLast: unknown, preparedLast: number): boolean {
  return requestedLast !== preparedLast;
}
